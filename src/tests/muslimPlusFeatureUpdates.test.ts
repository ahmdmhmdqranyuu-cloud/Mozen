import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CALCULATION_METHODS,
  calculatePrayerTimes,
  validatePrayerChronology,
} from '../utils/prayerTimes';
import { AppSoundPreferences } from '../types';
import {
  WORSHIP_ITEMS,
  loadWorshipTrackerState,
  saveWorshipTrackerState,
  toggleWorshipItemComplete,
  adjustWorshipItemCount,
  updateWorshipTarget,
  computeDailySummary,
  getWeeklyWorshipHistory,
  computeWeeklyAveragePercent,
  isWorshipItemCompleted,
} from '../utils/worshipTrackerStorage';
import {
  HAJJ_RITUALS_CHECKLIST,
  UMRAH_RITUALS_CHECKLIST,
  loadHajjChecklistState,
  saveHajjChecklistState,
  toggleHajjRitualCompleted,
  toggleUmrahRitualCompleted,
  setHajjRitualReminder,
  resetHajjChecklistProgress,
  computeHajjChecklistProgress,
  computeUmrahChecklistProgress,
} from '../utils/hajjChecklistStorage';
import {
  buildAyahAudioCandidateUrls,
  flattenQuranForFollowAlong,
  getFirstAyahOnPage,
  getNextFollowAlongAyah,
  getPrevFollowAlongAyah,
} from '../utils/quranFollowAlong';
import {
  checkAndNotifyMissingFeaturePermissions,
  getExtendedSetupSettings,
  saveExtendedSetupSettings,
  savePermissionFieldState,
} from '../utils/androidPermissionsManager';
import {
  ALL_PRAYER_KEYS,
  computeDidYouPrayTriggerMs,
  formatDidYouPrayMessage,
  didYouPrayDedupKey,
} from '../utils/prayerSettings';
import {
  goldFrameGlowVariants,
  goldWidgetBreatheVariants,
  resolveGoldBreatheAnimate,
} from '../utils/motionVariants';
import {
  QIYAM_REMINDER_PRESETS,
  getQiyamPresetById,
  normalizeQiyamTime,
} from '../utils/qiyamReminders';
import {
  computeTasbihDailyProgress,
  didCrossTasbihDailyGoal,
  loadTasbihGoalState,
  markTasbihDailyGoalCelebrated,
  saveTasbihDailyGoal,
} from '../utils/tasbihGoalStorage';

// Lightweight localStorage & window shims for headless Node test execution
function setupBrowserShims(notificationPerm: NotificationPermission) {
  const store = new Map<string, string>();
  const postedNotifications: Array<{ title: string; body: string; tag?: string }> = [];

  (globalThis as unknown as { localStorage: Storage }).localStorage = {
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

  class MockNotification {
    static permission: NotificationPermission = notificationPerm;
    title: string;
    options?: NotificationOptions;
    onclick: (() => void) | null = null;
    constructor(title: string, options?: NotificationOptions) {
      this.title = title;
      this.options = options;
      postedNotifications.push({
        title,
        body: options?.body || '',
        tag: options?.tag,
      });
    }
    close() {}
  }

  (globalThis as unknown as { window: Record<string, unknown> }).window = {
    location: { origin: 'https://muslimplus.local', href: 'https://muslimplus.local/' },
    dispatchEvent: () => true,
    focus: () => {},
    Notification: MockNotification,
  };
  (globalThis as unknown as { Notification: typeof MockNotification }).Notification = MockNotification;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    writable: true,
    value: { userAgent: 'node-test' },
  });
  (globalThis as unknown as { CustomEvent: typeof CustomEvent }).CustomEvent = class<T> {
    type: string;
    detail?: T;
    constructor(type: string, init?: CustomEventInit<T>) {
      this.type = type;
      this.detail = init?.detail;
    }
  } as unknown as typeof CustomEvent;

  return { store, postedNotifications };
}

