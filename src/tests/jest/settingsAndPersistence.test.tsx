import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { CityLocation, UserProfile } from '../../types';
import {
  DEFAULT_REMINDERS_SETTINGS,
  ComprehensiveRemindersSettings,
} from '../../types/reminders';
import {
  getPrayerConfig,
  saveStoredPrayerConfigs,
  loadStoredPrayerConfigs,
} from '../../utils/prayerSettings';
import { CITIES_LIST } from '../../utils/prayerTimes';
import { SettingsModal } from '../../components/modals/SettingsModal';
import { DEFAULT_QIYAM_REMINDER_TEXT } from '../../utils/qiyamReminders';

function createSampleUser(city: CityLocation): UserProfile {
  return {
    name: 'أحمد الاختباري',
    city,
    calculationMethod: 'egypt',
    calculationMethodManuallySelected: true,
    asrJuristicMethod: 'standard',
    highLatitudeRule: 'angle_based',
    dstMode: 'auto',
    language: 'ar',
    lastReadSurah: 1,
    lastReadAyah: 1,
    totalTasbihCount: 0,
    bookmarks: [],
    favoriteDuas: [],
    soundEnabled: true,
    autoPlayAzan: true,
    azanVoice: 'abdulbasit',
    fajrAzanVoice: 'abdulbasit_fajr',
    prayerAzanVoices: {
      fajr: 'alafasy',
      dhuhr: 'hussary',
    },
    iqamaVoice: 'iqama_1',
    iqamaEnabled: true,
    iqamaSoundEnabled: true,
    prePrayerReminderEnabled: true,
    iqamaIntervals: { fajr: 20, dhuhr: 15, asr: 15, maghrib: 7, isha: 15 },
    manualPrayerAdjustments: { fajr: 1, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
    appSounds: {
      fajrAzan: { enabled: true, trackId: 'alafasy', volumePercent: 95 },
      regularAzan: { enabled: true, trackId: 'hussary', volumePercent: 88 },
      prePrayer: { enabled: true, trackId: 'pre_prayer_15m', volumePercent: 80 },
      azkar: { enabled: true, trackId: 'azkar_sabah_1', secondaryTrackId: 'azkar_massa_1', volumePercent: 92 },
      tasbihDua: { enabled: true, trackId: 'salawat_2', volumePercent: 75 },
      quran: { enabled: true, trackId: 'alafasy', volumePercent: 100 },
      otherAlerts: { enabled: true, trackId: 'iqama_2', secondaryTrackId: 'salawat_3', volumePercent: 82 },
    },
    onboardingCompleted: true,
  };
}

describe('Adhan, Qiyam Al-Layl, Audio Persistence & React-Native Synchronization', () => {
  const cairo: CityLocation = CITIES_LIST.find((c) => c.id === 'cairo')!;

  beforeEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
  });

  test('saves and restores Adhan per-prayer voices (including مشاري الفجر) and audio preferences across app restart', () => {
    const profile = createSampleUser(cairo);
    localStorage.setItem('azan_user_profile', JSON.stringify(profile));
    saveStoredPrayerConfigs({
      fajr: {
        prayerKey: 'fajr',
        arabicName: 'الفجر',
        offsetMinutes: 2,
        soundEnabled: true,
        volumePercent: 95,
        preAlertEnabled: true,
        preAlertMinutes: 15,
        preAlertVoice: 'pre_prayer_15m',
        silentDuringPrayer: true,
        azanVoice: 'alafasy',
        alertMode: 'full_azan',
        iqamaEnabled: true,
        iqamaMinutes: 20,
        iqamaVoice: 'iqama_1',
        duaAfterPrayerEnabled: true,
        duaAfterVoice: 'dua_after_azan',
        didYouPrayEnabled: true,
      },
    });

    // Simulate cold app restart reading straight back from persistent storage
    const restoredUser = JSON.parse(localStorage.getItem('azan_user_profile')!) as UserProfile;
    const restoredPrayerConfigs = loadStoredPrayerConfigs();

    expect(restoredUser.azanVoice).toBe('abdulbasit');
    expect(restoredUser.fajrAzanVoice).toBe('abdulbasit_fajr');
    expect(restoredUser.appSounds?.regularAzan?.volumePercent).toBe(88);
    expect(restoredPrayerConfigs.fajr?.azanVoice).toBe('alafasy');
    expect(restoredPrayerConfigs.fajr?.silentDuringPrayer).toBe(true);

    const fajrCfg = getPrayerConfig(restoredUser, 'fajr');
    const dhuhrCfg = getPrayerConfig(restoredUser, 'dhuhr');
    expect(fajrCfg.azanVoice).toBe('alafasy');
    expect(fajrCfg.iqamaMinutes).toBe(20);
    expect(dhuhrCfg.azanVoice).toBe('hussary');
  });

  test('saves, restores across module reload, and syncs Qiyam Al-Layl (First, Middle, Last Third) & Adhan to Android Native bridge', () => {
    const scheduledAlarms: Array<Array<Record<string, unknown>>> = [];
    const syncedConfigs: Array<Record<string, unknown>> = [];

    (window as unknown as { AndroidBridge?: unknown }).AndroidBridge = {
      isNativeAndroid: () => true,
      scheduleAlarm: (json: string) => {
        scheduledAlarms.push(JSON.parse(json));
      },
      syncNativePrayerConfig: (json: string) => {
        syncedConfigs.push(JSON.parse(json));
      },
    };

    const profile = createSampleUser(cairo);
    localStorage.setItem('azan_user_profile', JSON.stringify(profile));

    // Session 1: configure Qiyam Al-Layl all 3 periods + Salawat 24h
    jest.isolateModules(() => {
      const { reminderScheduler } = require('../../utils/reminderScheduler');
      reminderScheduler.setUserProfile(profile);
      reminderScheduler.setCity(cairo);
      reminderScheduler.updateSettings((prev: ComprehensiveRemindersSettings) => ({
        ...prev,
        qiyam: {
          ...prev.qiyam,
          firstThirdEnabled: true,
          midnightEnabled: true,
          lastThirdEnabled: true,
          firstThirdAudio: 'qiyam_first_third',
          midnightAudio: 'qiyam_first_third',
          lastThirdAudio: 'qiyam_last_third',
          firstThirdLeadMinutes: 10,
          midnightLeadMinutes: 5,
          lastThirdLeadMinutes: 15,
          firstThirdVolumePercent: 80,
          midnightVolumePercent: 85,
          lastThirdVolumePercent: 95,
          autoPlaySound: true,
        },
      }));
    });

    expect(syncedConfigs.length).toBeGreaterThan(0);
    const latestSync = syncedConfigs[syncedConfigs.length - 1];
    expect(latestSync.city_name).toBe(cairo.name);
    expect(latestSync.azan_voice).toBe('abdulbasit');
    expect(latestSync.fajr_voice).toBe('abdulbasit_fajr');
    expect(latestSync.qiyam_first_third_enabled).toBe(true);
    expect(latestSync.qiyam_midnight_enabled).toBe(true);
    expect(latestSync.qiyam_last_third_enabled).toBe(true);
    expect(latestSync.qiyam_last_third_lead_minutes).toBe(15);
    expect(latestSync.salawat_auto_after_fajr_iqama).toBe(false);
    expect(latestSync.salawat_time).toBe('00:00');
    expect(latestSync.salawat_end_time).toBe('23:59');

    // Session 2 (App Restart): fresh module instance reads persisted settings cleanly
    jest.isolateModules(() => {
      const { reminderScheduler } = require('../../utils/reminderScheduler');
      const restored = reminderScheduler.getSettings();
      expect(restored.qiyam.firstThirdEnabled).toBe(true);
      expect(restored.qiyam.midnightEnabled).toBe(true);
      expect(restored.qiyam.lastThirdEnabled).toBe(true);
      expect(restored.qiyam.firstThirdLeadMinutes).toBe(10);
      expect(restored.qiyam.midnightLeadMinutes).toBe(5);
      expect(restored.qiyam.lastThirdLeadMinutes).toBe(15);
      expect(restored.salawat.startTime).toBe('00:00');
      expect(restored.salawat.endTime).toBe('23:59');
      expect(restored.salawat.autoAfterFajrIqama).toBe(false);
    });

    // Verify scheduled alarms contain Qiyam & Adhan & Salawat without duplicate trigger keys
    const latestAlarms = scheduledAlarms[scheduledAlarms.length - 1] || [];
    const seenKeys = new Set<string>();
    const duplicates: string[] = [];
    latestAlarms.forEach((slot) => {
      const key = `${slot.section}_${slot.prayerKey || ''}_${slot.triggerEpochMs}`;
      if (seenKeys.has(key)) duplicates.push(key);
      seenKeys.add(key);
    });
    expect(duplicates).toEqual([]);
    expect(latestAlarms.some((a) => a.section === 'prayer_azan')).toBe(true);
    expect(latestAlarms.some((a) => a.section === 'qiyamFirstThird')).toBe(true);
    expect(latestAlarms.some((a) => a.section === 'qiyamMidnight')).toBe(true);
    expect(latestAlarms.some((a) => a.section === 'qiyamLastThird')).toBe(true);

    delete (window as unknown as { AndroidBridge?: unknown }).AndroidBridge;
  });

  test('renders SettingsModal with zero visual image customization UI and preserves Qiyam/Adhan state', () => {
    const profile = createSampleUser(cairo);
    localStorage.setItem('azan_user_profile', JSON.stringify(profile));
    localStorage.setItem('moazen_extended_setup_settings_v1', JSON.stringify({
      qiyamNightAlertEnabled: true,
      qiyamNightTime: '02:30',
      qiyamReminderText: DEFAULT_QIYAM_REMINDER_TEXT,
    }));

    const onUpdateUser = jest.fn();
    render(
      <SettingsModal
        isOpen={true}
        onClose={jest.fn()}
        user={profile}
        onUpdateCity={jest.fn()}
        onUpdateCalculationMethod={jest.fn()}
        onUpdateAzanVoice={jest.fn()}
        onUpdateUser={onUpdateUser}
      />
    );

    // Strictly verify ZERO notification image picker / upload / deletion UI controls exist
    expect(screen.queryByText(/اختر صورة الإشعار/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/تخصيص صور الإشعارات/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/رفع صورة/i)).not.toBeInTheDocument();

    // Open Adhan & Audio settings category and confirm retained 6 voices + مشاري الفجر
    const azanCard = screen.getByText(/إعدادات الأذان والإقامة/i);
    fireEvent.click(azanCard);
    const fajrVoiceGroup = screen.getByText(/صوت أذان الفجر/i);
    fireEvent.click(fajrVoiceGroup);
    expect(screen.getAllByText(/مشاري الفجر/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/عبد\s*الباسط\s*عبد\s*الصمد/i).length).toBeGreaterThanOrEqual(1);
  });

  test('prevents duplicate notification firing and clears stale pending timers cleanly on reschedule', () => {
    jest.isolateModules(() => {
      const { reminderScheduler } = require('../../utils/reminderScheduler');
      reminderScheduler.setUserProfile(createSampleUser(cairo));
      reminderScheduler.setCity(cairo);

      const firstRes = reminderScheduler.cancelAndRescheduleAll('test_pass_1');
      const secondRes = reminderScheduler.cancelAndRescheduleAll('test_pass_2');
      expect(firstRes.scheduledSlots).toBeGreaterThan(0);
      expect(secondRes.scheduledSlots).toBeGreaterThan(0);
      // After second reschedule, active timer count equals only the replacement schedule (not 2x)
      const activeCount = reminderScheduler.getActiveTimerCount();
      expect(activeCount).toBeLessThanOrEqual(secondRes.scheduledSlots);
    });
  });

  test('defaults Automatic Iqama to iqama_auto_default while preserving manual custom voices across restarts', () => {
    const freshUser = createSampleUser(cairo);
    delete (freshUser as Partial<UserProfile>).iqamaVoice;
    delete (freshUser as Partial<UserProfile>).iqamaVoiceManuallySelected;
    const fajrFresh = getPrayerConfig(freshUser, 'fajr');
    expect(fajrFresh.iqamaVoice).toBe('iqama_auto_default');

    const manualUser: UserProfile = {
      ...createSampleUser(cairo),
      iqamaVoice: 'iqama_2',
      iqamaVoiceManuallySelected: true,
    };
    const dhuhrManual = getPrayerConfig(manualUser, 'dhuhr');
    expect(dhuhrManual.iqamaVoice).toBe('iqama_2');
  });

  test('schedules Friday Surah Al-Kahf ONLY on Fridays with default 10:00 and syncs Sunrise/Sunset Tasbih verse to Android', () => {
    const syncedConfigs: Array<Record<string, unknown>> = [];
    (window as unknown as { AndroidBridge?: unknown }).AndroidBridge = {
      isNativeAndroid: () => true,
      scheduleAlarm: jest.fn(),
      syncNativePrayerConfig: (json: string) => {
        syncedConfigs.push(JSON.parse(json));
      },
    };

    jest.isolateModules(() => {
      const { reminderScheduler } = require('../../utils/reminderScheduler');
      reminderScheduler.setUserProfile(createSampleUser(cairo));
      reminderScheduler.setCity(cairo);
      reminderScheduler.updateSettings((prev: ComprehensiveRemindersSettings) => ({
        ...prev,
        sunriseAlert: {
          enabled: true,
          audioFile: 'sunrise_sunset_tasbih',
          volumePercent: 85,
          notificationOnly: false,
          offsetMinutes: 0,
        },
        sunsetAlert: {
          enabled: true,
          audioFile: 'sunrise_sunset_tasbih',
          volumePercent: 88,
          notificationOnly: false,
          offsetMinutes: -10,
        },
        fridayKahf: {
          enabled: true,
          time: '10:00',
          audioFile: 'kahf_1_3_friday',
          volumePercent: 90,
          notificationOnly: false,
        },
      }));

      // Thursday 2026-05-14 -> 48h window includes Friday 2026-05-15 at 10:00 ONLY once
      const slots = reminderScheduler.calculateUpcomingSlots(new Date(2026, 4, 14, 15, 0, 0));
      const kahfSlots = slots.filter(
        (s: { section: string; triggerTime: Date }) => s.section === 'friday_kahf'
      );
      expect(kahfSlots.length).toBe(1);
      expect(kahfSlots[0].triggerTime.getDay()).toBe(5);
      expect(kahfSlots[0].triggerTime.getHours()).toBe(10);
      expect(kahfSlots[0].audioTrackId).toBe('kahf_1_3_friday');

      const sunsetSlot = slots.find((s: { section: string }) => s.section === 'sunset_alert');
      const sunriseSlot = slots.find((s: { section: string }) => s.section === 'sunrise_alert');
      expect(sunriseSlot?.audioTrackId).toBe('sunrise_sunset_tasbih');
      expect(sunsetSlot?.audioTrackId).toBe('sunrise_sunset_tasbih');
      expect(sunsetSlot?.body).toContain('وَسَبِّحْ بِحَمْدِ رَبِّكَ');
    });

    const latestSync = syncedConfigs[syncedConfigs.length - 1];
    expect(latestSync.sunrise_alert_audio).toBe('sunrise_sunset_tasbih');
    expect(latestSync.sunset_alert_audio).toBe('sunrise_sunset_tasbih');
    expect(latestSync.sunset_alert_offset_minutes).toBe(-10);
    expect(latestSync.friday_kahf_enabled).toBe(true);
    expect(latestSync.friday_kahf_time).toBe('10:00');
    expect(latestSync.friday_kahf_audio).toBe('kahf_1_3_friday');

    delete (window as unknown as { AndroidBridge?: unknown }).AndroidBridge;
  });

  test('SettingsModal holds Friday Kahf and Sunset changes in draft until Save and discards cleanly on Discard', () => {
    const profile = createSampleUser(cairo);
    localStorage.setItem('azan_user_profile', JSON.stringify(profile));
    const initialReminders = {
      ...DEFAULT_REMINDERS_SETTINGS,
      fridayKahf: {
        enabled: true,
        time: '10:00',
        audioFile: 'kahf_1_3_friday',
        volumePercent: 90,
        notificationOnly: false,
      },
    };
    localStorage.setItem('moazen_reminders_settings', JSON.stringify(initialReminders));

    const onClose = jest.fn();
    render(
      <SettingsModal
        isOpen={true}
        onClose={onClose}
        user={profile}
        onUpdateCity={jest.fn()}
        onUpdateCalculationMethod={jest.fn()}
        onUpdateAzanVoice={jest.fn()}
        onUpdateUser={jest.fn()}
      />
    );

    // Navigate to Azkar & Reminders group and expand Friday Kahf section
    fireEvent.click(screen.getByText(/التحكم في الأذكار|Azkar & Reminders/i));
    fireEvent.click(screen.getByText(/سورة الكهف – الآيات ١ إلى ٣ \(تنبيه أسبوعي كل جمعة\)/i));

    // Shift Friday Kahf reminder time via TimeSliderPicker (+ 15 min => 10:15)
    fireEvent.click(screen.getByText('+ 15 د'));
    expect(screen.getByText('10:15')).toBeTruthy();

    // Before clicking Save, localStorage must still hold '10:00'
    const beforeSave = JSON.parse(localStorage.getItem('moazen_reminders_settings')!);
    expect(beforeSave.fridayKahf.time).toBe('10:00');

    // Attempt to close triggers Unsaved Changes dialog; choose Discard
    fireEvent.click(screen.getByTitle(/إغلاق|Close/i));
    fireEvent.click(screen.getByText('Discard'));

    const afterDiscard = JSON.parse(localStorage.getItem('moazen_reminders_settings')!);
    expect(afterDiscard.fridayKahf.time).toBe('10:00');
    expect(onClose).toHaveBeenCalled();
  });
});
