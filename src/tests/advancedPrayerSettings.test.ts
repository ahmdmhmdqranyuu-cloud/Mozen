import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  OBLIGATORY_PRAYER_KEYS,
  buildPrayerConfigDraftsMap,
  commitPrayerDraftChanges,
  computeModifiedPrayerFields,
  getPrayerConfig,
  hasAnyPrayerDraftChanges,
} from '../utils/prayerSettings';
import { calculatePrayerTimes, CITIES_LIST } from '../utils/prayerTimes';
import { DUA_AFTER_AZAN_OPTIONS } from '../utils/audioPlayer';
import { UserProfile } from '../types';

function createTestUser(): UserProfile {
  return {
    name: 'اختبار',
    city: CITIES_LIST[0],
    calculationMethod: 'egypt',
    asrJuristicMethod: 'standard',
    language: 'ar',
    manualPrayerAdjustments: {
      fajr: 0,
      sunrise: 0,
      duha: 0,
      dhuhr: 0,
      asr: 0,
      maghrib: 0,
      isha: 0,
    },
    soundEnabled: true,
    azanVoice: 'makkah',
    fajrAzanVoice: 'abdulbasit_fajr',
    iqamaVoice: 'iqama_1',
    iqamaIntervals: {
      fajr: 15,
      dhuhr: 15,
      asr: 15,
      maghrib: 7,
      isha: 15,
    },
    totalTasbihCount: 0,
    lastReadSurah: 1,
    lastReadAyah: 1,
    bookmarks: [],
    favoriteDuas: [],
    prayersToday: {
      fajr: false,
      dhuhr: false,
      asr: false,
      maghrib: false,
      isha: false,
    },
  };
}

// 1. Verify defaults for 5 obligatory prayers hydrate iqamaEnabled, iqamaMinutes, duaAfterVoice
{
  const user = createTestUser();
  const fajr = getPrayerConfig(user, 'fajr');
  const maghrib = getPrayerConfig(user, 'maghrib');

  assert.equal(fajr.iqamaEnabled, true);
  assert.equal(fajr.iqamaMinutes, 15);
  assert.equal(fajr.duaAfterVoice, 'dua_after_azan');
  assert.equal(maghrib.iqamaMinutes, 7);
}

// 2. Verify non-cumulative offset calculation across arbitrary consecutive offsets
{
  const user = createTestUser();
  const baseDate = new Date(2026, 4, 15, 12, 0, 0);
  const zeroFajr = calculatePrayerTimes(user.city, baseDate, 'egypt', 'standard', { fajr: 0 }).find(
    (p) => p.key === 'fajr'
  )!;
  const plus15Fajr = calculatePrayerTimes(user.city, baseDate, 'egypt', 'standard', {
    fajr: 15,
  }).find((p) => p.key === 'fajr')!;
  const minus10Fajr = calculatePrayerTimes(user.city, baseDate, 'egypt', 'standard', {
    fajr: -10,
  }).find((p) => p.key === 'fajr')!;

  assert.equal(
    Math.round((plus15Fajr.timestamp.getTime() - zeroFajr.timestamp.getTime()) / 60000),
    15
  );
  assert.equal(
    Math.round((minus10Fajr.timestamp.getTime() - zeroFajr.timestamp.getTime()) / 60000),
    -10
  );
}