async function runTests() {
  let passed = 0;
  const check = async (name: string, fn: () => void | Promise<void>) => {
    await fn();
    passed++;
    console.log(`PASS: ${name}`);
  };

  await check('Worship Tracker defines all 8 required acts of worship', () => {
    const keys = WORSHIP_ITEMS.map((i) => i.key);
    assert.deepEqual(keys, [
      'five_prayers',
      'azkar_sabah_massa',
      'quran_reading',
      'after_prayer_azkar',
      'duha_prayer',
      'qiyam_witr',
      'charity',
      'salawat_prophet',
    ]);
    assert.equal(WORSHIP_ITEMS.length, 8);
  });

  await check('Worship Tracker computes percentage, toggles, steppers, and edits targets with persistence', () => {
    setupBrowserShims('granted');
    let state = loadWorshipTrackerState();
    const today = '2026-04-10';

    assert.equal(computeDailySummary(state, today).percent, 0);

    // Increment 5 daily prayers step-by-step to completion (5/5)
    for (let i = 0; i < 5; i++) {
      state = adjustWorshipItemCount(state, 'five_prayers', 1, today);
    }
    assert.equal(isWorshipItemCompleted(state, 'five_prayers', today), true);

    // Toggle Qiyam & Duha
    state = toggleWorshipItemComplete(state, 'duha_prayer', today);
    state = toggleWorshipItemComplete(state, 'qiyam_witr', today);
    saveWorshipTrackerState(state);

    // Reload from persistent storage
    const reloaded = loadWorshipTrackerState();
    const summary = computeDailySummary(reloaded, today);
    assert.equal(summary.completedCount, 3);
    assert.equal(summary.totalItems, 8);
    assert.equal(summary.percent, Math.round((3 / 8) * 100));

    // Edit Quran reading daily target to 2 pages -> old progress 0/2; +2 completes it
    let edited = updateWorshipTarget(reloaded, 'quran_reading', 2);
    edited = adjustWorshipItemCount(edited, 'quran_reading', 2, today);
    assert.equal(isWorshipItemCompleted(edited, 'quran_reading', today), true);
  });

  await check('Worship Tracker builds accurate 7-day weekly history and average', () => {
    setupBrowserShims('granted');
    let state = loadWorshipTrackerState();
    state = toggleWorshipItemComplete(state, 'charity', '2026-04-10');
    state = toggleWorshipItemComplete(state, 'duha_prayer', '2026-04-09');
    saveWorshipTrackerState(state);

    const refDate = new Date(2026, 3, 10, 12, 0, 0);
    const history = getWeeklyWorshipHistory(state, refDate);
    assert.equal(history.length, 7);
    const avg = computeWeeklyAveragePercent(state, refDate);
    assert.ok(avg > 0 && avg <= 100);
  });

  await check('Hajj Checklist contains all 12 rituals with accurate counters and persistence', () => {
    setupBrowserShims('granted');
    assert.equal(HAJJ_RITUALS_CHECKLIST.length, 12);
    let state = loadHajjChecklistState();
    assert.equal(computeHajjChecklistProgress(state).total, 12);
    assert.equal(computeHajjChecklistProgress(state).completed, 0);
    assert.equal(computeHajjChecklistProgress(state).remaining, 12);

    state = toggleHajjRitualCompleted(state, 'ihram');
    state = toggleHajjRitualCompleted(state, 'niyyah_talbiyah');
    state = toggleHajjRitualCompleted(state, 'arafat');
    saveHajjChecklistState(state);

    const reloaded = loadHajjChecklistState();
    const prog = computeHajjChecklistProgress(reloaded);
    assert.equal(prog.completed, 3);
    assert.equal(prog.remaining, 9);
    assert.equal(prog.total, 12);
    assert.equal(prog.percent, 25);

    // Custom reminder scheduling metadata + full reset
    const withReminder = setHajjRitualReminder(reloaded, 'stoning_jamarat', {
      scheduledAtMs: Date.now() + 3600_000,
      isoLocalInput: '2026-06-05T07:00',
      enabled: true,
    });
    saveHajjChecklistState(withReminder);
    assert.ok(loadHajjChecklistState().reminders.stoning_jamarat?.enabled);

    const wiped = saveHajjChecklistState(resetHajjChecklistProgress(loadHajjChecklistState()));
    assert.equal(computeHajjChecklistProgress(wiped).completed, 0);
    assert.equal(Object.keys(loadHajjChecklistState().reminders).length, 0);
  });

  const logPermissionMonitorState = (
    contextLabel: string,
    store: Map<string, string>,
    notifications: Array<{ title: string; body: string; tag?: string }>
  ) => {
    const rawPerms = store.get('moazen_permissions_state_v2') || '{}';
    const rawCooldown = store.get('moazen_perm_shade_reminder_timestamps_v1') || '{}';
    let parsedPerms: unknown = rawPerms;
    let parsedCooldown: unknown = rawCooldown;
    try {
      parsedPerms = JSON.parse(rawPerms);
    } catch {
      // keep raw string fallback
    }
    try {
      parsedCooldown = JSON.parse(rawCooldown);
    } catch {
      // keep raw string fallback
    }
    const nav = (globalThis as unknown as { navigator?: { serviceWorker?: unknown } }).navigator;
    const notificationApi = (globalThis as unknown as { Notification?: { permission?: string } }).Notification;
    console.log(
      `[PermissionMonitor][${contextLabel}]`,
      JSON.stringify({
        notificationPermission: notificationApi?.permission ?? 'unknown',
        hasServiceWorkerMock: Boolean(nav?.serviceWorker),
        permissionsState: parsedPerms,
        cooldownMap: parsedCooldown,
        postedNotificationsCount: notifications.length,
        postedNotifications: notifications,
      })
    );
  };

  await check('Permission Monitor NEVER posts notification or attempts bypass when POST_NOTIFICATIONS is denied', async () => {
    const { store, postedNotifications } = setupBrowserShims('denied');
    savePermissionFieldState('notifications', false);
    savePermissionFieldState('location', false);
    savePermissionFieldState('exact_alarm', false);
    savePermissionFieldState('battery', false);
    logPermissionMonitorState('denied:after-setup', store, postedNotifications);

    await checkAndNotifyMissingFeaturePermissions({
      autoPlayAzanEnabled: true,
      smartAzanScreenEnabled: true,
      persistentNotificationEnabled: true,
      locationRequired: true,
      language: 'en',
    });

    logPermissionMonitorState('denied:before-assert', store, postedNotifications);
    assert.equal(postedNotifications.length, 0);
  });

  await check('Permission Monitor posts non-spam reminder once when Notifications granted and deduplicates within 12h cooldown', async () => {
    const { store, postedNotifications } = setupBrowserShims('granted');
    localStorage.removeItem('moazen_perm_shade_reminder_timestamps_v1');
    savePermissionFieldState('notifications', true);
    savePermissionFieldState('location', false);
    savePermissionFieldState('exact_alarm', true);
    savePermissionFieldState('battery', true);
    logPermissionMonitorState('granted-initial:after-setup', store, postedNotifications);

    await checkAndNotifyMissingFeaturePermissions({
      autoPlayAzanEnabled: true,
      smartAzanScreenEnabled: true,
      persistentNotificationEnabled: true,
      locationRequired: true,
      language: 'en',
    });
    logPermissionMonitorState('granted-initial:before-assert-first', store, postedNotifications);
    assert.equal(postedNotifications.length, 1);
    assert.match(postedNotifications[0].title, /Location/i);
    const savedCooldown = JSON.parse(store.get('moazen_perm_shade_reminder_timestamps_v1') || '{}');
    assert.ok(typeof savedCooldown.location === 'number' && savedCooldown.location > 0);

    // Second check immediately inside cooldown must NOT re-spam
    await checkAndNotifyMissingFeaturePermissions({
      autoPlayAzanEnabled: true,
      smartAzanScreenEnabled: true,
      persistentNotificationEnabled: true,
      locationRequired: true,
      language: 'en',
    });
    logPermissionMonitorState('granted-cooldown:before-assert-dedup', store, postedNotifications);
    assert.equal(postedNotifications.length, 1);

    // Verify fallback to standard Notification constructor if ServiceWorker registration is inactive/failing
    const swShim = setupBrowserShims('granted');
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      writable: true,
      value: {
        userAgent: 'node-test',
        serviceWorker: {
          getRegistration: async () => undefined,
          ready: Promise.reject(new Error('SW inactive')),
        },
      },
    });
    savePermissionFieldState('notifications', true);
    savePermissionFieldState('location', false);
    savePermissionFieldState('exact_alarm', true);
    savePermissionFieldState('battery', true);
    logPermissionMonitorState('granted-sw-fallback:after-setup', swShim.store, swShim.postedNotifications);

    await checkAndNotifyMissingFeaturePermissions({
      autoPlayAzanEnabled: true,
      smartAzanScreenEnabled: true,
      persistentNotificationEnabled: true,
      locationRequired: true,
      language: 'en',
    });
    logPermissionMonitorState('granted-sw-fallback:before-assert', swShim.store, swShim.postedNotifications);
    assert.equal(swShim.postedNotifications.length, 1);
    assert.match(swShim.postedNotifications[0].title, /Location/i);
  });

  await check('Did-You-Pray check-in computes +5m after Iqama when active, or +5m after prayer time otherwise', () => {
    const baseMs = new Date(2026, 3, 10, 12, 0, 0, 0).getTime();
    // Active Iqama (e.g. Dhuhr + 15m Iqama + 5m check-in = +20m)
    assert.equal(computeDidYouPrayTriggerMs(baseMs, 15, true), baseMs + 20 * 60_000);
    // Maghrib with 7m Iqama + 5m = +12m
    assert.equal(computeDidYouPrayTriggerMs(baseMs, 7, true), baseMs + 12 * 60_000);
    // Disabled Iqama or Sunrise/Duha (hasIqama=false -> +5m only)
    assert.equal(computeDidYouPrayTriggerMs(baseMs, 15, false), baseMs + 5 * 60_000);
  });

  await check('Did-You-Pray produces localized AR/EN messages and unique daily dedup keys for all 7 prayer slots', () => {
    assert.equal(ALL_PRAYER_KEYS.length, 7);
    const refDate = new Date(2026, 3, 10, 13, 0, 0);
    for (const key of ALL_PRAYER_KEYS) {
      const arMsg = formatDidYouPrayMessage(key, 'ar');
      const enMsg = formatDidYouPrayMessage(key, 'en');
      assert.equal(arMsg.title, 'هل صليت؟');
      assert.ok(arMsg.body.startsWith('هل صليت '));
      assert.equal(enMsg.title, 'Have you prayed?');
      assert.ok(enMsg.body.startsWith('Have you prayed '));
      assert.equal(didYouPrayDedupKey(refDate, key), `2026-04-10_${key}`);
    }
  });

  await check('All 10 Islamic calculation methods (including uoif, dubai, qatar) produce valid chronological prayer times', () => {
    assert.equal(CALCULATION_METHODS.length, 10);
    const ids = CALCULATION_METHODS.map((m) => m.id);
    assert.ok(ids.includes('uoif'));
    assert.ok(ids.includes('dubai'));
    assert.ok(ids.includes('qatar'));

    const paris = {
      id: 'paris',
      name: 'باريس',
      country: 'فرنسا',
      latitude: 48.8566,
      longitude: 2.3522,
      timezone: 'Europe/Paris',
    };
    const testDate = new Date(2026, 4, 15, 12, 0, 0);
    for (const method of CALCULATION_METHODS) {
      const prayers = calculatePrayerTimes(paris, testDate, method.id, 'standard', {}, 'auto', 'angle_based');
      assert.equal(prayers.length, 7);
      assert.ok(validatePrayerChronology(prayers), `Invalid chronology for method ${method.id}`);
    }
  });

  await check('7-Section AppSoundPreferences schema & Android/Web enforcement + manual calculation method lock are wired', () => {
    const sampleSounds: AppSoundPreferences = {
      fajrAzan: { enabled: true, trackId: 'abdulbasit_fajr', volumePercent: 100 },
      regularAzan: { enabled: true, trackId: 'makkah', volumePercent: 95 },
      prePrayer: { enabled: true, trackId: 'pre_prayer_15m', volumePercent: 85 },
      azkar: { enabled: true, trackId: 'azkar_sabah_1', secondaryTrackId: 'azkar_massa_1', volumePercent: 90 },
      tasbihDua: { enabled: true, trackId: 'salawat_1', volumePercent: 80 },
      quran: { enabled: true, trackId: 'alafasy', volumePercent: 100 },
      otherAlerts: { enabled: true, trackId: 'iqama_1', secondaryTrackId: 'salawat_1', volumePercent: 85 },
    };
    assert.equal(Object.keys(sampleSounds).length, 7);

    const rootDir = process.cwd();
    const settingsModal = fs.readFileSync(path.join(rootDir, 'src/components/modals/SettingsModal.tsx'), 'utf8');
    assert.match(settingsModal, /calculationMethodManuallySelected/, 'SettingsModal must preserve manual method lock');
    assert.match(settingsModal, /azan_7_sections/, 'SettingsModal must expose 7-section sound controls');

    const nativePrefs = fs.readFileSync(
      path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/data/NativePreferences.kt'),
      'utf8'
    );
    assert.match(nativePrefs, /var tasbihDuaVolumePercent/, 'NativePreferences.kt must persist tasbihDuaVolumePercent');
    assert.match(nativePrefs, /var quranAudioEnabled/, 'NativePreferences.kt must persist quranAudioEnabled');
    assert.match(nativePrefs, /"القاهرة"/, 'NativePreferences.kt must default cityName to القاهرة');
    assert.match(nativePrefs, /"egypt"/, 'NativePreferences.kt must default calculationMethod to egypt');
    assert.equal(nativePrefs.includes('floatingAzanWindowEnabled'), false, 'NativePreferences.kt must not expose floatingAzanWindowEnabled');
    assert.equal(nativePrefs.includes('lockScreenAzanEnabled'), false, 'NativePreferences.kt must not expose lockScreenAzanEnabled');
  });

  await check('Umrah & Hajj Checklists include guidelines and supplications for every step and persist completion', () => {
    setupBrowserShims('granted');
    assert.equal(UMRAH_RITUALS_CHECKLIST.length, 6);
    for (const item of [...HAJJ_RITUALS_CHECKLIST, ...UMRAH_RITUALS_CHECKLIST]) {
      assert.ok(item.guidelinesAr.length > 0, `Missing Arabic guidelines for ${item.id}`);
      assert.ok(item.guidelinesEn.length > 0, `Missing English guidelines for ${item.id}`);
      assert.ok(item.supplicationAr.trim().length > 0, `Missing Arabic supplication for ${item.id}`);
      assert.ok(item.supplicationEn.trim().length > 0, `Missing English supplication for ${item.id}`);
    }

    let state = loadHajjChecklistState();
    state = toggleUmrahRitualCompleted(state, 'umrah_ihram');
    state = toggleUmrahRitualCompleted(state, 'umrah_tawaf');
    saveHajjChecklistState(state);

    const reloaded = loadHajjChecklistState();
    const umrahProg = computeUmrahChecklistProgress(reloaded);
    assert.equal(umrahProg.completed, 2);
    assert.equal(umrahProg.total, 6);
    assert.equal(umrahProg.percent, 33);
  });

  await check('Quran Follow-Along builds multi-CDN Ayah URLs and steps cleanly across Mushaf pages', () => {
    const sampleSurahs = [
      {
        number: 1,
        name: 'الفاتحة',
        englishName: 'Al-Fatihah',
        englishNameTranslation: 'The Opening',
        revelationType: 'Meccan' as const,
        numberOfAyahs: 2,
        ayahs: [
          { number: 1, numberInSurah: 1, text: 'بِسْمِ ٱللَّهِ', page: 1, juz: 1 },
          { number: 2, numberInSurah: 2, text: 'ٱلْحَمْدُ لِلَّهِ', page: 1, juz: 1 },
        ],
      },
      {
        number: 2,
        name: 'البقرة',
        englishName: 'Al-Baqarah',
        englishNameTranslation: 'The Cow',
        revelationType: 'Medinan' as const,
        numberOfAyahs: 1,
        ayahs: [{ number: 8, numberInSurah: 1, text: 'الم', page: 2, juz: 1 }],
      },
    ];
    const flat = flattenQuranForFollowAlong(sampleSurahs);
    assert.equal(flat.length, 3);
    assert.equal(getFirstAyahOnPage(flat, 2)?.globalNumber, 8);
    assert.equal(getNextFollowAlongAyah(flat, 2)?.page, 2);
    assert.equal(getPrevFollowAlongAyah(flat, 8)?.globalNumber, 2);

    const urls = buildAyahAudioCandidateUrls(2, 255, 262, 'ar.alafasy');
    assert.ok(urls[0].includes('everyayah.com/data/Alafasy_128kbps/002255.mp3'));
    assert.ok(urls.some((u) => u.includes('cdn.islamic.network/quran/audio/128/ar.alafasy/262.mp3')));
  });

  await check('RafeeqBannerWidget removes outer gold border and white margins/corners', () => {
    const rootDir = process.cwd();
    const tsx = fs.readFileSync(path.join(rootDir, 'src/components/RafeeqBannerWidget.tsx'), 'utf8');
    assert.equal(tsx.includes('p-[3px]'), false, 'Outer gold p-[3px] frame must be removed');
    assert.equal(tsx.includes('bg-[#FBF4DF]'), false, 'Cream/white background margin must be removed');
    assert.match(tsx, /scale-\[1\.022\]/, 'Image must subtly crop outer white border');
  });

  await check('Dashboard gold-framed widget breathe variants respect reduced motion and use GPU properties', () => {
    assert.ok(goldWidgetBreatheVariants.initial && goldWidgetBreatheVariants.breathe);
    assert.ok(goldFrameGlowVariants.initial && goldFrameGlowVariants.breathe);
    assert.equal(resolveGoldBreatheAnimate(true), 'initial');
    assert.equal(resolveGoldBreatheAnimate(false), 'breathe');
    assert.equal(resolveGoldBreatheAnimate(undefined), 'breathe');
    const rootDir = process.cwd();
    for (const file of [
      'src/components/PrayerCard.tsx',
      'src/components/FeaturedQuranBanner.tsx',
      'src/components/DailyCards.tsx',
      'src/components/IslamicEventsBar.tsx',
      'src/components/WorshipTrackerWidget.tsx',
      'src/components/FeatureGrid.tsx',
    ]) {
      const code = fs.readFileSync(path.join(rootDir, file), 'utf8');
      assert.match(code, /goldWidgetBreatheVariants/, `${file} must wire goldWidgetBreatheVariants`);
    }
  });

  await check('Qiyam al-Layl custom time and Quranic/Hadith reminder presets persist and normalize cleanly', () => {
    setupBrowserShims('granted');
    assert.ok(QIYAM_REMINDER_PRESETS.length >= 6);
    assert.ok(QIYAM_REMINDER_PRESETS.some((p) => p.category === 'quran'));
    assert.ok(QIYAM_REMINDER_PRESETS.some((p) => p.category === 'hadith'));
    assert.equal(normalizeQiyamTime('3:5'), '03:05');
    assert.equal(normalizeQiyamTime('invalid'), '02:30');

    const chosen = getQiyamPresetById('hadith_last_third');
    assert.equal(chosen.category, 'hadith');
    const saved = saveExtendedSetupSettings({
      qiyamNightAlertEnabled: true,
      qiyamNightTime: '03:15',
      qiyamReminderPresetId: chosen.id,
      qiyamReminderText: chosen.textAr,
    });
    assert.equal(saved.qiyamNightTime, '03:15');
    const reloaded = getExtendedSetupSettings();
    assert.equal(reloaded.qiyamReminderPresetId, 'hadith_last_third');
    assert.ok(reloaded.qiyamReminderText.includes('ثُلُثُ اللَّيْلِ الآخِرُ'));
  });

  await check('Tasbih Daily Goal tracker persists goal, calculates percentage, and celebrates once per day', () => {
    setupBrowserShims('granted');
    saveTasbihDailyGoal(300);
    const loaded = loadTasbihGoalState();
    assert.equal(loaded.dailyGoal, 300);

    const half = computeTasbihDailyProgress(150, loaded.dailyGoal);
    assert.equal(half.percent, 50);
    assert.equal(half.remaining, 150);
    assert.equal(half.achieved, false);

    assert.equal(didCrossTasbihDailyGoal(299, 300, 300, null, '2026-11-28'), true);
    const celebrated = markTasbihDailyGoalCelebrated('2026-11-28');
    assert.equal(celebrated.goalCelebratedDateKey, '2026-11-28');
    assert.equal(
      didCrossTasbihDailyGoal(300, 301, 300, celebrated.goalCelebratedDateKey, '2026-11-28'),
      false
    );
    assert.equal(
      didCrossTasbihDailyGoal(299, 300, 300, celebrated.goalCelebratedDateKey, '2026-11-29'),
      true
    );
  });

  await check('Server entry mounts Vite middleware in dev and does not reference missing preview.html', () => {
    const serverTs = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
    assert.equal(serverTs.includes('preview.html'), false, 'server.ts must not reference non-existent preview.html');
    assert.match(serverTs, /vite\.middlewares/, 'server.ts must mount vite.middlewares in dev');
  });

  console.log(`\nAll ${passed} Feature Updates tests passed.`);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
