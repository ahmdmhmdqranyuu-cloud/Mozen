import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { AudioFocusChange, soundService } from '../utils/audioPlayer';
import { audioPriorityCoordinator } from '../utils/audioPriorityCoordinator';
import { reminderScheduler } from '../utils/reminderScheduler';
import {
  CITIES_LIST,
  calculatePrayerTimes,
  isEgyptCity,
  resolveCalculationMethodId,
  resolveRecommendedMethodForCity,
} from '../utils/prayerTimes';
import { CityLocation } from '../types';

/**
 * Lightweight Audio stub for Node integration tests verifying SoundService + AudioFocus
 */
class FakeAudioElement {
  public src: string;
  public volume = 1;
  public loop = false;
  public preload = 'auto';
  public currentTime = 0;
  public paused = true;
  public ended = false;
  public onended: (() => void) | null = null;
  public onerror: ((err: unknown) => void) | null = null;
  public pauseCalls = 0;
  public playCalls = 0;

  constructor(src: string = '') {
    this.src = src;
  }

  public play(): Promise<void> {
    this.paused = false;
    this.playCalls++;
    return Promise.resolve();
  }

  public pause(): void {
    this.paused = true;
    this.pauseCalls++;
  }
}

function installFakeAudioGlobal(): () => void {
  const prevAudio = (globalThis as { Audio?: unknown }).Audio;
  (globalThis as { Audio: unknown }).Audio = FakeAudioElement;
  return () => {
    if (prevAudio === undefined) {
      delete (globalThis as { Audio?: unknown }).Audio;
    } else {
      (globalThis as { Audio: unknown }).Audio = prevAudio;
    }
  };
}