// 3. Verify diff-only generalization ('all_modified_only'):
//    Modifying only volumePercent + duaAfterVoice on Fajr updates those two fields on all 5 prayers
//    while leaving each prayer's independent offsetMinutes, iqamaMinutes, and azanVoice untouched.
{
  let user = createTestUser();
  const initialDhuhr = getPrayerConfig(user, 'dhuhr');
  user = {
    ...user,
    prayerConfigs: {
      fajr: { ...getPrayerConfig(user, 'fajr'), offsetMinutes: 5 },
      dhuhr: { ...initialDhuhr, offsetMinutes: -3, iqamaMinutes: 20, azanVoice: 'madinah' },
    },
    manualPrayerAdjustments: { fajr: 5, dhuhr: -3 },
  };

  const baselines = buildPrayerConfigDraftsMap(user, OBLIGATORY_PRAYER_KEYS);
  const drafts = buildPrayerConfigDraftsMap(user, OBLIGATORY_PRAYER_KEYS);

  assert.equal(hasAnyPrayerDraftChanges(baselines, drafts, OBLIGATORY_PRAYER_KEYS), false);

  drafts.fajr = {
    ...drafts.fajr,
    volumePercent: 65,
    duaAfterVoice: 'salawat_2',
  };

  const changedFajr = computeModifiedPrayerFields(baselines.fajr, drafts.fajr);
  assert.deepEqual(changedFajr.sort(), ['duaAfterVoice', 'volumePercent']);

  const updated = commitPrayerDraftChanges(
    user,
    baselines,
    drafts,
    'all_modified_only',
    'fajr',
    OBLIGATORY_PRAYER_KEYS
  );

  for (const key of OBLIGATORY_PRAYER_KEYS) {
    assert.equal(updated.prayerConfigs![key]!.volumePercent, 65);
    assert.equal(updated.prayerConfigs![key]!.duaAfterVoice, 'salawat_2');
  }
  // Independent untouched settings on Dhuhr must remain preserved
  assert.equal(updated.prayerConfigs!.dhuhr!.offsetMinutes, -3);
  assert.equal(updated.prayerConfigs!.dhuhr!.iqamaMinutes, 20);
  assert.equal(updated.prayerConfigs!.dhuhr!.azanVoice, 'madinah');
  assert.equal(updated.prayerConfigs!.maghrib!.iqamaMinutes, 7);
}

// 4. Verify 'current_only' commits edited tabs only and preserves other prayers untouched
{
  const user = createTestUser();
  const baselines = buildPrayerConfigDraftsMap(user, OBLIGATORY_PRAYER_KEYS);
  const drafts = buildPrayerConfigDraftsMap(user, OBLIGATORY_PRAYER_KEYS);

  drafts.asr = {
    ...drafts.asr,
    iqamaEnabled: false,
    iqamaMinutes: 25,
    silentDuringPrayer: true,
  };

  const updated = commitPrayerDraftChanges(
    user,
    baselines,
    drafts,
    'current_only',
    'asr',
    OBLIGATORY_PRAYER_KEYS
  );

  assert.equal(updated.prayerConfigs!.asr!.iqamaEnabled, false);
  assert.equal(updated.prayerConfigs!.asr!.iqamaMinutes, 25);
  assert.equal(updated.prayerConfigs!.asr!.silentDuringPrayer, true);
  assert.equal(updated.iqamaIntervals!.asr, 25);

  // Other prayers remain at baseline defaults
  const untouchedIsha = getPrayerConfig(updated, 'isha');
  assert.equal(untouchedIsha.iqamaEnabled, true);
  assert.equal(untouchedIsha.iqamaMinutes, 15);
  assert.equal(untouchedIsha.silentDuringPrayer, false);
}

// 5. Verify DUA_AFTER_AZAN_OPTIONS and UI + Native structural parity
{
  assert.ok(DUA_AFTER_AZAN_OPTIONS.some((d) => d.id === 'dua_after_azan'));
  assert.ok(DUA_AFTER_AZAN_OPTIONS.some((d) => d.id === 'salawat_1'));

  const root = path.resolve(process.cwd());
  const modalSrc = fs.readFileSync(
    path.join(root, 'src/components/modals/PrayerSettingsModal.tsx'),
    'utf8'
  );
  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  const modelKt = fs.readFileSync(
    path.join(root, 'android/app/src/main/java/com/muslim/azan/model/PrayerModel.kt'),
    'utf8'
  );
  const bootJava = fs.readFileSync(
    path.join(root, 'android/app/src/main/java/com/muslim/azan/BootReceiver.java'),
    'utf8'
  );

  for (const label of [
    'إعدادات الصلاة المتقدمة',
    'إعدادات الأذان',
    'إعدادات ما بعد الأذان',
    'إعدادات الإقامة',
    'حفظ التغييرات',
    'هل تريد تطبيق الإعدادات المعدلة على جميع مواقيت الصلاة؟',
  ]) {
    assert.ok(modalSrc.includes(label), `PrayerSettingsModal missing label: ${label}`);
  }
  assert.ok(appSrc.includes('commitPrayerDraftChanges'));
  assert.ok(modelKt.includes('iqamaMinutes') && modelKt.includes('duaAfterVoice'));
  assert.ok(bootJava.includes('iqamaEnabledArr') && bootJava.includes('iqamaMinutesArr'));
}

console.log('✓ All Advanced Prayer Settings tests passed.');
