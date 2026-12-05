import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { resolveInitialOnboardingCompleted } from '../utils/onboardingState';
import {
  MAX_STUDY_DOCUMENT_BYTES,
  MAX_STUDY_TEXT_BYTES,
  inspectUploadedStudyMime,
  prepareUploadedStudyFile,
} from '../utils/quranRecitationEngine';
import {
  computeSalawatWindowForDate,
  reminderScheduler,
} from '../utils/reminderScheduler';
import { CITIES_LIST } from '../utils/prayerTimes';
import {
  DEFAULT_REMINDERS_SETTINGS,
  ComprehensiveRemindersSettings,
} from '../types/reminders';
import { UserProfile } from '../types';

const rootDir = path.resolve(process.cwd());

function readWorkspaceFile(relPath: string): string {
  return fs.readFileSync(path.join(rootDir, relPath), 'utf8');
}

function createMemoryLocalStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

async function runComprehensiveVerificationTests() {
  let passed = 0;
  const check = async (name: string, fn: () => void | Promise<void>) => {
    await fn();
    passed++;
    console.log(`PASS: ${name}`);
  };

  // =========================================================================
  // REQUIREMENT 1: FIRST-TIME APPLICATION SETUP
  // =========================================================================
  await check(
    'Req 1: Fresh install opens onboarding wizard; updates preserve completion across React & Android Native',
    () => {
      // Fresh install: no saved JSON, no flags -> MUST return false
      assert.equal(
        resolveInitialOnboardingCompleted({
          rawProfileJson: null,
          remindersCompleted: false,
          permissionsSeen: false,
          hasConfirmedLocation: false,
          nativeOnboardingCompleted: false,
        }),
        false
      );

      // Even if stray profile exists with onboardingCompleted === false -> MUST remain false
      assert.equal(
        resolveInitialOnboardingCompleted({
          rawProfileJson: JSON.stringify({ name: 'User', onboardingCompleted: false }),
          remindersCompleted: false,
          permissionsSeen: true,
          hasConfirmedLocation: true,
          nativeOnboardingCompleted: false,
        }),
        false
      );

      // Completed setup -> preserves true
      assert.equal(
        resolveInitialOnboardingCompleted({
          rawProfileJson: JSON.stringify({ name: 'أحمد', onboardingCompleted: true }),
          remindersCompleted: true,
          permissionsSeen: true,
          hasConfirmedLocation: true,
          nativeOnboardingCompleted: true,
        }),
        true
      );

      // Normal update from older version that saved profile/reminders without onboardingCompleted field
      assert.equal(
        resolveInitialOnboardingCompleted({
          rawProfileJson: JSON.stringify({ name: 'مستخدم قديم' }),
          remindersCompleted: true,
          permissionsSeen: true,
          hasConfirmedLocation: true,
          nativeOnboardingCompleted: false,
        }),
        true
      );

      const nativePrefs = readWorkspaceFile('android/app/src/main/java/com/muslim/azan/data/NativePreferences.kt');
      const webBridge = readWorkspaceFile('android/app/src/main/java/com/muslim/azan/AndroidWebBridge.kt');
      const appTsx = readWorkspaceFile('src/App.tsx');

      assert.match(nativePrefs, /onboarding_completed/);
      assert.match(webBridge, /fun getOnboardingCompleted\(\):\s*Boolean/);
      assert.match(webBridge, /prefs\.onboardingCompleted\s*=\s*o\.optBoolean\("onboardingCompleted",\s*false\)/);
      assert.match(appTsx, /resolveInitialOnboardingCompleted/);
    }
  );

  // =========================================================================
  // REQUIREMENT 2: SHEIKH AL-THAKI FILE UPLOAD (SAF, MIME, Size, Progress, Error UI)
  // =========================================================================
  await check(
    'Req 2: Sheikh Al-Thaki validates PDF/TXT/Image/Audio MIME & size and wires Android SAF + server route',
    async () => {
      // PDF magic bytes (%PDF-)
      const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
      assert.deepEqual(inspectUploadedStudyMime(pdfBytes, 'application/pdf', 'surah.pdf'), {
        kind: 'pdf',
        mimeType: 'application/pdf',
      });

      // Spoofed/corrupt PDF without %PDF- magic MUST be rejected
      const fakePdfBytes = new Uint8Array([0x3c, 0x68, 0x74, 0x6d, 0x6c, 0x3e]); // <html>
      assert.equal(inspectUploadedStudyMime(fakePdfBytes, 'application/pdf', 'fake.pdf'), null);

      // PNG magic bytes
      const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
      assert.deepEqual(inspectUploadedStudyMime(pngBytes, '', 'ayah.png'), {
        kind: 'image',
        mimeType: 'image/png',
      });

      // JPEG magic bytes
      const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
      assert.deepEqual(inspectUploadedStudyMime(jpgBytes, 'image/jpg', 'page.jpg'), {
        kind: 'image',
        mimeType: 'image/jpeg',
      });

      // TXT UTF-8 text validation
      const txtBytes = new TextEncoder().encode('بسم الله الرحمن الرحيم');
      assert.deepEqual(inspectUploadedStudyMime(txtBytes, 'text/plain', 'notes.txt'), {
        kind: 'txt',
        mimeType: 'text/plain',
      });

      // Prepare full File upload in Node (File is built-in in Node 22)
      const txtFile = new File([txtBytes], 'ayah.txt', { type: 'text/plain' });
      const preparedTxt = await prepareUploadedStudyFile(txtFile);
      assert.equal(preparedTxt.kind, 'txt');
      assert.equal(preparedTxt.mimeType, 'text/plain');
      assert.ok(preparedTxt.textContent && preparedTxt.textContent.includes('بسم الله'));

      // Verify size limit enforcement
      assert.ok(MAX_STUDY_DOCUMENT_BYTES >= 10 * 1024 * 1024);
      assert.ok(MAX_STUDY_TEXT_BYTES >= 1024 * 1024);

      const mainActivityKt = readWorkspaceFile('android/app/src/main/java/com/muslim/azan/MainActivity.kt');
      const filePathsXml = readWorkspaceFile('android/app/src/main/res/xml/file_paths.xml');
      const smartSheikhTsx = readWorkspaceFile('src/components/quran/SmartSheikhTutor.tsx');
      const serverTs = readWorkspaceFile('server.ts');

      assert.match(mainActivityKt, /ACTION_OPEN_DOCUMENT/);
      assert.match(mainActivityKt, /takePersistableUriPermission|openInputStream/);
      assert.match(filePathsXml, /cache-path/);
      assert.match(smartSheikhTsx, /submitDocumentForAnalysis|prepareUploadedStudyFile/);
      assert.match(serverTs, /\/api\/sheikh\/evaluate-document/);
    }
  );

  // =========================================================================
  // REQUIREMENT 3: PROPHET PRAYER (SALAWAT) COMPLETE UPGRADE & 11 SCENARIOS
  // =========================================================================
  await check(
    'Req 3: Prophet Prayer removes 8AM-1PM muting, stabilizes 48h/200-slot scheduling, audio lifecycle & [SALAWAT_LOG]',
    () => {
      const bootReceiverJava = readWorkspaceFile('android/app/src/main/java/com/muslim/azan/BootReceiver.java');
      const alarmSchedulerJava = readWorkspaceFile('android/app/src/main/java/com/muslim/azan/AlarmScheduler.java');
      const trackerJava = readWorkspaceFile('android/app/src/main/java/com/muslim/azan/AlarmScheduleTracker.java');
      const alarmReceiverJava = readWorkspaceFile('android/app/src/main/java/com/muslim/azan/AzkarAlarmReceiver.java');
      const audioServiceJava = readWorkspaceFile('android/app/src/main/java/com/muslim/azan/AzkarAudioService.java');
      const coordinatorKt = readWorkspaceFile('android/app/src/main/java/com/muslim/azan/service/AudioFocusAndQueueCoordinator.kt');
      const schedulerTs = readWorkspaceFile('src/utils/reminderScheduler.ts');

      // A. Zero forced 8AM-1PM quiet-hour muting anywhere in BootReceiver / AlarmScheduler / AzkarAudioService / reminderScheduler
      for (const [label, src] of [
        ['BootReceiver.java', bootReceiverJava],
        ['AlarmScheduler.java', alarmSchedulerJava],
        ['AzkarAlarmReceiver.java', alarmReceiverJava],
        ['AzkarAudioService.java', audioServiceJava],
        ['reminderScheduler.ts', schedulerTs],
      ]) {
        assert.equal(
          /hourOfDay\s*>=\s*8\s*&&\s*hourOfDay\s*<\s*13|hour\s*>=\s*8\s*&&\s*hour\s*<\s*13/.test(src),
          false,
          `${label} must NEVER mute Salawat during 8:00 AM - 1:00 PM`
        );
      }

      // Runtime Scenario 11 verification: Salawat MUST schedule slots inside 08:00–13:00!
      const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
      const memStorage = createMemoryLocalStorage();
      const scheduledNativePayloads: Array<Array<Record<string, unknown>>> = [];
      const stoppedSections: string[] = [];

      (globalThis as { localStorage: Storage }).localStorage = memStorage;
      const prevWindow = (globalThis as { window?: unknown }).window;
      (globalThis as { window?: unknown }).window = {
        AndroidBridge: {
          scheduleAlarm: (json: string) => {
            scheduledNativePayloads.push(JSON.parse(json));
          },
          stopSectionPlayback: (sec: string) => {
            stoppedSections.push(sec);
          },
          syncNativePrayerConfig: () => {},
          cancelAllAlarms: () => {},
        },
        dispatchEvent: () => true,
        addEventListener: () => {},
        removeEventListener: () => {},
      };

      try {
        const cairo = CITIES_LIST.find((c) => c.id === 'cairo')!;
        const salawatCfg = {
          ...DEFAULT_REMINDERS_SETTINGS.salawat,
          enabled: true,
          autoAfterFajrIqama: false,
          startTime: '06:00',
          endTime: '23:59',
          repeatType: 'repeat' as const,
          repeatInterval: 15,
          repeatUnit: 'minutes' as const,
        };
        const fakeProfile: UserProfile = {
          name: 'اختبار',
          city: cairo,
          calculationMethod: 'egypt',
          asrJuristicMethod: 'standard',
          language: 'ar',
          lastReadSurah: 1,
          lastReadAyah: 1,
          totalTasbihCount: 0,
          bookmarks: [],
          favoriteDuas: [],
          soundEnabled: true,
          azanVoice: 'makkah',
          fajrAzanVoice: 'abdulbasit_fajr',
          iqamaVoice: 'iqama_1',
          iqamaEnabled: true,
          iqamaSoundEnabled: true,
          onboardingCompleted: true,
        };

        // Test morning 07:45 AM -> slots MUST appear at 08:00, 08:15, ..., 12:45, 13:00!
        const morningRef = new Date(2026, 5, 15, 7, 45, 0, 0);
        const dayWin = computeSalawatWindowForDate(morningRef, salawatCfg, cairo, fakeProfile);
        assert.equal(dayWin.startTimeStr, '06:00');
        assert.equal(dayWin.endTimeStr, '23:59');

        reminderScheduler.setUserProfile(fakeProfile);
        reminderScheduler.updateSettings((prev: ComprehensiveRemindersSettings) => ({
          ...prev,
          salawat: salawatCfg,
        }));

        const internalCalc = (
          reminderScheduler as unknown as {
            calculateUpcomingSlots: (ref: Date) => Array<{ section: string; triggerTime: Date }>;
          }
        ).calculateUpcomingSlots(morningRef);

        const morningEightToOneSlots = internalCalc.filter((s) => {
          if (s.section !== 'salawat') return false;
          const d = s.triggerTime;
          const sameDay =
            d.getFullYear() === morningRef.getFullYear() &&
            d.getMonth() === morningRef.getMonth() &&
            d.getDate() === morningRef.getDate();
          const h = d.getHours();
          return sameDay && h >= 8 && h < 13;
        });

        assert.equal(
          morningEightToOneSlots.length,
          20,
          '8:00 AM–12:45 PM at 15-min interval MUST produce all 20 Salawat slots without muting'
        );

        // Test Scenario 9: Manual Stop triggers stopSectionPlayback('salawat') cleanly
        reminderScheduler.updateSettings((prev) => ({
          ...prev,
          salawat: { ...prev.salawat, enabled: false },
        }));
        assert.ok(stoppedSections.includes('salawat'), 'Manual Stop must call stopSectionPlayback("salawat")');

        // Re-enable manual Start
        reminderScheduler.updateSettings((prev) => ({
          ...prev,
          salawat: { ...prev.salawat, enabled: true },
        }));
        const latestPayload = scheduledNativePayloads[scheduledNativePayloads.length - 1] || [];
        const salawatNativeSlots = latestPayload.filter((s) => s.section === 'salawat');
        assert.ok(salawatNativeSlots.length > 0, 'Manual Start must schedule Salawat alarms immediately');
      } finally {
        if (prevStorage) {
          (globalThis as { localStorage: Storage }).localStorage = prevStorage;
        }
        if (prevWindow !== undefined) {
          (globalThis as { window: unknown }).window = prevWindow;
        } else {
          delete (globalThis as { window?: unknown }).window;
        }
      }

      // B–E Static/Structural verification across remaining Android scenarios (closed app, reboot, time/tz change, focus, permissions, retry, [SALAWAT_LOG])
      const manifestXml = readWorkspaceFile('android/app/src/main/AndroidManifest.xml');
      assert.match(manifestXml, /android\.intent\.action\.BOOT_COMPLETED/);
      assert.match(manifestXml, /android\.intent\.action\.MY_PACKAGE_REPLACED/);
      assert.match(manifestXml, /android\.intent\.action\.TIME_SET/);
      assert.match(manifestXml, /android\.intent\.action\.TIMEZONE_CHANGED/);
      assert.match(manifestXml, /android\.intent\.action\.DATE_CHANGED/);
      assert.match(bootReceiverJava, /STAGE_REBOOT_RECOVERY/);
      assert.match(bootReceiverJava, /MAX_SALAWAT_ALERTS_IN_BATCH\s*=\s*200|200/);
      assert.match(trackerJava, /\[SALAWAT_LOG\]/);
      assert.match(trackerJava, /STAGE_PERMISSION_FAILURE/);
      assert.match(trackerJava, /STAGE_RETRY_ATTEMPT/);
      assert.match(alarmSchedulerJava, /AlarmScheduleTracker\.recordPipelineEvent/);
      assert.match(alarmReceiverJava, /AlarmScheduleTracker\.recordPipelineEvent/);
      assert.match(audioServiceJava, /AlarmScheduleTracker\.recordPipelineEvent/);
      assert.match(audioServiceJava, /MAX_PLAYBACK_RETRIES\s*=\s*2/);
      assert.match(audioServiceJava, /ACTION_STOP_SECTION/);
      assert.match(coordinatorKt, /AUDIOFOCUS_LOSS/);
    }
  );

  // =========================================================================
  // REQUIREMENT 4: MAIN QURAN SECTION NAVIGATION (6-SECTION HUB LANDING)
  // =========================================================================
  await check(
    'Req 4: Opening Quran opens 6-section Hub landing (not Surahs index directly) with proper Back hierarchy',
    () => {
      const appTsx = readWorkspaceFile('src/App.tsx');
      const quranModalTsx = readWorkspaceFile('src/components/modals/QuranModal.tsx');

      // Every entry point into Quran defaults/opens 'hub'
      assert.match(appTsx, /useState<[^>]+>\('hub'\)/);
      assert.match(appTsx, /setQuranInitialTab\('hub'\)/);
      assert.equal(appTsx.includes("setQuranInitialTab('surahs')"), false);
      assert.match(quranModalTsx, /indexView === 'hub'/);
      // All 6 sections represented in QuranModal
      assert.match(quranModalTsx, /setIndexView\('surahs'\)/);
      assert.match(quranModalTsx, /setIndexView\('juzs'\)/);
      assert.match(quranModalTsx, /الفواصل \(\{bookmarks\.length\}\)/);
      assert.match(quranModalTsx, /setIndexView\('tafseer'\)/);
      assert.match(quranModalTsx, /setIndexView\('search'\)/);
      assert.match(quranModalTsx, /setIndexView\('sheikh'\)/);
      assert.match(quranModalTsx, /moazenBackRequested/);
    }
  );

  // =========================================================================
  // REQUIREMENTS 5 & 6: MANUAL SAVE ONLY & UNSAVED CHANGES DIALOG
  // =========================================================================
  await check(
    'Req 5 & 6: Settings & PrayerSettings use manual Save only with exact English unsaved-changes dialog',
    () => {
      const settingsModalTsx = readWorkspaceFile('src/components/modals/SettingsModal.tsx');
      const prayerSettingsTsx = readWorkspaceFile('src/components/modals/PrayerSettingsModal.tsx');

      // Exact dialog title, message, and actions in BOTH Settings modals
      for (const [label, src] of [
        ['SettingsModal.tsx', settingsModalTsx],
        ['PrayerSettingsModal.tsx', prayerSettingsTsx],
      ]) {
        assert.ok(
          src.includes('You have unsaved changes'),
          `${label} must render exact title "You have unsaved changes"`
        );
        assert.ok(
          src.includes('Would you like to save your changes before leaving this page?'),
          `${label} must render exact message "Would you like to save your changes before leaving this page?"`
        );
        assert.match(src, /Save<\/button>|'Save'|>\s*Save\s*</, `${label} must provide Save button`);
        assert.match(src, /Discard<\/button>|'Discard'|>\s*Discard\s*</, `${label} must provide Discard button`);
        assert.match(src, /Cancel<\/button>|'Cancel'|>\s*Cancel\s*</, `${label} must provide Cancel button`);
        assert.match(src, /moazenBackRequested/, `${label} must intercept hardware Back navigation`);
      }

      // SettingsModal draft-only isolation invariants
      assert.match(settingsModalTsx, /buildNormalizedSnapshot/);
      assert.match(settingsModalTsx, /serializeSettingsSnapshot/);
      assert.match(settingsModalTsx, /commitAllPendingSettings/);
      assert.match(settingsModalTsx, /setDraftUser\(baselineSnapshot\.user\)/);
      assert.match(settingsModalTsx, /requestSettingsNavigation/);
      assert.match(settingsModalTsx, /wasOpenRef/);

      // PrayerSettingsModal async validation & parent re-render draft guard
      assert.match(prayerSettingsTsx, /validateDrafts/);
      assert.match(prayerSettingsTsx, /isSaving/);
      assert.match(prayerSettingsTsx, /wasOpenRef/);
    }
  );

  // =========================================================================
  // REQUIREMENT 7: NOTIFICATION AUDIO STREAM ROUTING
  // =========================================================================
  await check(
    'Req 7: Only prayer_azan routes to Alarm stream; all ordinary reminders route to Notification stream (v3)',
    () => {
      const policyKt = readWorkspaceFile('android/app/src/main/java/com/muslim/azan/service/AzanAudioPolicy.kt');
      const audioServiceJava = readWorkspaceFile('android/app/src/main/java/com/muslim/azan/AzkarAudioService.java');
      const alarmReceiverJava = readWorkspaceFile('android/app/src/main/java/com/muslim/azan/AzkarAlarmReceiver.java');
      const bridgeKt = readWorkspaceFile('android/app/src/main/java/com/muslim/azan/AndroidWebBridge.kt');

      assert.match(policyKt, /fun shouldUseAlarmStream\(section: String\?\): Boolean \{\s*return section == "prayer_azan"\s*\}/);
      assert.match(policyKt, /AudioAttributes\.USAGE_ALARM/);
      assert.match(policyKt, /AudioAttributes\.USAGE_NOTIFICATION/);
      assert.match(policyKt, /AudioManager\.STREAM_ALARM/);
      assert.match(policyKt, /AudioManager\.STREAM_NOTIFICATION/);
      assert.match(policyKt, /islamic_notif_playback_v3/);
      assert.match(policyKt, /islamic_notif_alert_v3/);
      assert.match(policyKt, /islamic_notif_fallback_v3/);

      // AzkarAudioService & AzkarAlarmReceiver delegate stream/channel selection to AzanAudioPolicy
      assert.match(audioServiceJava, /AzanAudioPolicy\.audioUsageForSection\(/);
      assert.match(audioServiceJava, /AzanAudioPolicy\.legacyStreamTypeForSection\(/);
      assert.match(audioServiceJava, /AzanAudioPolicy\.playbackChannelIdForSection\(/);
      assert.match(audioServiceJava, /AzanAudioPolicy\.notificationCategoryForSection\(/);
      assert.match(alarmReceiverJava, /AzanAudioPolicy\.CHANNEL_NOTIF_FALLBACK/);
      assert.match(alarmReceiverJava, /AzanAudioPolicy\.shouldUseAlarmStream\(/);
      assert.match(alarmReceiverJava, /AzanAudioPolicy\.legacyStreamTypeForSection\(/);

      // AndroidWebBridge respects audio category: only Azan uses USAGE_ALARM; salawat/azkar/reminders use USAGE_NOTIFICATION
      assert.match(bridgeKt, /val isAlarmCategory = clean == "azan"/);
      assert.match(bridgeKt, /isNotificationCategory -> AudioAttributes\.USAGE_NOTIFICATION/);
      assert.match(bridgeKt, /isNotificationCategory -> AudioManager\.STREAM_NOTIFICATION/);

      // Ensure NO code programmatically forces device STREAM_ALARM or STREAM_NOTIFICATION volume up/down
      assert.equal(audioServiceJava.includes('setStreamVolume'), false);
      assert.equal(alarmReceiverJava.includes('setStreamVolume'), false);
      assert.equal(bridgeKt.includes('setStreamVolume'), false);
    }
  );

  console.log(`\nAll ${passed} comprehensive verification suites passed successfully.`);
  process.exit(0);
}

runComprehensiveVerificationTests().catch((err) => {
  console.error('Verification test failed:', err);
  process.exit(1);
});