function runIntegrationTests() {
  let passed = 0;
  const check = (name: string, fn: () => void) => {
    fn();
    passed++;
    console.log(`PASS: ${name}`);
  };

  // 1. Azan & Reminder Scheduling Non-Cancellation on Replacement Error
  check(
    'reminderScheduler preserves previously scheduled valid future alarms when new calculation fails',
    () => {
      const makkah: CityLocation = {
        id: 'makkah',
        name: 'مكة المكرمة',
        country: 'السعودية',
        latitude: 21.4225,
        longitude: 39.8262,
        timezone: 'Asia/Riyadh',
      };

      reminderScheduler.setCity(makkah);
      const initialResult = reminderScheduler.cancelAndRescheduleAll('initial_valid_schedule');
      assert.ok(initialResult.scheduledSlots > 0, 'Initial schedule must produce valid upcoming slots');

      // Snapshot active timer handles before inducing a calculation error
      const internalMap = (
        reminderScheduler as unknown as {
          activeTimeouts: Map<string, ReturnType<typeof setTimeout>>;
          calculateUpcomingSlots: (ref?: Date) => unknown[];
        }
      );
      const previousTimerCount = internalMap.activeTimeouts.size;
      assert.ok(previousTimerCount > 0, 'At least one active timer must be armed before failure');
      const previousTimerKeys = Array.from(internalMap.activeTimeouts.keys());

      // Simulate an unexpected error during new slot calculation
      const originalCalc = internalMap.calculateUpcomingSlots.bind(reminderScheduler);
      internalMap.calculateUpcomingSlots = () => {
        throw new Error('Simulated schedule calculation failure');
      };

      let threw = false;
      try {
        reminderScheduler.cancelAndRescheduleAll('failing_recalculation');
      } catch (e) {
        threw = (e as Error).message.includes('Simulated schedule calculation failure');
      } finally {
        internalMap.calculateUpcomingSlots = originalCalc;
      }

      assert.equal(threw, true, 'Calculation failure must surface cleanly');
      assert.equal(
        internalMap.activeTimeouts.size,
        previousTimerCount,
        'Previously armed valid timers MUST NOT be cancelled when new schedule fails'
      );
      assert.deepEqual(
        Array.from(internalMap.activeTimeouts.keys()),
        previousTimerKeys,
        'Exact prior timer identities must remain intact'
      );

      // Verify Native Android bridge receives valid payload on recovery without error
      reminderScheduler.cancelAndRescheduleAll('recovery_reschedule');
    }
  );

  // 2. AudioManager.OnAudioFocusChangeListener integration in src/utils/audioPlayer.ts
  check(
    'audioPlayer requests AudioFocus before playback and stops immediately on AUDIOFOCUS_LOSS without overlap',
    () => {
      const restoreAudio = installFakeAudioGlobal();
      try {
        soundService.stopAudio(true);
        soundService.setAudioFocusRequestHandler(null);
        audioPriorityCoordinator.resetAll();

        // Case A: AudioFocus denied -> playback MUST NOT start
        soundService.setAudioFocusRequestHandler(() => false);
        const blocked = soundService.playAzan('makkah', false, undefined, undefined, 100);
        assert.equal(blocked, false, 'playAzan must return false when AudioFocus is denied');
        assert.equal(soundService.hasAudioFocusNow(), false);
        assert.equal(soundService.isPlaying(), false);

        // Case B: AudioFocus granted -> playback starts, focus state active
        soundService.setAudioFocusRequestHandler(() => true);
        const started = soundService.playAzan('makkah', false, undefined, undefined, 90);
        assert.equal(started, true, 'playAzan must succeed when AudioFocus is granted');
        assert.equal(soundService.hasAudioFocusNow(), true);
        assert.equal(soundService.isPlaying('azan'), true);

        // Track external OnAudioFocusChangeListener events too
        const receivedEvents: AudioFocusChange[] = [];
        soundService.setAudioFocusRequestHandler(() => true);
        const azkarStarted = soundService.playTrack(
          '/audio/salawat_1.mp3',
          'salawat_1',
          'salawat',
          undefined,
          undefined,
          80
        );
        // Should be deferred/queued while higher-priority Azan owns focus, leaving Azan playing without overlap
        assert.equal(azkarStarted, true);
        assert.equal(soundService.isPlaying('azan'), true);

        // Stopping Azan automatically promotes deferred Salawat, acquiring AudioFocus for Salawat
        soundService.stopAudio(true);
        assert.equal(soundService.isPlaying('salawat'), true);
        assert.equal(soundService.hasAudioFocusNow(), true);

        // Stopping Salawat cleanly with no pending items leaves player idle and releases AudioFocus
        soundService.stopAudio(true);
        assert.equal(soundService.hasAudioFocusNow(), false);
        assert.equal(soundService.isPlaying(), false);

        const salawatOk = soundService.requestAudioFocus('salawat_test', 'salawat', {
          onAudioFocusChange: (fc) => receivedEvents.push(fc),
        });
        assert.equal(salawatOk, true);
        soundService.playTrack('/audio/salawat_1.mp3', 'salawat_1', 'salawat', undefined, undefined, 80);
        assert.equal(soundService.isPlaying('salawat'), true);

        // Transient duck & gain restore
        soundService.dispatchAudioFocusChange(AudioFocusChange.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK);
        soundService.dispatchAudioFocusChange(AudioFocusChange.AUDIOFOCUS_GAIN);
        assert.equal(soundService.isPlaying('salawat'), true);

        // Permanent loss MUST immediately stop active audio and abandon focus
        soundService.dispatchAudioFocusChange(AudioFocusChange.AUDIOFOCUS_LOSS);
        assert.equal(soundService.isPlaying(), false, 'Active audio must stop immediately on AUDIOFOCUS_LOSS');
        assert.equal(soundService.hasAudioFocusNow(), false, 'Focus must be released on AUDIOFOCUS_LOSS');
        assert.ok(receivedEvents.includes(AudioFocusChange.AUDIOFOCUS_LOSS));
      } finally {
        soundService.stopAudio(true);
        soundService.setAudioFocusRequestHandler(null);
        audioPriorityCoordinator.resetAll();
        restoreAudio();
      }
    }
  );

  // 3. Simulated Android + CI Build Integrity Check
  check(
    'Android CI, Gradle Retry/Daemon/Parallel config, AzkarAlarmReceiver, and RingerRestoreCoordinator integrity checks pass',
    () => {
      const rootDir = path.resolve(process.cwd());

      const gradleProps = fs.readFileSync(path.join(rootDir, 'android/gradle.properties'), 'utf8');
      assert.match(gradleProps, /org\.gradle\.daemon=true/, 'gradle.properties must enable org.gradle.daemon=true');
      assert.match(gradleProps, /org\.gradle\.parallel=true/, 'gradle.properties must enable org.gradle.parallel=true');
      assert.match(
        gradleProps,
        /org\.gradle\.internal\.repository\.max\.retries=/,
        'gradle.properties must configure Gradle repository retries for HTTP 429'
      );

      const rootGradle = fs.readFileSync(path.join(rootDir, 'android/build.gradle'), 'utf8');
      assert.match(rootGradle, /org\.gradle\.daemon/, 'android/build.gradle must include daemon/parallel configuration');
      assert.match(rootGradle, /org\.gradle\.parallel/, 'android/build.gradle must include parallel configuration');
      assert.match(rootGradle, /org\.gradle\.internal\.repository\.max\.retries/, 'android/build.gradle must include retry configuration');
      assert.match(rootGradle, /printBuildEnvironment/, 'android/build.gradle must register diagnostic task printBuildEnvironment');

      const signingGradle = fs.readFileSync(path.join(rootDir, 'android/signing.gradle'), 'utf8');
      assert.match(signingGradle, /enableV1Signing\s*=\s*true/, 'signing.gradle must enable V1 APK signing');
      assert.match(signingGradle, /enableV2Signing\s*=\s*true/, 'signing.gradle must enable V2 APK signing');
      assert.match(signingGradle, /enableV3Signing\s*=\s*true/, 'signing.gradle must enable V3 APK signing');
      assert.match(signingGradle, /printSigningEnv/, 'signing.gradle must define printSigningEnv task');
      assert.match(signingGradle, /KEYSTORE_FILE/, 'signing.gradle must check KEYSTORE_FILE');
      assert.match(signingGradle, /KEYSTORE_PASSWORD/, 'signing.gradle must check KEYSTORE_PASSWORD');
      assert.match(signingGradle, /KEY_ALIAS/, 'signing.gradle must check KEY_ALIAS');
      assert.match(signingGradle, /KEY_PASSWORD/, 'signing.gradle must check KEY_PASSWORD');
      assert.equal(
        signingGradle.includes('throw new GradleException'),
        false,
        'signing.gradle must allow non-blocking Release builds when keystore passwords are not provided'
      );

      assert.equal(
        fs.existsSync(path.join(rootDir, '.github/workflows/android.yml')),
        false,
        'Duplicate workflow android.yml must remain removed'
      );
      assert.equal(
        fs.existsSync(path.join(rootDir, '.github/workflows/build-apk.yml')),
        false,
        'Duplicate workflow build-apk.yml must remain removed'
      );
      const workflowBuild = fs.readFileSync(path.join(rootDir, '.github/workflows/build.yml'), 'utf8');
      assert.match(workflowBuild, /actions\/cache@v4/);
      assert.match(workflowBuild, /sleep "\$BACKOFF_SEC"/, 'build.yml must retry on HTTP 429/transient Maven failures');
      assert.match(workflowBuild, /org\.gradle\.internal\.repository\.max\.retries=6/);
      assert.match(workflowBuild, /:app:lintRelease/, 'build.yml must run :app:lintRelease before releasing');
      assert.match(workflowBuild, /:app:bundleRelease/, 'build.yml must build Play Release AAB (:app:bundleRelease)');
      assert.match(workflowBuild, /:app:assembleRelease/, 'build.yml must also assemble :app Release APK');
      assert.equal(workflowBuild.includes(':wear'), false, 'build.yml must not reference removed :wear module');
      assert.match(workflowBuild, /locate_and_verify_aab\.py/, 'build.yml must verify signed Play Release AAB');
      assert.match(workflowBuild, /Rafiq-Almuslim-Release-AAB/, 'build.yml must upload Rafiq-Almuslim-Release-AAB artifact');
      assert.match(workflowBuild, /missing_secrets=/, 'build.yml must report exact missing release signing secrets');
      assert.match(workflowBuild, /"\$APP_RELEASE_AAB_PATH"/, 'build.yml summary must reference exported APP_RELEASE_AAB_PATH');
      assert.match(workflowBuild, /verify_release_apk\.py/, 'build.yml must verify images and MP3 assets in Release APK');
      assert.equal(workflowBuild.includes('keytool -genkeypair'), false, 'build.yml must NOT generate ephemeral keystores for Release');
      assert.match(signingGradle, /UNSIGNED_RELEASE_REQUIRES_KEYSTORE_SECRETS/, 'signing.gradle must not silently fall back to debug signing on Release');
      assert.match(signingGradle, /rootProject\.file\("keystore\.properties"\)/, 'signing.gradle must support git-ignored android/keystore.properties');
      const gitignoreTxt = fs.readFileSync(path.join(rootDir, '.gitignore'), 'utf8');
      assert.match(gitignoreTxt, /android\/keystore\.properties/, '.gitignore must exclude android/keystore.properties');
      assert.match(gitignoreTxt, /android\/keystores\//, '.gitignore must exclude android/keystores/');
      assert.match(gitignoreTxt, /\*\.jks/, '.gitignore must exclude *.jks');
      assert.match(gitignoreTxt, /\*\.keystore/, '.gitignore must exclude *.keystore');
      assert.ok(fs.existsSync(path.join(rootDir, 'android/scripts/create_upload_keystore.py')), 'create_upload_keystore.py must exist');
      assert.ok(fs.existsSync(path.join(rootDir, 'android/keystore.properties.example')), 'keystore.properties.example template must exist');

      const readmeMd = fs.readFileSync(path.join(rootDir, 'README.md'), 'utf8');
      assert.match(readmeMd, /actions\/workflows\/build\.yml\/badge\.svg/, 'README.md must include build.yml workflow status badge');

      const receiverJava = fs.readFileSync(
        path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/AzkarAlarmReceiver.java'),
        'utf8'
      );
      assert.match(
        receiverJava,
        /RingerRestoreCoordinator\.handleRestoreTrigger\(\s*context\s*,\s*System\.currentTimeMillis\(\)\s*\)/,
        'AzkarAlarmReceiver.java must pass both Context and Long explicitly'
      );
      assert.match(
        receiverJava,
        /MainActivity\.class/,
        'AzkarAlarmReceiver fallback notification must route directly to MainActivity'
      );
      assert.match(
        receiverJava,
        /open_route/,
        'AzkarAlarmReceiver fallback notification must attach open_route deep link'
      );
      assert.equal(
        receiverJava.includes('AzanAlertActivity'),
        false,
        'AzkarAlarmReceiver must not reference removed AzanAlertActivity'
      );

      const ringerKt = fs.readFileSync(
        path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/RingerRestoreCoordinator.kt'),
        'utf8'
      );
      assert.match(ringerKt, /@JvmOverloads\s+fun handleRestoreTrigger/, 'RingerRestoreCoordinator must expose @JvmOverloads');
      assert.match(ringerKt, /PERMISSION_REVOKED_RETAINED/, 'RingerRestoreCoordinator must retain snapshot on revoked DND permission');

      const trackerJava = fs.readFileSync(
        path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/AlarmScheduleTracker.java'),
        'utf8'
      );
      assert.match(trackerJava, /reconcileScheduleReplacement/, 'AlarmScheduleTracker must preserve valid prior alarms on failure');

      const manifestXml = fs.readFileSync(
        path.join(rootDir, 'android/app/src/main/AndroidManifest.xml'),
        'utf8'
      );
      assert.equal(
        manifestXml.includes('USE_EXACT_ALARM'),
        false,
        'AndroidManifest.xml must not use restricted USE_EXACT_ALARM permission'
      );
      assert.equal(
        manifestXml.includes('REQUEST_IGNORE_BATTERY_OPTIMIZATIONS'),
        false,
        'AndroidManifest.xml must not use Google Play restricted REQUEST_IGNORE_BATTERY_OPTIMIZATIONS permission'
      );
      assert.match(
        manifestXml,
        /\.service\.QuranPlaybackService/,
        'AndroidManifest.xml must register QuranPlaybackService with mediaPlayback foregroundServiceType'
      );
      assert.equal(manifestXml.includes('SYSTEM_ALERT_WINDOW'), false, 'AndroidManifest.xml must not request SYSTEM_ALERT_WINDOW');
      assert.equal(manifestXml.includes('USE_FULL_SCREEN_INTENT'), false, 'AndroidManifest.xml must not request USE_FULL_SCREEN_INTENT');
      assert.equal(manifestXml.includes('AzanAlertActivity'), false, 'AndroidManifest.xml must not declare AzanAlertActivity');

      const appGradle = fs.readFileSync(path.join(rootDir, 'android/app/build.gradle'), 'utf8');
      assert.match(appGradle, /apply from:\s*rootProject\.file\('signing\.gradle'\)/, 'app/build.gradle must apply signing.gradle');
      assert.match(appGradle, /androidx\.activity:activity-ktx:/, 'app/build.gradle must include androidx.activity:activity-ktx for MainActivity edge-to-edge APIs');
      assert.match(appGradle, /bundle\s*\{[\s\S]*language\s*\{[\s\S]*enableSplit\s*=\s*false/, 'app/build.gradle must disable language splits for Arabic/English retention in AAB');
      assert.match(appGradle, /shrinkResources\s+true/, 'app/build.gradle must enable shrinkResources true in Release');
      assert.equal(appGradle.includes('compose true'), false, 'app/build.gradle must not enable Jetpack Compose');
      const keepXml = fs.readFileSync(path.join(rootDir, 'android/app/src/main/res/raw/keep.xml'), 'utf8');
      assert.match(keepXml, /tools:keep="@drawable\/\*,\s*@raw\/\*"/, 'res/raw/keep.xml must keep all @drawable/* and @raw/* resources');
      assert.equal(
        appGradle.includes('CI_SIGN_RELEASE_WITH_DEBUG'),
        false,
        'app/build.gradle must not rely on CI_SIGN_RELEASE_WITH_DEBUG env hack'
      );
      assert.match(appGradle, /checkReleaseBuilds\s+true/, 'build.gradle must enable checkReleaseBuilds in lint');
      assert.match(appGradle, /abortOnError\s+true/, 'build.gradle must enforce abortOnError true in lint');

      const proguardRules = fs.readFileSync(path.join(rootDir, 'android/app/proguard-rules.pro'), 'utf8');
      assert.equal(
        proguardRules.includes('-keep class androidx.work.**'),
        false,
        'proguard-rules.pro must not force-keep internal androidx.work classes under R8 fullMode'
      );
      assert.equal(
        proguardRules.includes('androidx.compose'),
        false,
        'proguard-rules.pro must not reference removed androidx.compose classes'
      );
      assert.match(proguardRules, /-keep class com\.google\.android\.gms\.location\.\*\*/, 'proguard-rules.pro must keep Play Services Location classes');
      assert.match(proguardRules, /-keep class androidx\.media\.\*\*/, 'proguard-rules.pro must keep androidx.media classes');
      assert.match(proguardRules, /-dontwarn org\.codehaus\.mojo\.animal_sniffer\.\*\*/, 'proguard-rules.pro must guard optional annotations under R8 fullMode');

      assert.match(workflowBuild, /verify-and-debug:/, 'build.yml must separate Debug job');
      assert.match(workflowBuild, /signing_ready:\s*\$\{\{\s*steps\.signing-check\.outputs\.signing_ready\s*\}\}/, 'verify-and-debug must expose signing_ready output');
      assert.match(workflowBuild, /release_signing_ready:\s*\$\{\{\s*steps\.signing-check\.outputs\.release_signing_ready\s*\}\}/, 'verify-and-debug must expose release_signing_ready output');
      assert.match(workflowBuild, /checks_ready:\s*\$\{\{\s*steps\.signing-check\.outputs\.checks_ready\s*\}\}/, 'verify-and-debug must expose checks_ready output');
      assert.match(workflowBuild, /debug_apk_ready:\s*\$\{\{\s*steps\.verify-debug-apk\.outputs\.debug_apk_ready\s*\}\}/, 'verify-and-debug must expose debug_apk_ready output');
      assert.match(workflowBuild, /build-release:/, 'build.yml must separate Release job');
      assert.match(workflowBuild, /if:\s*\$\{\{\s*!cancelled\(\)\s*&&\s*needs\.verify-and-debug\.outputs\.checks_ready == 'true'\s*&&\s*needs\.verify-and-debug\.outputs\.signing_ready == 'true'\s*\}\}/, 'build-release must stop cleanly when signing secrets are missing without failing Debug APK');
      assert.match(workflowBuild, /ANDROID_KEYSTORE_BASE64/, 'build.yml must support ANDROID_KEYSTORE_BASE64 secret');
      assert.match(workflowBuild, /ANDROID_KEYSTORE_PATH/, 'build.yml must pass ANDROID_KEYSTORE_PATH env');
      assert.match(workflowBuild, /upload-keystore\.jks/, 'build.yml must decode keystore into RUNNER_TEMP/android-signing/upload-keystore.jks');
      assert.match(workflowBuild, /\.\/gradlew clean/, 'build.yml Release job must run ./gradlew clean before Release bundle/assemble');
      assert.match(workflowBuild, /:app:printBundleReleaseConfig/, 'build.yml must verify :app:bundleRelease task configuration');
      assert.match(workflowBuild, /locate_and_verify_aab\.py\s+release[\s\S]*--verify-signature/, 'build.yml must verify Release AAB signature');
      assert.match(workflowBuild, /jarsigner -verify -verbose -certs/, 'build.yml must verify AAB signature with jarsigner');
      assert.match(appGradle, /tasks\.register\('printBundleReleaseConfig'\)/, 'app/build.gradle must register printBundleReleaseConfig');
      assert.equal(/^\s*if:.*secrets\./m.test(workflowBuild), false, 'build.yml must NOT reference secrets directly in job-level if condition');
      assert.match(workflowBuild, /secrets\.KEYSTORE_FILE/, 'build.yml must maintain backwards-compatible KEYSTORE_FILE support');
      assert.match(workflowBuild, /secrets\.KEYSTORE_BASE64/, 'build.yml must maintain backwards-compatible KEYSTORE_BASE64 support');
      assert.match(workflowBuild, /name:\s*Rafiq-Almuslim-Release-APK/, 'build.yml must upload Rafiq-Almuslim-Release-APK artifact');
      assert.match(workflowBuild, /:app:testDebugUnitTest\s+:app:lintDebug\s+:app:assembleDebug/, 'build.yml Debug job must test, lint, and assemble :app');
      assert.match(workflowBuild, /:app:assembleRelease/, 'build.yml Release job must build Release APK for :app');
      assert.match(workflowBuild, /keytool -list/, 'build.yml must validate release keystore when provided');
      assert.match(workflowBuild, /Pre-build keystore & private key signing verification succeeded/, 'build.yml must validate private key password with jarsigner before Gradle starts');
      assert.match(workflowBuild, /zipalign"\s+-c\s+-v\s+4/, 'build.yml must verify 4-byte APK alignment');
      assert.match(workflowBuild, /apksigner"\s+verify\s+--verbose\s+--print-certs/, 'build.yml must verify APK certificates');
      assert.match(workflowBuild, /Verified using v2 scheme/, 'build.yml must assert V2 scheme on Release APK');
      assert.match(workflowBuild, /Verified using v3 scheme/, 'build.yml must assert V3 scheme on Release APK');
      assert.match(workflowBuild, /npx tsc --noEmit/, 'build.yml must run TypeScript check');

      const settingsGradle = fs.readFileSync(path.join(rootDir, 'android/settings.gradle'), 'utf8');
      assert.match(settingsGradle, /include\s+':app'/, 'settings.gradle must include :app');
      assert.equal(settingsGradle.includes(':wear'), false, 'settings.gradle must not include removed :wear module');

      assert.equal(
        fs.existsSync(path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/AzanAlertActivity.kt')),
        false,
        'AzanAlertActivity.kt must remain removed'
      );
      assert.equal(
        fs.existsSync(path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/ui')),
        false,
        'Obsolete Compose ui package must remain removed'
      );

      const mainActivityKt = fs.readFileSync(
        path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/MainActivity.kt'),
        'utf8'
      );
      assert.match(mainActivityKt, /WebViewAssetHandler\.ENTRY_URL/, 'MainActivity must load offline WebViewAssetHandler.ENTRY_URL');
      assert.match(mainActivityKt, /AndroidWebBridge/, 'MainActivity must wire unified AndroidWebBridge');
      assert.match(mainActivityKt, /addJavascriptInterface\(webBridge,\s*"AndroidBridge"\)/, 'MainActivity must expose AndroidBridge');
      assert.match(mainActivityKt, /addJavascriptInterface\(webBridge,\s*"AndroidPrayerBridge"\)/, 'MainActivity must expose AndroidPrayerBridge');
      assert.match(mainActivityKt, /nativeHardwareBack/, 'MainActivity must dispatch nativeHardwareBack to React WebView');
      assert.match(mainActivityKt, /nativeVolumeDownStopAzan/, 'MainActivity must dispatch nativeVolumeDownStopAzan');

      const azanServiceJava = fs.readFileSync(
        path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/AzkarAudioService.java'),
        'utf8'
      );
      assert.match(
        azanServiceJava,
        /shortToneStopRunnable\s*=\s*this::handleShortToneTimeout/,
        'AzkarAudioService must use method reference for shortToneStopRunnable to avoid forward reference'
      );
      assert.match(
        azanServiceJava,
        /AzanAudioPolicy\.shouldAbortOnFocusDenied/,
        'AzkarAudioService must consult AzanAudioPolicy so critical Azan/alarm playback is not dropped on focus denial'
      );
      assert.match(
        azanServiceJava,
        /resolveVerifiedAudioFileName/,
        'AzkarAudioService must verify asset existence with guaranteed section fallback'
      );
      assert.match(
        azanServiceJava,
        /AlarmScheduleTracker\.saveAudioDiagnostic/,
        'AzkarAudioService must persist real MediaPlayer diagnostic state'
      );
      assert.match(
        azanServiceJava,
        /isAzanOrPrayerAlertPlaying\(\)/,
        'AzkarAudioService must expose isAzanOrPrayerAlertPlaying()'
      );
      assert.match(
        azanServiceJava,
        /QUEUE_SEQ\.incrementAndGet\(\)/,
        'AzkarAudioService must use monotonic sequence IDs to prevent FIFO queue key collisions'
      );
      assert.match(
        azanServiceJava,
        /perPrayerSoundOverride/,
        'AzkarAudioService must honor explicit per-prayer soundEnabled=false as well as true'
      );
      assert.match(
        azanServiceJava,
        /perPrayerPreAlertOverride/,
        'AzkarAudioService must honor explicit per-prayer preAlertEnabled overrides'
      );
      assert.match(
        azanServiceJava,
        /perPrayerIqamaOverride/,
        'AzkarAudioService must honor explicit per-prayer iqamaEnabled/iqamaVoice overrides'
      );
      assert.match(
        azanServiceJava,
        /webapp\/audio\//,
        'AzkarAudioService must support webapp/audio/ asset fallback lookup'
      );
      assert.match(
        azanServiceJava,
        /إيقاف الأذان/,
        'AzkarAudioService notification must expose إيقاف الأذان stop action'
      );
      assert.match(
        azanServiceJava,
        /SERVICE_STARTED:/,
        'AzkarAudioService must emit SERVICE_STARTED lifecycle diagnostic logs'
      );
      assert.match(
        azanServiceJava,
        /PLAYBACK_STARTED:/,
        'AzkarAudioService must emit PLAYBACK_STARTED lifecycle diagnostic logs'
      );
      assert.equal(azanServiceJava.includes('AzanAlertActivity'), false, 'AzkarAudioService must not reference AzanAlertActivity');
      assert.equal(azanServiceJava.includes('setFullScreenIntent'), false, 'AzkarAudioService must not call setFullScreenIntent');
      assert.equal(azanServiceJava.includes('WindowManager'), false, 'AzkarAudioService must not use WindowManager overlays');
      assert.match(
        azanServiceJava,
        /setAcceptsDelayedFocusGain\(true\)/,
        'AzkarAudioService must support delayed AudioFocus acquisition instead of dropping Azan'
      );

      // Verify all Home & Settings drawable resources and required MP3 assets exist on disk
      const requiredDrawables = [
        'bg_rafeeq_banner_widget.jpg',
        'bg_settings_fullscreen.png',
        'img_quran_mushaf.jpg',
        'img_azkar_tasbih.jpg',
        'img_hadith_mosque.jpg',
        'ic_rafeeq_app_icon.png',
        'ic_launcher_foreground_rafeeq.png',
        'ic_feat_quran.png',
        'ic_feat_prayer.png',
        'ic_feat_azkar.png',
        'ic_feat_qibla.png',
        'ic_feat_names.png',
        'ic_feat_ruqyah.png',
        'ic_feat_ramadan.png',
        'ic_feat_settings.png',
        'ic_settings_azan.jpg',
        'ic_settings_azkar.jpg',
      ];
      for (const img of requiredDrawables) {
        const p = path.join(rootDir, 'android/app/src/main/res/drawable-nodpi', img);
        assert.ok(fs.existsSync(p) && fs.statSync(p).size > 0, `Missing or empty drawable: ${img}`);
      }
      assert.equal(
        fs.existsSync(path.join(rootDir, 'android/app/src/main/res/drawable-nodpi/bg_home_fullscreen.jpg')),
        false,
        'Obsolete bg_home_fullscreen.jpg should remain removed'
      );
      assert.equal(
        fs.existsSync(path.join(rootDir, 'android/app/src/main/res/drawable-nodpi/ic_launcher_muslim_plus.png')),
        false,
        'Obsolete ic_launcher_muslim_plus.png should remain removed'
      );

      const requiredMp3s = [
        'abdulbasit.mp3',
        'abdulbasit_fajr.mp3',
        'toubar_fajr.mp3',
        'hussary.mp3',
        'nasser_alqatami.mp3',
        'alafasy.mp3',
        'iqama_auto_default.mp3',
        'iqama_1.mp3',
        'kahf_1_3_friday.mp3',
        'sunrise_sunset_tasbih.mp3',
        'pre_prayer_15m.mp3',
        'azkar_sabah.mp3',
        'azkar_massa.mp3',
        'salawat_1.mp3',
        'salawat_2.mp3',
        'salawat_3.mp3',
        'musaharati_1.mp3',
        'iftar_cannon.mp3',
        'qiyam_first_third.mp3',
        'qiyam_last_third.mp3',
        'asmaa_allah_al_husna.mp3',
        'ruqyah_shariah.mp3',
      ];
      for (const mp3 of requiredMp3s) {
        const p = path.join(rootDir, 'android/app/src/main/assets/audio', mp3);
        assert.ok(fs.existsSync(p) && fs.statSync(p).size > 0, `Missing or empty MP3: ${mp3}`);
      }
      for (const removedAzan of ['makkah.mp3', 'madinah.mp3', 'alaqsa.mp3', 'cairo.mp3', 'ibrahim_madani.mp3', 'mohamed_rifaat.mp3', 'mustafa_ismail.mp3']) {
        assert.equal(
          fs.existsSync(path.join(rootDir, 'android/app/src/main/assets/audio', removedAzan)),
          false,
          `Removed Azan file ${removedAzan} must stay deleted`
        );
      }
      assert.equal(
        fs.existsSync(path.join(rootDir, 'android/app/src/main/res/drawable-nodpi/bg_quran_widget_mosque.jpg')),
        false,
        'Duplicate bg_quran_widget_mosque.jpg should remain removed (consolidated to img_hadith_mosque.jpg)'
      );

      const azanPolicyKt = fs.readFileSync(
        path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/service/AzanAudioPolicy.kt'),
        'utf8'
      );
      assert.match(azanPolicyKt, /"ibrahim_madani",\s*"ibrahim_madani\.mp3"[\s\S]*->\s*"abdulbasit\.mp3"/, 'AzanAudioPolicy must normalize removed Azan IDs to abdulbasit.mp3');

      const settingsModalTsx = fs.readFileSync(
        path.join(rootDir, 'src/components/modals/SettingsModal.tsx'),
        'utf8'
      );
      assert.match(settingsModalTsx, /OpenStreetMap Nominatim/, 'Web Privacy Policy must disclose optional Nominatim lookup');
      assert.match(settingsModalTsx, /prayer_configs:\s*prayerConfigsMap/, 'SettingsModal native sync must include full prayer_configs');
      assert.match(settingsModalTsx, /city_name:\s*user\.city\?\.name\s*\|\|\s*'القاهرة'/, 'SettingsModal fallback city must default to القاهرة');

      const alarmSchedulerJava = fs.readFileSync(
        path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/AlarmScheduler.java'),
        'utf8'
      );
      assert.match(
        alarmSchedulerJava,
        /alarmManager\.canScheduleExactAlarms\(\)/,
        'AlarmScheduler backend methods must guard exact alarm APIs with inline canScheduleExactAlarms()'
      );

      const ringerRestoreKt = fs.readFileSync(
        path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/RingerRestoreCoordinator.kt'),
        'utf8'
      );
      assert.match(
        ringerRestoreKt,
        /am\.canScheduleExactAlarms\(\)/,
        'RingerRestoreCoordinator must call am.canScheduleExactAlarms() inline inside exact-alarm guard'
      );

      const recitationManagerKt = fs.readFileSync(
        path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/service/QuranRecitationManager.kt'),
        'utf8'
      );
      assert.match(
        recitationManagerKt,
        /finally\s*\{\s*runCatching\s*\{\s*retriever\.release\(\)\s*\}/,
        'QuranRecitationManager must release MediaMetadataRetriever in a finally block'
      );

      const mediaFileManagerKt = fs.readFileSync(
        path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/data/MediaFileManager.kt'),
        'utf8'
      );
      assert.match(
        mediaFileManagerKt,
        /retryCode !in 200\.\.299/,
        'MediaFileManager HTTP 416 retry must verify HTTP 2xx status before streaming'
      );

      const bootReceiverJava = fs.readFileSync(
        path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/BootReceiver.java'),
        'utf8'
      );
      assert.match(
        bootReceiverJava,
        /computeSalawatWindowForDay\(/,
        'BootReceiver must align Salawat auto start/end in matching timezone calendar'
      );
      assert.match(bootReceiverJava, /"القاهرة"/, 'BootReceiver must fall back to القاهرة default city');
      assert.match(bootReceiverJava, /"egypt"/, 'BootReceiver must fall back to egypt calculation method');
      assert.match(bootReceiverJava, /iqamaMinutesArr\[0\]/, 'BootReceiver must pass dynamic Fajr Iqama delay into computeSalawatWindowForDay');
      assert.match(bootReceiverJava, /Executors\.newSingleThreadExecutor/, 'BootReceiver must use bounded ExecutorService under goAsync()');
      assert.equal(bootReceiverJava.includes('new Thread('), false, 'BootReceiver must not spawn unbounded raw Threads');

      const prayerCalcJava = fs.readFileSync(
        path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/PrayerTimeCalculator.java'),
        'utf8'
      );
      assert.match(prayerCalcJava, /toMinutes\(dhuhrHours\)\s*\+\s*2/, 'PrayerTimeCalculator must match prayerTimes.ts Dhuhr +2m ihtiyat');
      assert.match(
        prayerCalcJava,
        /calculateDailyPrayers\(latitude,\s*longitude,\s*timezoneOffsetHours,\s*dayOfYear,\s*"egypt"/,
        'PrayerTimeCalculator default overload must match React default method (egypt)'
      );

      const appTsx = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf8');
      assert.match(appTsx, /soundService\.isPlaying\('azan'\)/, 'Web VolumeDown handler must stop Azan only');
      assert.match(appTsx, /soundService\.unlockAudioContext\(\)/, 'Web iOS unlocker must unlock AudioContext silently');

      const bridgeKt = fs.readFileSync(
        path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/AndroidWebBridge.kt'),
        'utf8'
      );
      for (const methodName of [
        'fun isNativeAndroid',
        'fun scheduleAlarm',
        'fun syncNativePrayerConfig',
        'fun showOngoingIqamaNotification',
        'fun getPermissionsStatusJson',
        'fun saveImageToGallery',
        'fun getAzanDiagnosticsJson',
      ]) {
        assert.ok(bridgeKt.includes(methodName), `AndroidWebBridge must implement ${methodName}`);
      }
      assert.equal(bridgeKt.includes('openOverlaySettings'), false, 'AndroidWebBridge must not expose overlay settings');
      assert.equal(bridgeKt.includes('openLockScreenDisplaySettings'), false, 'AndroidWebBridge must not expose lock screen display settings');

      const assetHandlerKt = fs.readFileSync(
        path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/WebViewAssetHandler.kt'),
        'utf8'
      );
      assert.match(assetHandlerKt, /appassets\.androidplatform\.net/, 'WebViewAssetHandler must serve appassets.androidplatform.net');
      assert.match(assetHandlerKt, /Partial Content/, 'WebViewAssetHandler must support HTTP 206 Partial Content for audio');
      assert.match(assetHandlerKt, /Content-Range/, 'WebViewAssetHandler must emit Content-Range header');

      const alarmReceiverJava = fs.readFileSync(
        path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/AzkarAlarmReceiver.java'),
        'utf8'
      );
      assert.match(alarmReceiverJava, /STAGE_RECEIVER_ARRIVED/, 'AzkarAlarmReceiver must record STAGE_RECEIVER_ARRIVED');
      assert.match(alarmReceiverJava, /EXPIRED_STALE/, 'AzkarAlarmReceiver must guard against expired prayer triggers');
      assert.match(alarmReceiverJava, /Executors\.newSingleThreadExecutor/, 'AzkarAlarmReceiver must use bounded ExecutorService under goAsync()');
      assert.equal(alarmReceiverJava.includes('new Thread('), false, 'AzkarAlarmReceiver must not spawn unbounded raw Threads');
      assert.match(
        alarmReceiverJava,
        /serviceStartSucceeded\s*=\s*true;[\s\S]*if\s*\(\s*serviceStartSucceeded\s*&&\s*!isTestAlarm[\s\S]*putLong\(dedupKey/,
        'AzkarAlarmReceiver must persist deduplication timestamp ONLY after service start succeeds'
      );
      assert.equal(
        alarmReceiverJava.includes('last_salawat_trigger_ms'),
        false,
        'AzkarAlarmReceiver must standardize cooldown keys under last_trigger_*'
      );

      assert.match(azanServiceJava, /FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK/, 'AzkarAudioService must run with mediaPlayback foreground service type');
      assert.match(azanServiceJava, /shouldSuppressAudioForDeviceSilentOrDnd/, 'AzkarAudioService must respect device Silent and DND modes');
      assert.match(azanServiceJava, /onTaskRemoved\(/, 'AzkarAudioService must survive Recents swipe when active');
      assert.match(azanServiceJava, /STAGE_PLAYBACK_STARTED/, 'AzkarAudioService must record STAGE_PLAYBACK_STARTED');
      assert.match(azanServiceJava, /AUDIO_LOG_TAG\s*=\s*"RafeeqAudio"/, 'AzkarAudioService must use RafeeqAudio tag');
      assert.match(azanServiceJava, /void logPlaybackStage\(/, 'AzkarAudioService must centralize stage logging');
      for (const stage of [
        'SERVICE_CREATED',
        'SERVICE_STARTED',
        'AUDIO_FILE_RESOLVED',
        'AUDIO_FOCUS_REQUESTED',
        'AUDIO_FOCUS_GRANTED',
        'AUDIO_FOCUS_DENIED',
        'MEDIA_PLAYER_CREATED',
        'MEDIA_PLAYER_PREPARED',
        'PLAYBACK_STARTED',
        'PLAYBACK_COMPLETED',
        'PLAYBACK_FAILED',
        'MEDIA_PLAYER_RELEASED',
        'SERVICE_DESTROYED',
      ]) {
        assert.ok(azanServiceJava.includes(`"${stage}"`), `AzkarAudioService must log stage ${stage}`);
      }
      assert.match(
        azanServiceJava,
        /synchronized void stopAudioAndCleanUp\(\)[\s\S]*MediaPlayer mp = mediaPlayer;\s*mediaPlayer = null;/,
        'AzkarAudioService must null-guard MediaPlayer safely inside synchronized cleanup'
      );
      assert.match(
        azanServiceJava,
        /finally\s*\{\s*if\s*\(afd\s*!=\s*null\)[\s\S]*afd\.close\(\)/,
        'AzkarAudioService must close AssetFileDescriptor inside a finally block'
      );

      const proguardPro = fs.readFileSync(path.join(rootDir, 'android/app/proguard-rules.pro'), 'utf8');
      assert.match(proguardPro, /@android\.webkit\.JavascriptInterface/, 'proguard-rules.pro must preserve @JavascriptInterface methods');

      const webappDir = path.join(rootDir, 'android/app/src/main/assets/webapp');
      assert.ok(fs.existsSync(path.join(webappDir, 'index.html')), 'Synced webapp/index.html must exist');
      assert.ok(fs.existsSync(path.join(webappDir, 'assets/icons/prayer.png')), 'Synced offline prayer.png icon must exist');

      // Independent Debug APK build & artifact upload even without release signing secrets
      assert.match(workflowBuild, /:app:assembleDebug\s+--stacktrace/, 'build.yml must run independent :app:assembleDebug');
      assert.match(workflowBuild, /name:\s*Rafiq-Almuslim-Debug-APK/, 'build.yml must upload Rafiq-Almuslim-Debug-APK artifact');
      assert.match(workflowBuild, /if:\s*\$\{\{\s*!cancelled\(\)\s*&&\s*steps\.verify-debug-apk\.outputs\.debug_apk_ready\s*==\s*'true'\s*\}\}/);

      // Egyptian General Authority of Survey (EGAS) default parameters across React & Android Native
      const prayerTimesTs = fs.readFileSync(path.join(rootDir, 'src/utils/prayerTimes.ts'), 'utf8');
      assert.match(prayerTimesTs, /id:\s*'egypt'[\s\S]*fajrAngle:\s*19\.5,\s*ishaAngle:\s*17\.5,\s*ishaInterval:\s*0/);
      assert.equal(resolveCalculationMethodId('egas'), 'egypt');
      const nativePrefsKt = fs.readFileSync(
        path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/data/NativePreferences.kt'),
        'utf8'
      );
      assert.match(nativePrefsKt, /calc_method_manually_set/);
      assert.match(nativePrefsKt, /normalizeCalcMethodId/);
      const prayerModelKt = fs.readFileSync(
        path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/model/PrayerModel.kt'),
        'utf8'
      );
      assert.match(prayerModelKt, /recommendedCalcMethod:\s*String\s*=\s*"egypt"/);
      assert.match(prayerCalcJava, /double\s+fajrAngle\s*=\s*19\.5;/);
      assert.match(bootReceiverJava, /calc_method_manually_set/);

      // Verify Cairo EGAS calculation differs cleanly from Umm Al-Qura (19.5°/17.5° vs 18.5°/90m)
      const cairo = CITIES_LIST.find((c) => c.id === 'cairo')!;
      assert.equal(cairo.recommendedMethod, 'egypt');
      assert.equal(isEgyptCity(cairo), true);
      assert.equal(resolveRecommendedMethodForCity({ name: 'طنطا', country: 'مصر', timezone: 'Africa/Cairo', recommendedMethod: 'makkah' }), 'egypt');
      const makkahCity = CITIES_LIST.find((c) => c.id === 'makkah')!;
      assert.equal(isEgyptCity(makkahCity), false);
      assert.equal(resolveRecommendedMethodForCity(makkahCity), 'makkah');
      const summerDate = new Date(2026, 5, 21, 12, 0, 0);
      const cairoEgas = calculatePrayerTimes(cairo, summerDate, 'egypt', 'standard', {}, 'winter');
      const cairoUmmAlQura = calculatePrayerTimes(cairo, summerDate, 'makkah', 'standard', {}, 'winter');
      const egasFajr = cairoEgas.find((p) => p.key === 'fajr')!;
      const uaqFajr = cairoUmmAlQura.find((p) => p.key === 'fajr')!;
      const egasMaghrib = cairoEgas.find((p) => p.key === 'maghrib')!;
      const egasIsha = cairoEgas.find((p) => p.key === 'isha')!;
      const uaqMaghrib = cairoUmmAlQura.find((p) => p.key === 'maghrib')!;
      const uaqIsha = cairoUmmAlQura.find((p) => p.key === 'isha')!;
      assert.ok(egasFajr.timestamp.getTime() < uaqFajr.timestamp.getTime(), 'EGAS 19.5° Fajr must be earlier than Umm Al-Qura 18.5°');
      assert.equal(
        Math.round((uaqIsha.timestamp.getTime() - uaqMaghrib.timestamp.getTime()) / 60000),
        90,
        'Umm Al-Qura Isha must stay 90m after Maghrib when explicitly selected'
      );
      assert.notEqual(
        Math.round((egasIsha.timestamp.getTime() - egasMaghrib.timestamp.getTime()) / 60000),
        90,
        'EGAS 17.5° Cairo summer Isha must not use Umm Al-Qura 90-minute fixed interval'
      );

      // Prayer Azan exact-only policy in AlarmScheduleTracker.java & duaAfterVoice chaining
      const prayerAzanBranchMatch = trackerJava.match(
        /if\s*\("prayer_azan"\.equals\(section\)\)\s*\{([\s\S]*?)\}\s*else if\s*\(sdkInt\s*>=\s*Build\.VERSION_CODES\.M\)/
      );
      assert.ok(prayerAzanBranchMatch, 'AlarmScheduleTracker must isolate "prayer_azan" exact-scheduling branch');
      const prayerAzanBranch = prayerAzanBranchMatch![1];
      assert.match(prayerAzanBranch, /scheduleAlarmClock/, 'prayer_azan branch must attempt scheduleAlarmClock first');
      assert.match(prayerAzanBranch, /scheduleExactWhileIdle/, 'prayer_azan branch must fall back to scheduleExactWhileIdle on AlarmClock failure');
      assert.match(prayerAzanBranch, /ScheduleMode\.FAILED/, 'prayer_azan branch must mark FAILED if exact methods fail or canExact is false');
      assert.equal(
        prayerAzanBranch.includes('scheduleInexactWhileIdle'),
        false,
        'prayer_azan branch must NEVER downgrade to scheduleInexactWhileIdle'
      );

      assert.match(alarmSchedulerJava, /putExtra\("duaAfterVoice"/, 'AlarmScheduler must forward duaAfterVoice extra');
      assert.match(alarmSchedulerJava, /result\.failedSections\.contains\("prayer_azan"\)/, 'AlarmScheduler must log STAGE_FAILED explicitly when prayer_azan fails');
      assert.match(alarmReceiverJava, /putExtra\("duaAfterVoice"/, 'AzkarAlarmReceiver must forward duaAfterVoice extra');
      assert.match(azanServiceJava, /webapp\/assets\/aistudio\//, 'AzkarAudioService must check webapp/assets/aistudio/ asset path');
      assert.match(azanServiceJava, /currentDuaAfterVoice/, 'AzkarAudioService must track currentDuaAfterVoice for post-Azan dua chaining');
      assert.match(workflowBuild, /id:\s*upload-debug-apk/, 'build.yml must identify upload-debug-apk step');
      assert.match(workflowBuild, /Consolidated Verification & Debug APK Summary/, 'build.yml must emit consolidated Debug & verification summary');
      assert.match(workflowBuild, /Final Release AAB & APK Job Outcome/, 'build.yml must emit consolidated Release AAB & APK summary');

      // Security hardening & duplicate cleanup assertions
      const shareContentTs = fs.readFileSync(path.join(rootDir, 'src/utils/shareContent.ts'), 'utf8');
      assert.equal(shareContentTs.includes('.innerHTML'), false, 'shareContent.ts must not assign raw HTML via innerHTML');
      assert.match(mainActivityKt, /safeBrowsingEnabled\s*=\s*true/, 'MainActivity must enable WebView Safe Browsing');
      assert.match(mainActivityKt, /allowFileAccessFromFileURLs\s*=\s*false/, 'MainActivity must disable file URL file access');
      assert.match(mainActivityKt, /addCategory\(Intent\.CATEGORY_BROWSABLE\)/, 'MainActivity must restrict external URL intents to BROWSABLE HTTPS');
      const quranServiceKt = fs.readFileSync(
        path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/service/QuranPlaybackService.kt'),
        'utf8'
      );
      assert.match(quranServiceKt, /catch\s*\(e:\s*Exception\)/, 'QuranPlaybackService must handle Android 14+ foreground service restriction safely');
      const mediaManagerKt = fs.readFileSync(
        path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/data/MediaFileManager.kt'),
        'utf8'
      );
      assert.match(mediaManagerKt, /parsed\.userInfo\.isNullOrBlank\(\)/, 'MediaFileManager must reject URLs containing userinfo');
      assert.match(mediaManagerKt, /AlMoazen-Android\/2\.3/, 'MediaFileManager must advertise version 2.3 User-Agent');
      const serverTs = fs.readFileSync(path.join(rootDir, 'server.ts'), 'utf8');
      assert.match(serverTs, /isAllowedApiOrigin\(/, 'server.ts must validate CORS origins against an allowlist');
      assert.equal(serverTs.includes('details: error?.message'), false, 'server.ts must not expose raw internal exception messages to API clients');
      assert.equal(fs.existsSync(path.join(rootDir, 'public/assets/notifications')), false, 'Duplicate public/assets/notifications directory must remain removed');
      assert.equal(fs.existsSync(path.join(rootDir, 'src/assets/images')), false, 'Duplicate src/assets/images directory must remain removed');
    }
  );

  console.log(`\nAll ${passed} integration test suites passed successfully.`);
  process.exit(0);
}

runIntegrationTests();
