/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Volume2, VolumeX, BellRing, Sparkles, X, Moon } from 'lucide-react';
import { MotionConfig } from 'framer-motion';
import { PrayerCard } from './components/PrayerCard';
import { RafeeqBannerWidget } from './components/RafeeqBannerWidget';
import { FeatureGrid, FeatureKey } from './components/FeatureGrid';
import { FeaturedQuranBanner } from './components/FeaturedQuranBanner';
import { DailyCards } from './components/DailyCards';
import { IslamicEventsBar } from './components/IslamicEventsBar';
import { MotionModalPresence, MotionDialogPresence } from './components/common/MotionModalShell';
import { BottomNav, TabKey } from './components/BottomNav';
import { FloatingRecitationPlayer } from './components/FloatingRecitationPlayer';
import { FloatingDiskPlayer } from './components/FloatingDiskPlayer';

// Modals
import { QuranModal } from './components/modals/QuranModal';
import { AzkarModal } from './components/modals/AzkarModal';
import { PrayerModal } from './components/modals/PrayerModal';
import { QiblaModal } from './components/modals/QiblaModal';
import { HadithModal } from './components/modals/HadithModal';
import { SeerahModal } from './components/modals/SeerahModal';
import { HajjModal } from './components/modals/HajjModal';
import { MasajidModal } from './components/modals/MasajidModal';
import { DuaModal } from './components/modals/DuaModal';
import { MoreModal } from './components/modals/MoreModal';
import { SettingsModal } from './components/modals/SettingsModal';
import { ProfileModal } from './components/modals/ProfileModal';
import { NotificationsModal } from './components/modals/NotificationsModal';
import { RuqyahModal } from './components/modals/RuqyahModal';
import { QuizModal } from './components/modals/QuizModal';
import { RamadanModal } from './components/modals/RamadanModal';
import { TasbihModal } from './components/modals/TasbihModal';
import { NamesOfAllahModal } from './components/modals/NamesOfAllahModal';
import { RecitationsModal } from './components/modals/RecitationsModal';
import { AzanLibraryModal } from './components/modals/AzanLibraryModal';
import { WallpapersModal } from './components/modals/WallpapersModal';
import { ProphetsModal } from './components/modals/ProphetsModal';
import { FirstTimeSetupModal } from './components/modals/FirstTimeSetupModal';
import { PrayerSettingsModal } from './components/modals/PrayerSettingsModal';
import {
  StandaloneWidgetKey,
  WidgetAdvancedSettingsModal,
} from './components/modals/WidgetAdvancedSettingsModal';
import {
  DEFAULT_FAJR_AZAN_ID,
  DEFAULT_IQAMA_VOICE_ID,
  DEFAULT_REGULAR_AZAN_ID,
  normalizeAzanVoiceId,
} from './utils/audioRegistry';
import { hydrateAzanDownloadManager } from './utils/azanDownloadManager';
import {
  PermissionsModal,
  hasSeenFirstRunPermissions,
  markFirstRunPermissionsSeen,
  resetFirstRunPermissionsState,
} from './components/modals/PermissionsModal';
import {
  SmartAzanIqamaWidget,
  SmartAzanIqamaSession,
  isSmartAzanWidgetEnabled,
} from './components/modals/SmartAzanIqamaWidget';
import { reminderScheduler, isRamadanMonth } from './utils/reminderScheduler';

import { CityLocation, PrayerKey, UserProfile, RamadanFastingDayRecord } from './types';
import {
  CITIES_LIST,
  calculatePrayerTimes,
  DEFAULT_IQAMA_MINUTES,
  getSavedDstMode,
  resolveCalculationMethodId,
  resolveRecommendedMethodForCity,
} from './utils/prayerTimes';
import {
  getPersistentSavedLocation,
  savePersistentLocation,
  hasPromptedFirstGps,
  hasUserConfirmedLocation,
  detectSmartGpsLocation,
  resetAllFirstTimeOnboardingFlags,
} from './data/worldCitiesData';
import { soundService } from './utils/audioPlayer';
import {
  OBLIGATORY_PRAYER_KEYS,
  getPrayerConfig,
  commitPrayerDraftChanges,
  isObligatoryPrayer,
  computeDidYouPrayTriggerMs,
  formatDidYouPrayMessage,
  didYouPrayDedupKey,
} from './utils/prayerSettings';
import { getSavedLanguage, applyDocumentDirection, getTranslation, AppLanguage } from './utils/i18n';
import { userStatsTracker } from './utils/userStatsTracker';
import {
  getExtendedSetupSettings,
  checkAndNotifyMissingFeaturePermissions,
  syncPersistentPrayerShadeNotification,
  requestOrOpenSpecificPermission,
  ManagedPermissionKey,
} from './utils/androidPermissionsManager';
import { getQiyamPresetById } from './utils/qiyamReminders';
import { resolveInitialOnboardingCompleted } from './utils/onboardingState';

const DEFAULT_PROFILE: UserProfile = {
  name: 'أحمد محمد',
  city: CITIES_LIST[0], // Cairo
  calculationMethod: 'egypt',
  asrJuristicMethod: 'standard',
  language: getSavedLanguage(),
  dstMode: getSavedDstMode(),
  manualPrayerAdjustments: {
    fajr: 0,
    sunrise: 0,
    duha: 0,
    dhuhr: 0,
    asr: 0,
    maghrib: 0,
    isha: 0,
  },
  lastReadSurah: 1,
  lastReadAyah: 1,
  lastReadPage: 1,
  lastReadSurahName: 'سورة الفاتحة',
  lastReadAyahText: '{بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ}',
  totalTasbihCount: 0,
  bookmarks: [{ surah: 1, ayah: 1, surahName: 'سورة الفاتحة' }],
  pageBookmarks: [],
  favoriteDuas: ['dua-q-1'],
  azanVoice: DEFAULT_REGULAR_AZAN_ID,
  fajrAzanVoice: DEFAULT_FAJR_AZAN_ID,
  prayerAzanVoices: {},
  prayerAzanEnabled: {
    fajr: true,
    sunrise: false,
    duha: false,
    dhuhr: true,
    asr: true,
    maghrib: true,
    isha: true,
  },
  autoPlayAzan: true,
  soundEnabled: true,
  prePrayerReminderEnabled: true,
  prePrayerReminderMinutes: 10,
  prayerNotificationsEnabled: true,
  morningAzkarReminderEnabled: true,
  eveningAzkarReminderEnabled: true,
  quranReminderEnabled: true,
  ramadanSuhoorReminderEnabled: true,
  ramadanIftarReminderEnabled: true,
  iqamaEnabled: true,
  iqamaSoundEnabled: true,
  iqamaIntervals: DEFAULT_IQAMA_MINUTES,
  iqamaVoice: DEFAULT_IQAMA_VOICE_ID,
  iqamaVoiceManuallySelected: false,
  quranFontSize: 'normal',
  quranNightMode: false,
  khatmaGoalDays: 30,
  darkMode: false,
  ramadanFastingTracker: {},
  calculationMethodManuallySelected: false,
  appSounds: {
    fajrAzan: { enabled: true, trackId: DEFAULT_FAJR_AZAN_ID, volumePercent: 100 },
    regularAzan: { enabled: true, trackId: DEFAULT_REGULAR_AZAN_ID, volumePercent: 100 },
    prePrayer: { enabled: true, trackId: 'pre_prayer_15m', volumePercent: 90 },
    azkar: { enabled: true, trackId: 'azkar_sabah_1', secondaryTrackId: 'azkar_massa_1', volumePercent: 100 },
    tasbihDua: { enabled: true, trackId: 'salawat_1', volumePercent: 85 },
    quran: { enabled: true, trackId: 'alafasy', volumePercent: 100 },
    otherAlerts: { enabled: true, trackId: DEFAULT_IQAMA_VOICE_ID, secondaryTrackId: 'salawat_1', volumePercent: 85 },
  },
  prayersToday: {
    fajr: true,
    sunrise: false,
    duha: false,
    dhuhr: true,
    asr: true,
    maghrib: false,
    isha: false,
  },
  onboardingCompleted: false,
};

export default function App() {
  const [user, setUser] = useState<UserProfile>(() => {
    const savedCity = getPersistentSavedLocation();
    const isValidCity = (c: unknown): c is CityLocation =>
      Boolean(
        c &&
          typeof c === 'object' &&
          typeof (c as CityLocation).name === 'string' &&
          typeof (c as CityLocation).latitude === 'number' &&
          Number.isFinite((c as CityLocation).latitude) &&
          typeof (c as CityLocation).longitude === 'number' &&
          Number.isFinite((c as CityLocation).longitude)
      );

    let rawSavedProfile: string | null = null;
    try {
      rawSavedProfile = localStorage.getItem('azan_user_profile');
    } catch {
      rawSavedProfile = null;
    }

    let nativeOnboardingCompleted = false;
    try {
      const winBridge = window as unknown as {
        AndroidBridge?: { getOnboardingCompleted?: () => boolean };
        AndroidPrayerBridge?: { getOnboardingCompleted?: () => boolean };
      };
      const bridge = winBridge.AndroidBridge || winBridge.AndroidPrayerBridge;
      if (typeof bridge?.getOnboardingCompleted === 'function') {
        nativeOnboardingCompleted = Boolean(bridge.getOnboardingCompleted());
      }
    } catch {
      nativeOnboardingCompleted = false;
    }

    const resolvedOnboardingCompleted = resolveInitialOnboardingCompleted({
      rawProfileJson: rawSavedProfile,
      remindersCompleted: Boolean(reminderScheduler.getSettings().hasCompletedFirstTimeSetup),
      permissionsSeen: hasSeenFirstRunPermissions(),
      hasConfirmedLocation: hasUserConfirmedLocation(),
      nativeOnboardingCompleted,
    });

    try {
      if (rawSavedProfile) {
        const parsed = JSON.parse(rawSavedProfile);
        if (parsed && typeof parsed === 'object') {
          const resolvedCity = isValidCity(savedCity)
            ? savedCity
            : isValidCity(parsed.city)
            ? parsed.city
            : DEFAULT_PROFILE.city;
          const isManualCalc = Boolean(parsed.calculationMethodManuallySelected);
          const resolvedCalcMethod = isManualCalc
            ? resolveCalculationMethodId(parsed.calculationMethod || 'egypt')
            : resolveRecommendedMethodForCity(resolvedCity, parsed.calculationMethod || 'egypt');
          const normalizedPrayerAzanVoices: Partial<Record<PrayerKey, string>> = {};
          if (parsed.prayerAzanVoices && typeof parsed.prayerAzanVoices === 'object') {
            (Object.keys(parsed.prayerAzanVoices) as PrayerKey[]).forEach((pk) => {
              const rawVal = parsed.prayerAzanVoices[pk];
              if (typeof rawVal === 'string') {
                normalizedPrayerAzanVoices[pk] = normalizeAzanVoiceId(rawVal, pk === 'fajr');
              }
            });
          }
          const iqamaManuallySelected = Boolean(parsed.iqamaVoiceManuallySelected);
          const rawIqamaVoice = typeof parsed.iqamaVoice === 'string' ? parsed.iqamaVoice : '';
          const migratedIqamaVoice =
            !iqamaManuallySelected && (!rawIqamaVoice || rawIqamaVoice === 'iqama_1')
              ? DEFAULT_IQAMA_VOICE_ID
              : rawIqamaVoice || DEFAULT_IQAMA_VOICE_ID;

          const normalizedPrayerConfigs: Partial<Record<PrayerKey, any>> = {
            ...(parsed.prayerConfigs || {}),
          };
          (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as PrayerKey[]).forEach((pk) => {
            if (normalizedPrayerConfigs[pk]) {
              const currVoice = normalizedPrayerConfigs[pk].azanVoice;
              const currIqama = normalizedPrayerConfigs[pk].iqamaVoice;
              normalizedPrayerConfigs[pk] = {
                ...normalizedPrayerConfigs[pk],
                ...(currVoice
                  ? { azanVoice: normalizeAzanVoiceId(currVoice, pk === 'fajr') }
                  : {}),
                ...(!iqamaManuallySelected && currIqama === 'iqama_1'
                  ? { iqamaVoice: DEFAULT_IQAMA_VOICE_ID }
                  : {}),
              };
            }
          });
          const mergedAppSounds = {
            ...DEFAULT_PROFILE.appSounds,
            ...(parsed.appSounds || {}),
          };
          if (mergedAppSounds.regularAzan?.trackId) {
            mergedAppSounds.regularAzan = {
              ...mergedAppSounds.regularAzan,
              trackId: normalizeAzanVoiceId(mergedAppSounds.regularAzan.trackId, false),
            };
          }
          if (mergedAppSounds.fajrAzan?.trackId) {
            mergedAppSounds.fajrAzan = {
              ...mergedAppSounds.fajrAzan,
              trackId: normalizeAzanVoiceId(mergedAppSounds.fajrAzan.trackId, true),
            };
          }
          if (mergedAppSounds.otherAlerts) {
            const track = mergedAppSounds.otherAlerts.trackId;
            mergedAppSounds.otherAlerts = {
              ...mergedAppSounds.otherAlerts,
              trackId:
                !iqamaManuallySelected && (!track || track === 'iqama_1')
                  ? DEFAULT_IQAMA_VOICE_ID
                  : track || DEFAULT_IQAMA_VOICE_ID,
            };
          }

          return {
            ...DEFAULT_PROFILE,
            ...parsed,
            azanVoice: normalizeAzanVoiceId(parsed.azanVoice, false),
            fajrAzanVoice: normalizeAzanVoiceId(parsed.fajrAzanVoice, true),
            iqamaVoice: migratedIqamaVoice,
            iqamaVoiceManuallySelected: iqamaManuallySelected,
            prayerAzanVoices: normalizedPrayerAzanVoices,
            prayerConfigs: normalizedPrayerConfigs,
            onboardingCompleted: resolvedOnboardingCompleted,
            city: resolvedCity,
            calculationMethod: resolvedCalcMethod,
            manualPrayerAdjustments: {
              ...DEFAULT_PROFILE.manualPrayerAdjustments,
              ...(parsed.manualPrayerAdjustments || {}),
            },
            iqamaIntervals: {
              ...DEFAULT_PROFILE.iqamaIntervals,
              ...(parsed.iqamaIntervals || {}),
            },
            prayerAzanEnabled: {
              ...DEFAULT_PROFILE.prayerAzanEnabled,
              ...(parsed.prayerAzanEnabled || {}),
            },
            prayersToday: {
              ...DEFAULT_PROFILE.prayersToday,
              ...(parsed.prayersToday || {}),
            },
            appSounds: mergedAppSounds,
          };
        }
      }
    } catch {
      // fallback
    }
    return isValidCity(savedCity)
      ? {
          ...DEFAULT_PROFILE,
          onboardingCompleted: resolvedOnboardingCompleted,
          city: savedCity,
          calculationMethod: resolveRecommendedMethodForCity(
            savedCity,
            DEFAULT_PROFILE.calculationMethod
          ),
        }
      : { ...DEFAULT_PROFILE, onboardingCompleted: resolvedOnboardingCompleted };
  });

  const [activeTab, setActiveTab] = useState<TabKey>('home');

  // Modal open states
  const [quranOpen, setQuranOpen] = useState(false);
  const [quranInitialPage, setQuranInitialPage] = useState<number>(1);
  const [quranInitialTab, setQuranInitialTab] = useState<'hub' | 'surah' | 'juz' | 'bookmarks' | 'tafseer' | 'search' | 'sheikh'>('hub');
  const [azkarOpen, setAzkarOpen] = useState(false);
  const [prayerOpen, setPrayerOpen] = useState(false);
  const [qiblaOpen, setQiblaOpen] = useState(false);
  const [hadithOpen, setHadithOpen] = useState(false);
  const [seerahOpen, setSeerahOpen] = useState(false);
  const [hajjOpen, setHajjOpen] = useState(false);
  const [masajidOpen, setMasajidOpen] = useState(false);
  const [duaOpen, setDuaOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [moreSubTab, setMoreSubTab] = useState<'menu' | 'zakat' | 'names' | 'khatma' | 'events' | 'live'>('menu');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [ramadanOpen, setRamadanOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [ruqyahOpen, setRuqyahOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [tasbihOpen, setTasbihOpen] = useState(false);
  const [namesOpen, setNamesOpen] = useState(false);
  const [recitationsOpen, setRecitationsOpen] = useState(false);
  const [azanLibraryOpen, setAzanLibraryOpen] = useState(false);
  const [wallpapersOpen, setWallpapersOpen] = useState(false);
  const [prophetsOpen, setProphetsOpen] = useState(false);
  const [prayerSettingsKey, setPrayerSettingsKey] = useState<PrayerKey | null>(null);
  const [widgetSettingsKey, setWidgetSettingsKey] = useState<StandaloneWidgetKey | null>(null);
  const [firstRunPermissionsOpen, setFirstRunPermissionsOpen] = useState<boolean>(false);
  const [focusedPermissionKey, setFocusedPermissionKey] = useState<ManagedPermissionKey | null>(null);
  const [exitConfirmOpen, setExitConfirmOpen] = useState<boolean>(false);
  const [showSplashIntro, setShowSplashIntro] = useState<boolean>(true);
  const [firstTimeSetupOpen, setFirstTimeSetupOpen] = useState<boolean>(
    () => !Boolean(user.onboardingCompleted)
  );

  useEffect(() => {
    hydrateAzanDownloadManager().catch(() => {});
  }, []);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => setShowSplashIntro(false), prefersReduced ? 180 : 1250);
    return () => window.clearTimeout(timer);
  }, []);

  // Request GPS location permission on first use after initial onboarding completes (never overwrites saved location or manually chosen calc method)
  useEffect(() => {
    if (user.onboardingCompleted && !hasPromptedFirstGps() && !hasUserConfirmedLocation()) {
      detectSmartGpsLocation(
        (detectedCity) => {
          setUser((prev) => ({
            ...prev,
            city: detectedCity,
            calculationMethod: prev.calculationMethodManuallySelected
              ? resolveCalculationMethodId(prev.calculationMethod)
              : resolveRecommendedMethodForCity(detectedCity, prev.calculationMethod),
          }));
        },
        () => {
          // Do not overwrite or change saved location on failure
        }
      );
    }
  }, [user.onboardingCompleted]);

  // Keep reminderScheduler synchronized with user's active city, method, Asr, offsets, DST and cancel-reschedule immediately
  useEffect(() => {
    reminderScheduler.setUserProfile(user);
    reminderScheduler.cancelAndRescheduleAll('user_prayer_config_changed', user);

    // Clear daily/minute trigger locks so updated prayer times trigger accurately
    lastTriggeredPrayerRef.current = '';
    lastTriggeredIqamaRef.current = '';
    lastTriggeredCannonRef.current = '';
    lastTriggeredDuhaQiyamRef.current = '';
    lastPersistentSyncMinuteRef.current = -1;

    window.dispatchEvent(new CustomEvent('prayerTimesUpdated'));
  }, [
    user.city,
    user.calculationMethod,
    user.asrJuristicMethod,
    user.dstMode,
    user.manualPrayerAdjustments,
    user.prayerConfigs,
    user.iqamaIntervals,
    user.azanVoice,
    user.fajrAzanVoice,
  ]);

  // Apply document direction and language whenever user.language changes + listen to global language changes
  useEffect(() => {
    applyDocumentDirection(user.language || getSavedLanguage());

    const handleLangChange = (e: Event) => {
      const customEvent = e as CustomEvent<AppLanguage>;
      if (customEvent.detail && customEvent.detail !== user.language) {
        setUser((prev) => ({ ...prev, language: customEvent.detail }));
      }
    };
    window.addEventListener('appLanguageChanged', handleLangChange);
    return () => window.removeEventListener('appLanguageChanged', handleLangChange);
  }, [user.language]);

  // Register Service Worker for offline capability in production/native, and clear stale SW in Vite dev preview
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      if (import.meta.env.DEV) {
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => Promise.all(regs.map((r) => r.unregister())))
          .catch(() => {});
        if ('caches' in window) {
          caches
            .keys()
            .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
            .catch(() => {});
        }
      } else {
        navigator.serviceWorker.register('/sw.js').catch((err) => {
          console.warn('Service worker registration failed:', err);
        });
      }

      const handleSwMessage = (event: MessageEvent) => {
        const data = event.data;
        if (!data || typeof data !== 'object') return;
        if (data.type === 'MOAZEN_OPEN_PERMISSION_DIRECT' && data.permissionKey) {
          const permKey = data.permissionKey as ManagedPermissionKey;
          setFocusedPermissionKey(permKey);
          setFirstRunPermissionsOpen(true);
          requestOrOpenSpecificPermission(permKey).catch(() => {});
        } else if (data.type === 'MOAZEN_RESTORE_SMART_AZAN_WIDGET') {
          window.dispatchEvent(new Event('restoreSmartAzanWidget'));
        }
      };

      navigator.serviceWorker.addEventListener('message', handleSwMessage);

      // Check URL parameter ?openPermission= when launched from Notification Shade
      const params = new URLSearchParams(window.location.search);
      const urlPerm = params.get('openPermission') as ManagedPermissionKey | null;
      if (urlPerm) {
        setFocusedPermissionKey(urlPerm);
        setFirstRunPermissionsOpen(true);
        requestOrOpenSpecificPermission(urlPerm).catch(() => {});
        try {
          window.history.replaceState({}, '', window.location.pathname);
        } catch {
          // ignore
        }
      }

      const handleCustomOpenPerm = (e: Event) => {
        const customEv = e as CustomEvent<{ permissionKey?: ManagedPermissionKey }>;
        const permKey = customEv.detail?.permissionKey;
        if (permKey) {
          setFocusedPermissionKey(permKey);
          setFirstRunPermissionsOpen(true);
          requestOrOpenSpecificPermission(permKey).catch(() => {});
        }
      };
      window.addEventListener('openPermissionDirectFromNotification', handleCustomOpenPerm);

      return () => {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
        window.removeEventListener('openPermissionDirectFromNotification', handleCustomOpenPerm);
      };
    }
  }, []);

  // Touch/click silent sound unlocker for iOS Safari & Android WebView (always active regardless of ServiceWorker support)
  useEffect(() => {
    const unlockAudio = () => {
      soundService.unlockAudioContext();
      window.removeEventListener('click', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
    };
    window.addEventListener('click', unlockAudio, { once: true });
    window.addEventListener('touchstart', unlockAudio, { once: true });
    return () => {
      window.removeEventListener('click', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
    };
  }, []);

  // Global Volume Down listener to stop Azan audio only when volumeDownStopsAzan is enabled
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const ext = getExtendedSetupSettings();
      if (!ext.volumeDownStopsAzan) return;
      if (
        e.key === 'AudioVolumeDown' ||
        e.key === 'VolumeDown' ||
        e.code === 'AudioVolumeDown' ||
        e.keyCode === 174 ||
        e.keyCode === 25
      ) {
        if (soundService.isPlaying('azan')) {
          e.preventDefault();
          soundService.stopAudio();
          setSmartAzanAudioPlaying(false);
          setActiveAzanBanner(null);
        }
      }
    };
    const handleNativeVolumeDownStopAzan = () => {
      const ext = getExtendedSetupSettings();
      if (!ext.volumeDownStopsAzan) return;
      if (soundService.isPlaying('azan')) {
        soundService.stopAudio();
        setSmartAzanAudioPlaying(false);
        setActiveAzanBanner(null);
      }
    };
    const handleNativeOpenRoute = (e: Event) => {
      const customEv = e as CustomEvent<{ route?: string }>;
      const route = customEv.detail?.route;
      if (route === 'prayer_times') {
        setPrayerOpen(true);
      } else if (route === 'settings') {
        setSettingsOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('nativeVolumeDownStopAzan', handleNativeVolumeDownStopAzan);
    window.addEventListener('nativeOpenRoute', handleNativeOpenRoute);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('nativeVolumeDownStopAzan', handleNativeVolumeDownStopAzan);
      window.removeEventListener('nativeOpenRoute', handleNativeOpenRoute);
    };
  }, []);

  // Active Prayer Live Azan Alert Banner State
  // 10-Minute Pre-Prayer Approaching Alert State
  const [approachingAlert, setApproachingAlert] = useState<{
    prayerKey: string;
    prayerName: string;
    targetTimestamp: number;
    cityName: string;
  } | null>(null);
  const [approachingSecondsLeft, setApproachingSecondsLeft] = useState<number>(0);

  // Synchronize document language and direction
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = user.language || 'ar';
      document.documentElement.dir = user.language === 'ar' || user.language === 'ur' ? 'rtl' : 'ltr';
    }
  }, [user.language]);

  // Listen for 10-minute upcoming prayer alert
  useEffect(() => {
    const handleApproaching = (e: Event) => {
      const customEv = e as CustomEvent<{
        prayerKey: string;
        prayerName: string;
        minutesRemaining: number;
        timestamp: Date;
        cityName?: string;
      }>;
      const detail = customEv.detail;
      if (detail && detail.timestamp) {
        setApproachingAlert({
          prayerKey: detail.prayerKey,
          prayerName: detail.prayerName,
          targetTimestamp: new Date(detail.timestamp).getTime(),
          cityName: detail.cityName || user.city.name,
        });
      }
    };
    window.addEventListener('approaching_prayer_alert', handleApproaching);
    return () => {
      window.removeEventListener('approaching_prayer_alert', handleApproaching);
    };
  }, [user.city.name]);

  // Live countdown ticker for approaching prayer
  useEffect(() => {
    if (!approachingAlert) return;
    const interval = setInterval(() => {
      const diffMs = approachingAlert.targetTimestamp - Date.now();
      if (diffMs <= 0) {
        setApproachingAlert(null);
      } else {
        setApproachingSecondsLeft(Math.floor(diffMs / 1000));
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [approachingAlert]);

    const [activeAzanBanner, setActiveAzanBanner] = useState<{
    prayerKey: PrayerKey;
    prayerName: string;
    time: string;
  } | null>(null);

  // Active Iqama Alert Banner State
  const [activeIqamaBanner, setActiveIqamaBanner] = useState<{
    prayerKey: PrayerKey;
    prayerName: string;
    time: string;
  } | null>(null);

  // Smart Full-Screen Azan & Iqama Widget State (Requirement 9)
  const [smartAzanSession, setSmartAzanSession] = useState<SmartAzanIqamaSession | null>(null);
  const [smartAzanMinimized, setSmartAzanMinimized] = useState<boolean>(false);
  const [smartAzanAudioPlaying, setSmartAzanAudioPlaying] = useState<boolean>(false);

  const lastTriggeredPrayerRef = useRef<string>('');
  const lastTriggeredIqamaRef = useRef<string>('');
  const lastTriggeredCannonRef = useRef<string>('');
  const lastTriggeredDuhaQiyamRef = useRef<string>('');
  const lastTriggeredQiyamCustomRef = useRef<string>('');
  const lastPersistentSyncMinuteRef = useRef<number>(-1);
  const didYouPrayFiredRef = useRef<Set<string>>(new Set());

  // Sync to local storage
  useEffect(() => {
    try {
      localStorage.setItem('azan_user_profile', JSON.stringify(user));
    } catch {
      // ignore
    }
  }, [user]);

  const userRef = useRef(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Periodic Azan, Ramadan Cannon (16s before Maghrib), and Iqama schedule checker: checks every 1 second
  useEffect(() => {
    const checkPrayerTimes = () => {
      const currentUser = userRef.current;
      const now = new Date();
      const currentHours = String(now.getHours()).padStart(2, '0');
      const currentMinutes = String(now.getMinutes()).padStart(2, '0');
      const currentTimeStr = `${currentHours}:${currentMinutes}`;
      const currentDateKey = now.toDateString();

      const calculated = calculatePrayerTimes(
        currentUser.city,
        now,
        currentUser.calculationMethod,
        currentUser.asrJuristicMethod || 'standard',
        currentUser.manualPrayerAdjustments || {},
        currentUser.dstMode,
        currentUser.highLatitudeRule || 'angle_based'
      );

      // 0. Check Ramadan Iftar Cannon: automatically fires 16 seconds before Maghrib Azan in Ramadan
      const maghribPrayer = calculated.find((p) => p.key === 'maghrib');
      if (maghribPrayer && isRamadanMonth(now) && reminderScheduler.getSettings().iftarCannon.enabled) {
        const msUntilMaghrib = maghribPrayer.timestamp.getTime() - now.getTime();
        // Trigger when 15.0s to 16.5s remain before Maghrib
        if (msUntilMaghrib <= 16500 && msUntilMaghrib >= 14500) {
          const cannonKey = `${currentDateKey}_cannon_${maghribPrayer.time}`;
          if (lastTriggeredCannonRef.current !== cannonKey) {
            lastTriggeredCannonRef.current = cannonKey;
            if (currentUser.soundEnabled !== false) {
              soundService.playIftarCannon();
            }
          }
        }
      }

      // 1. Check Azan / Prayer alerts using per-prayer independent configuration (obligatory prayers only; Sunrise & Duha use dedicated schedulers)
      const prayerMatch = calculated.find(
        (p) =>
          isObligatoryPrayer(p.key) &&
          p.timestamp.getHours() === now.getHours() &&
          p.timestamp.getMinutes() === now.getMinutes()
      );

      const extSetup = getExtendedSetupSettings();
      const nativeBridgeObj =
        typeof window !== 'undefined'
          ? (window as unknown as {
              AndroidBridge?: { isNativeAndroid?: () => boolean };
              AndroidPrayerBridge?: { isNativeAndroid?: () => boolean };
            })
          : {};
      const isNativeAndroid = Boolean(
        nativeBridgeObj.AndroidBridge?.isNativeAndroid?.() ||
          nativeBridgeObj.AndroidPrayerBridge?.isNativeAndroid?.()
      );

      if (prayerMatch) {
        const triggerKey = `${currentDateKey}_${prayerMatch.key}_${currentTimeStr}`;
        if (lastTriggeredPrayerRef.current !== triggerKey) {
          lastTriggeredPrayerRef.current = triggerKey;

          const pCfg = getPrayerConfig(currentUser, prayerMatch.key);
          const isObligatory = prayerMatch.key !== 'sunrise' && prayerMatch.key !== 'duha';
          const isPrayerAzanAllowed =
            pCfg.soundEnabled &&
            (isObligatory ? extSetup.prayerAlerts[prayerMatch.key] !== false : true);

          if (isPrayerAzanAllowed || isObligatory) {
            const iqamaDuration =
              !isObligatory || pCfg.iqamaEnabled === false || pCfg.iqamaVoice === 'none'
                ? 0
                : pCfg.iqamaMinutes ??
                  (currentUser.iqamaIntervals || DEFAULT_IQAMA_MINUTES)[prayerMatch.key] ??
                  (prayerMatch.key === 'maghrib' ? 7 : 15);
            const nowMs = Date.now();

            if (isPrayerAzanAllowed) {
              setActiveAzanBanner({
                prayerKey: prayerMatch.key,
                prayerName: prayerMatch.name,
                time: prayerMatch.time,
              });
            }

            if (pCfg.alertMode === 'vibrate_only' && navigator.vibrate) {
              navigator.vibrate([250, 120, 250]);
            } else {
              const isFajr = prayerMatch.key === 'fajr';
              const secAzanCfg = isFajr
                ? currentUser.appSounds?.fajrAzan
                : currentUser.appSounds?.regularAzan;
              const azanSectionAllowed = secAzanCfg ? secAzanCfg.enabled !== false : true;
              const effectiveAzanVol = secAzanCfg?.volumePercent ?? pCfg.volumePercent ?? 100;

              if (
                !isNativeAndroid &&
                currentUser.autoPlayAzan !== false &&
                extSetup.azanSoundEnabled !== false &&
                currentUser.soundEnabled &&
                isPrayerAzanAllowed &&
                azanSectionAllowed &&
                pCfg.alertMode !== 'silent'
              ) {
                const voice =
                  pCfg.azanVoice ||
                  secAzanCfg?.trackId ||
                  (isFajr ? DEFAULT_FAJR_AZAN_ID : DEFAULT_REGULAR_AZAN_ID);
                const durationMs = pCfg.alertMode === 'short_tone' ? 12000 : undefined;

                setSmartAzanAudioPlaying(true);
                soundService.playAzan(
                  voice,
                  isFajr,
                  () => {
                    setSmartAzanAudioPlaying(false);
                    setActiveAzanBanner(null);
                    if (pCfg.duaAfterPrayerEnabled) {
                      const duaSecCfg = currentUser.appSounds?.tasbihDua;
                      if (currentUser.soundEnabled && duaSecCfg?.enabled !== false) {
                        soundService.playDuaAfterAzan(
                          undefined,
                          undefined,
                          duaSecCfg?.volumePercent ?? effectiveAzanVol,
                          pCfg.duaAfterVoice || 'dua_after_azan'
                        );
                      }
                      if ('Notification' in window && Notification.permission === 'granted') {
                        try {
                          new Notification('دعاء ما بعد الأذان والصلاة', {
                            body: '«اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ وَالصَّلَاةِ الْقَائِمَةِ آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ»',
                            icon: '/assets/icons/prayer.png?v=2',
                          });
                        } catch {}
                      }
                    }
                  },
                  undefined,
                  effectiveAzanVol,
                  durationMs
                );
              }
            }

            if (!isNativeAndroid && isPrayerAzanAllowed && 'Notification' in window && Notification.permission === 'granted') {
              try {
                new Notification(`حان الآن موعد ${prayerMatch.key === 'sunrise' ? 'الشروق' : `صلاة ${prayerMatch.name}`}`, {
                  body: `حسب التوقيت المحلي لمدينة ${currentUser.city.name} • وضع التنبيه: ${pCfg.alertMode === 'silent' ? 'صامت' : 'مفعّل'}`,
                  icon: '/assets/icons/prayer.png?v=2',
                });
              } catch {}
            }
          }
        }
      }

      // 2. Check Iqama (Fajr, Dhuhr, Asr, Isha 15 mins after Azan; Maghrib 7 mins after Azan)
      const intervals = currentUser.iqamaIntervals || DEFAULT_IQAMA_MINUTES;
      const iqamaMatch = calculated.find((p) => {
        if (p.key === 'sunrise' || p.key === 'duha') return false;
        const pCfg = getPrayerConfig(currentUser, p.key);
        if (pCfg.iqamaEnabled === false || pCfg.iqamaVoice === 'none') return false;
        const interval =
          pCfg.iqamaMinutes ?? intervals[p.key] ?? (p.key === 'maghrib' ? 7 : 15);
        const iqamaDate = new Date(p.timestamp.getTime() + interval * 60 * 1000);
        const iqamaH = String(iqamaDate.getHours()).padStart(2, '0');
        const iqamaM = String(iqamaDate.getMinutes()).padStart(2, '0');
        return `${iqamaH}:${iqamaM}` === currentTimeStr;
      });

      if (iqamaMatch) {
        const iqamaTriggerKey = `${currentDateKey}_iqama_${iqamaMatch.key}_${currentTimeStr}`;
        if (lastTriggeredIqamaRef.current !== iqamaTriggerKey) {
          lastTriggeredIqamaRef.current = iqamaTriggerKey;

          const pCfg = getPrayerConfig(currentUser, iqamaMatch.key);
          const iqamaVoiceId = pCfg.iqamaVoice || currentUser.iqamaVoice || DEFAULT_IQAMA_VOICE_ID;

          if (iqamaVoiceId !== 'none') {
            setActiveIqamaBanner({
              prayerKey: iqamaMatch.key,
              prayerName: iqamaMatch.name,
              time: currentTimeStr,
            });

            const otherCfg = currentUser.appSounds?.otherAlerts;
            const iqamaVol = otherCfg?.volumePercent ?? pCfg.volumePercent ?? 85;
            if (
              !isNativeAndroid &&
              currentUser.soundEnabled &&
              currentUser.iqamaSoundEnabled !== false &&
              currentUser.iqamaEnabled !== false &&
              otherCfg?.enabled !== false
            ) {
              soundService.playIqama(
                iqamaVoiceId,
                () => setActiveIqamaBanner(null),
                undefined,
                iqamaVol
              );
            }

            if (!isNativeAndroid && 'Notification' in window && Notification.permission === 'granted') {
              try {
                new Notification(`حان الآن موعد إقامة صلاة ${iqamaMatch.name}`, {
                  body: `أقيموا صفوفكم وتراصّوا، حان الآن وقت إقامة صلاة ${iqamaMatch.name}`,
                  icon: '/assets/icons/prayer.png?v=2',
                });
              } catch {}
            }
          }
        }
      }

      // 3. Sunrise Alert & Duha Prayer Alert are scheduled accurately via reminderScheduler
      //    (including offset calculations, independent audio tracks, volumes, notification-only mode, and Android native sync).

      if (extSetup.qiyamNightAlertEnabled && currentTimeStr === extSetup.qiyamNightTime) {
        const qiyamKey = `${currentDateKey}_qiyam_${extSetup.qiyamNightTime}`;
        if (lastTriggeredQiyamCustomRef.current !== qiyamKey) {
          lastTriggeredQiyamCustomRef.current = qiyamKey;
          const qiyamPreset = getQiyamPresetById(extSetup.qiyamReminderPresetId);
          const qiyamBody =
            (extSetup.qiyamReminderText && extSetup.qiyamReminderText.trim()) ||
            qiyamPreset.textAr;
          if (!isNativeAndroid && 'Notification' in window && Notification.permission === 'granted') {
            try {
              new Notification(`تنبيه قيام الليل • ${qiyamPreset.titleAr}`, {
                body: qiyamBody,
                icon: '/assets/icons/prayer.png?v=2',
                tag: `qiyam_custom_${currentDateKey}`,
              });
            } catch {
              // ignore
            }
          }
        }
      }

      // 3b. Check «هل صليت؟» post-prayer check-in reminder (+5m after Iqama if active, or +5m after prayer time)
      const checkInNowMs = now.getTime();
      let storedDidPraySet: Record<string, boolean> = {};
      try {
        storedDidPraySet = JSON.parse(localStorage.getItem('moazen_did_you_pray_fired_v1') || '{}') || {};
      } catch {
        storedDidPraySet = {};
      }
      for (const item of calculated) {
        const pCfg = getPrayerConfig(currentUser, item.key);
        if (pCfg.didYouPrayEnabled === false) continue;
        const obligatory = isObligatoryPrayer(item.key);
        const iqamaVoiceId = pCfg.iqamaVoice || currentUser.iqamaVoice || (obligatory ? DEFAULT_IQAMA_VOICE_ID : 'none');
        const hasIqama =
          obligatory &&
          pCfg.soundEnabled &&
          pCfg.iqamaEnabled !== false &&
          Boolean(iqamaVoiceId) &&
          iqamaVoiceId !== 'none' &&
          pCfg.alertMode !== 'silent' &&
          pCfg.alertMode !== 'vibrate_only';
        const iqamaMins =
          pCfg.iqamaMinutes ?? intervals[item.key] ?? (item.key === 'maghrib' ? 7 : 15);
        const triggerMs = computeDidYouPrayTriggerMs(item.timestamp.getTime(), iqamaMins, hasIqama);
        if (checkInNowMs >= triggerMs && checkInNowMs < triggerMs + 120_000) {
          const dedup = didYouPrayDedupKey(now, item.key);
          if (!didYouPrayFiredRef.current.has(dedup) && !storedDidPraySet[dedup]) {
            didYouPrayFiredRef.current.add(dedup);
            storedDidPraySet[dedup] = true;
            const keys = Object.keys(storedDidPraySet);
            if (keys.length > 35) {
              for (const k of keys.slice(0, keys.length - 35)) {
                delete storedDidPraySet[k];
              }
            }
            try {
              localStorage.setItem('moazen_did_you_pray_fired_v1', JSON.stringify(storedDidPraySet));
            } catch {
              // ignore
            }
            if ('Notification' in window && Notification.permission === 'granted') {
              try {
                const msg = formatDidYouPrayMessage(item.key, currentUser.language);
                const notif = new Notification(msg.title, {
                  body: msg.body,
                  icon: '/assets/icons/prayer.png?v=2',
                  tag: `did_you_pray_${dedup}`,
                });
                notif.onclick = () => {
                  try {
                    window.focus?.();
                  } catch {}
                  setPrayerOpen(true);
                  notif.close();
                };
              } catch {
                // ignore
              }
            }
          }
        }
      }

      // 4. Sync Persistent Prayer Notification & check missing feature permissions once per minute
      const nowMinute = now.getHours() * 60 + now.getMinutes();
      if (lastPersistentSyncMinuteRef.current !== nowMinute) {
        lastPersistentSyncMinuteRef.current = nowMinute;
        const nextPrayer =
          calculated.find((p) => p.timestamp.getTime() > now.getTime()) || calculated[0];
        if (nextPrayer) {
          syncPersistentPrayerShadeNotification({
            enabled: extSetup.persistentNotificationEnabled,
            cityName: currentUser.city.name,
            nextPrayerName: nextPrayer.name,
            nextPrayerTime: nextPrayer.time,
          }).catch(() => {});
        }
        if (reminderScheduler.getSettings().hasCompletedFirstTimeSetup) {
          checkAndNotifyMissingFeaturePermissions({
            autoPlayAzanEnabled: currentUser.autoPlayAzan !== false,
            smartAzanScreenEnabled: isSmartAzanWidgetEnabled(),
            persistentNotificationEnabled: extSetup.persistentNotificationEnabled,
            language: currentUser.language,
          }).catch(() => {});
        }
      }
    };

    checkPrayerTimes();
    const interval = setInterval(checkPrayerTimes, 1000);
    const syncPermissionsOnResume = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (reminderScheduler.getSettings().hasCompletedFirstTimeSetup) {
        const currentUser = userRef.current;
        const extSetup = getExtendedSetupSettings();
        checkAndNotifyMissingFeaturePermissions({
          autoPlayAzanEnabled: currentUser.autoPlayAzan !== false,
          smartAzanScreenEnabled: isSmartAzanWidgetEnabled(),
          persistentNotificationEnabled: extSetup.persistentNotificationEnabled,
          language: currentUser.language,
        }).catch(() => {});
      }
    };
    window.addEventListener('focus', syncPermissionsOnResume);
    document.addEventListener('visibilitychange', syncPermissionsOnResume);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', syncPermissionsOnResume);
      document.removeEventListener('visibilitychange', syncPermissionsOnResume);
    };
  }, []);

  // Feature grid item selection (memoized for React.memo FeatureGrid)
  const lastReadPageRef = useRef<number>(user.lastReadPage || 1);
  useEffect(() => {
    lastReadPageRef.current = user.lastReadPage || 1;
  }, [user.lastReadPage]);

  const handleSelectFeature = useCallback((key: FeatureKey) => {
    switch (key) {
      case 'qibla':
        setQiblaOpen(true);
        break;
      case 'hadith':
        setHadithOpen(true);
        break;
      case 'prayer':
        setPrayerOpen(true);
        break;
      case 'azkar':
        setAzkarOpen(true);
        break;
      case 'quran':
        setQuranInitialPage(lastReadPageRef.current || 1);
        setQuranInitialTab('hub');
        setQuranOpen(true);
        break;
      case 'dua':
        setDuaOpen(true);
        break;
      case 'masajid':
        setMasajidOpen(true);
        break;
      case 'hajj':
        setHajjOpen(true);
        break;
      case 'seerah':
        setSeerahOpen(true);
        break;
      case 'tasbih':
        setTasbihOpen(true);
        break;
      case 'names':
        setNamesOpen(true);
        break;
      case 'recitations':
        setRecitationsOpen(true);
        break;
      case 'wallpapers':
        setWallpapersOpen(true);
        break;
      case 'quiz':
        setQuizOpen(true);
        break;
      case 'ramadan':
        setRamadanOpen(true);
        break;
      case 'ruqyah':
        setRuqyahOpen(true);
        break;
      case 'prophets':
        setProphetsOpen(true);
        break;
      case 'sunan':
        setRuqyahOpen(true);
        break;
    }
  }, []);

  // Close all section modals when switching via Floating Bottom Bar
  const closeAllSectionModals = useCallback(() => {
    setQuranOpen(false);
    setAzkarOpen(false);
    setPrayerOpen(false);
    setQiblaOpen(false);
    setHadithOpen(false);
    setSeerahOpen(false);
    setHajjOpen(false);
    setMasajidOpen(false);
    setDuaOpen(false);
    setMoreOpen(false);
    setSettingsOpen(false);
    setRamadanOpen(false);
    setProfileOpen(false);
    setNotificationsOpen(false);
    setRuqyahOpen(false);
    setQuizOpen(false);
    setTasbihOpen(false);
    setNamesOpen(false);
    setRecitationsOpen(false);
    setWallpapersOpen(false);
    setProphetsOpen(false);
    setAzanLibraryOpen(false);
    setPrayerSettingsKey(null);
    setWidgetSettingsKey(null);
  }, []);

  // Unified Hardware/Gesture Back Navigation & Exit Confirmation Dialog
  const hasAnyModalOpen =
    quranOpen ||
    azkarOpen ||
    prayerOpen ||
    qiblaOpen ||
    hadithOpen ||
    seerahOpen ||
    hajjOpen ||
    masajidOpen ||
    duaOpen ||
    moreOpen ||
    settingsOpen ||
    ramadanOpen ||
    profileOpen ||
    notificationsOpen ||
    ruqyahOpen ||
    quizOpen ||
    tasbihOpen ||
    namesOpen ||
    recitationsOpen ||
    wallpapersOpen ||
    prophetsOpen ||
    azanLibraryOpen ||
    prayerSettingsKey !== null ||
    widgetSettingsKey !== null ||
    firstRunPermissionsOpen ||
    firstTimeSetupOpen;

  useEffect(() => {
    try {
      window.history.pushState({ moazenNavGuard: true }, '');
    } catch {
      // ignore
    }
  }, [hasAnyModalOpen, activeTab]);

  const handleBackNavigationStep = useCallback(() => {
    if (exitConfirmOpen) {
      setExitConfirmOpen(false);
      return;
    }

    // 1. Let active modal internal subviews/dialogs consume back first
    const backEv = new CustomEvent('moazenBackRequested', { cancelable: true });
    window.dispatchEvent(backEv);
    if (backEv.defaultPrevented) {
      return;
    }

    // 2. Close topmost overlay / modal WITHOUT stopping active audio or losing reading state
    if (azanLibraryOpen) {
      setAzanLibraryOpen(false);
      return;
    }
    if (widgetSettingsKey !== null) {
      setWidgetSettingsKey(null);
      return;
    }
    if (prayerSettingsKey !== null) {
      setPrayerSettingsKey(null);
      if (activeTab === 'prayer') {
        setActiveTab('home');
      }
      return;
    }
    if (firstRunPermissionsOpen) {
      setFirstRunPermissionsOpen(false);
      return;
    }
    if (firstTimeSetupOpen) {
      if (user.onboardingCompleted) {
        setFirstTimeSetupOpen(false);
      }
      return;
    }
    if (notificationsOpen) {
      setNotificationsOpen(false);
      return;
    }
    if (hasAnyModalOpen) {
      closeAllSectionModals();
      setActiveTab('home');
      return;
    }

    // 3. On Home screen with no popups: ask for exit confirmation
    setExitConfirmOpen(true);
  }, [
    exitConfirmOpen,
    azanLibraryOpen,
    widgetSettingsKey,
    prayerSettingsKey,
    activeTab,
    firstRunPermissionsOpen,
    firstTimeSetupOpen,
    user.onboardingCompleted,
    notificationsOpen,
    hasAnyModalOpen,
  ]);

  useEffect(() => {
    const onPopState = () => {
      try {
        window.history.pushState({ moazenNavGuard: true }, '');
      } catch {
        // ignore
      }
      handleBackNavigationStep();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleBackNavigationStep();
      }
    };
    const onNativeHardwareBack = () => {
      handleBackNavigationStep();
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('nativeHardwareBack', onNativeHardwareBack);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('nativeHardwareBack', onNativeHardwareBack);
    };
  }, [handleBackNavigationStep]);

  // Bottom Navigation tab changes (memoized)
  const handleTabChange = useCallback(
    (tab: TabKey) => {
      closeAllSectionModals();
      setActiveTab(tab);
      if (tab === 'quran') {
        setQuranInitialPage(lastReadPageRef.current || 1);
        setQuranInitialTab('hub');
        setQuranOpen(true);
      } else if (tab === 'prayer') {
        const u = userRef.current;
        const times = calculatePrayerTimes(
          u.city,
          new Date(),
          u.calculationMethod,
          u.asrJuristicMethod || 'standard',
          u.manualPrayerAdjustments || {},
          u.dstMode,
          u.highLatitudeRule || 'angle_based'
        );
        const nextObligatory =
          times.find(
            (p) => OBLIGATORY_PRAYER_KEYS.includes(p.key) && p.timestamp.getTime() > Date.now()
          )?.key || 'fajr';
        setPrayerSettingsKey(nextObligatory);
      } else if (tab === 'qibla') {
        setQiblaOpen(true);
      } else if (tab === 'ramadan') {
        setRamadanOpen(true);
      } else if (tab === 'settings') {
        setSettingsOpen(true);
      } else if (tab === 'profile') {
        setProfileOpen(true);
      } else if (tab === 'more') {
        setMoreSubTab('menu');
        setMoreOpen(true);
      }
    },
    [closeAllSectionModals]
  );

  const handleOpenNotifications = useCallback(() => setNotificationsOpen(true), []);
  const handleOpenSettingsFromHome = useCallback(() => {
    setActiveTab('settings');
    setSettingsOpen(true);
  }, []);
  const handleOpenProfileFromHome = useCallback(() => {
    setActiveTab('profile');
    setProfileOpen(true);
  }, []);
  const handleOpenPrayerFromCard = useCallback(() => {
    setActiveTab('prayer');
    setPrayerOpen(true);
  }, []);
  const handleOpenPrayerSettingsFromCard = useCallback((key: PrayerKey) => {
    if (key === 'sunrise' || key === 'duha') {
      setWidgetSettingsKey(key);
    } else {
      setPrayerSettingsKey(key);
    }
  }, []);

  const handleUpdateFastingTracker = useCallback((dayNumber: number, record: Partial<RamadanFastingDayRecord>) => {
    setUser((prev) => {
      const currentTracker = prev.ramadanFastingTracker || {};
      const currentDay = currentTracker[dayNumber] || {
        fasted: false,
        prayedCongregation: false,
        taraweeh: false,
        charity: false,
        quranRead: false,
      };
      return {
        ...prev,
        ramadanFastingTracker: {
          ...currentTracker,
          [dayNumber]: {
            ...currentDay,
            ...record,
          },
        },
      };
    });
  }, []);

  const handleUpdateLastReadPage = useCallback((pageNumber: number, surahName: string) => {
    setUser((prev) => {
      if (prev.lastReadPage === pageNumber && prev.lastReadSurahName === surahName) {
        return prev;
      }
      return {
        ...prev,
        lastReadPage: pageNumber,
        lastReadSurahName: surahName,
      };
    });
  }, []);


  const handleIncrementTasbih = useCallback((amount: number) => {
    userStatsTracker.recordTasbih(amount);
    setUser((prev) => ({
      ...prev,
      totalTasbihCount: prev.totalTasbihCount + amount,
    }));
  }, []);

  const handleTogglePrayerToday = useCallback((prayerKey: PrayerKey) => {
    setUser((prev) => ({
      ...prev,
      prayersToday: {
        ...prev.prayersToday,
        [prayerKey]: !prev.prayersToday?.[prayerKey],
      },
    }));
  }, []);

  const handleOpenReaderAt = useCallback((_surah: number, _ayah: number, pageNumber?: number) => {
    setQuranInitialPage(pageNumber || lastReadPageRef.current || 1);
    setQuranOpen(true);
  }, []);

  const handleStopAzanAlert = useCallback(() => {
    soundService.stopAudio();
    setActiveAzanBanner(null);
  }, []);

  const isFloatingBottomNavHidden =
    settingsOpen ||
    firstRunPermissionsOpen ||
    firstTimeSetupOpen ||
    activeTab === 'settings' ||
    quranOpen;

  return (
    <MotionConfig reducedMotion="user">
    <div className="h-screen h-[100dvh] bg-[#0E2B22] text-[#172A28] flex flex-col w-full relative overflow-hidden">
      {/* Real-Time Live Azan Notification Banner */}
      {activeAzanBanner && (
        <div className="fixed top-3 inset-x-3 max-w-xl mx-auto z-50 moazen-widget text-[#172A28] p-3 rounded-2xl shadow-2xl border border-[#C5A059]/70 flex items-center justify-between animate-bounce">
          <button
            onClick={handleStopAzanAlert}
            className="p-1.5 rounded-full hover:bg-[#104B40]/10 transition-colors text-[#104B40] cursor-pointer"
            title={getTranslation(user.language).stopBtn}
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex-1 text-right mr-2">
            <div className="flex items-center justify-end gap-1.5">
              <span className="text-xs font-black text-[#104B40] font-quran">
                {getTranslation(user.language).azanAlertTitle(activeAzanBanner.prayerName)}
              </span>
              <BellRing className="w-3.5 h-3.5 text-[#9A7732] animate-pulse" />
            </div>
            <span className="text-[10px] text-[#4B5B58] font-sans block mt-0.5">
              {getTranslation(user.language).azanAlertSub} • {activeAzanBanner.time}
            </span>
          </div>

          <button
            onClick={handleStopAzanAlert}
            className="bg-[#104B40] hover:bg-[#0D3D34] text-white text-xs font-black px-3 py-1.5 rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            {getTranslation(user.language).stopBtn}
          </button>
        </div>
      )}

      {/* Real-Time Live Iqama Notification Banner */}
      {activeIqamaBanner && (
        <div className="fixed top-3 inset-x-3 max-w-xl mx-auto z-50 moazen-widget text-[#172A28] p-3 rounded-2xl shadow-2xl border border-[#C5A059] flex items-center justify-between animate-bounce">
          <button
            onClick={() => {
              soundService.stopAudio();
              setActiveIqamaBanner(null);
            }}
            className="p-1.5 rounded-full hover:bg-[#104B40]/10 transition-colors text-[#104B40] cursor-pointer"
            title={getTranslation(user.language).closeBtn}
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex-1 text-right mr-2">
            <div className="flex items-center justify-end gap-1.5">
              <span className="text-xs font-black text-[#104B40] font-quran">
                {getTranslation(user.language).iqamaAlertTitle(activeIqamaBanner.prayerName)}
              </span>
              <BellRing className="w-3.5 h-3.5 text-[#9A7732] animate-pulse" />
            </div>
            <span className="text-[10px] text-[#4B5B58] font-sans block mt-0.5">
              {getTranslation(user.language).iqamaAlertSub}
            </span>
          </div>

          <button
            onClick={() => {
              soundService.stopAudio();
              setActiveIqamaBanner(null);
            }}
            className="bg-[#104B40] hover:bg-[#0D3D34] text-white text-xs font-black px-3 py-1.5 rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            {getTranslation(user.language).closeBtn}
          </button>
        </div>
      )}

      {/* Scrollable Main Application Content on Calm Creamy Canvas with 3D Gold-Framed Widgets */}
      <div className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden smooth-scroll-container scrollbar-none select-none w-full">
        <div className="relative min-h-full w-full flex flex-col justify-between muslim-plus-canvas">
          <div className="relative z-10 max-w-2xl mx-auto w-full flex-1 flex flex-col justify-between pt-[env(safe-area-inset-top,0px)] pb-[calc(54px+env(safe-area-inset-bottom,0px))]">
            <div className="flex-1 flex flex-col justify-between pb-0">
              {/* Top Section: New Rafeeq Banner Widget directly above PrayerCard */}
              <div className="relative w-full pb-0 shrink-0">
                <div className="relative z-10 flex flex-col">
                  <RafeeqBannerWidget
                    language={user.language}
                    onOpenSettings={handleOpenSettingsFromHome}
                    onOpenNotifications={handleOpenNotifications}
                  />

                  <PrayerCard
                    city={user.city}
                    azanVoice={user.azanVoice}
                    iqamaVoice={user.iqamaVoice}
                    calculationMethod={user.calculationMethod}
                    asrJuristicMethod={user.asrJuristicMethod}
                    manualAdjustments={user.manualPrayerAdjustments}
                    iqamaIntervals={user.iqamaIntervals}
                    dstMode={user.dstMode}
                    highLatitudeRule={user.highLatitudeRule}
                    language={user.language}
                    onOpenPrayerModal={handleOpenPrayerFromCard}
                    onOpenPrayerSettings={handleOpenPrayerSettingsFromCard}
                    onOpenFridaySettings={() => setWidgetSettingsKey('friday')}
                    onOpenCitySelector={handleOpenSettingsFromHome}
                  />
                </div>
              </div>

              <div className="px-1 sm:px-2.5 flex-1 flex flex-col justify-evenly pt-0">
                {/* Feature Grid: 8 icons by default with simple backgroundless arrow toggle on far right */}
                <FeatureGrid onSelectFeature={handleSelectFeature} language={user.language} />

                {/* Featured Quran Card: Slightly prominent */}
                <FeaturedQuranBanner
                  user={user}
                  language={user.language}
                  onOpenQuranReader={(surah, ayah, page) => {
                    setQuranInitialTab('hub');
                    handleOpenReaderAt(surah, ayah, page);
                  }}
                  onOpenSheikhTutor={() => {
                    setQuranInitialTab('sheikh');
                    setQuranOpen(true);
                  }}
                />

                {/* Daily Cards: Hadith of the day & Azkar of the day */}
                <DailyCards
                  language={user.language}
                  onOpenAzkar={() => setAzkarOpen(true)}
                  onOpenHadith={() => setHadithOpen(true)}
                />
              </div>
            </div>

            {/* Islamic Events Bar */}
            <div className="mt-0.5 mb-1.5 px-1 sm:px-2.5 shrink-0">
              <IslamicEventsBar
                language={user.language}
                onOpenEvents={() => {
                  setMoreSubTab('events');
                  setMoreOpen(true);
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Single Floating Bottom Navigation Bar (Visible across sections, hidden in Settings & Fullscreen Quran) */}
      <BottomNav
        activeTab={activeTab}
        onTabChange={handleTabChange}
        language={user.language}
        hidden={isFloatingBottomNavHidden}
      />

      {/* Complete 604-Page Madinah Mushaf Modal */}
      <MotionModalPresence isOpen={quranOpen} modalKey="quran-modal">
        <QuranModal
          isOpen={quranOpen}
          onClose={() => {
            setQuranOpen(false);
            setQuranInitialTab('hub');
            if (activeTab === 'quran') setActiveTab('home');
          }}
          initialPage={quranInitialPage}
          initialTab={quranInitialTab}
          user={user}
          onUpdateLastReadPage={handleUpdateLastReadPage}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={azkarOpen} modalKey="azkar-modal">
        <AzkarModal
          isOpen={azkarOpen}
          onClose={() => setAzkarOpen(false)}
          onIncrementTotalTasbih={handleIncrementTasbih}
          azkarSoundConfig={user.appSounds?.azkar}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={prayerOpen} modalKey="prayer-modal">
        <PrayerModal
          isOpen={prayerOpen}
          onClose={() => {
            setPrayerOpen(false);
            if (activeTab === 'prayer') setActiveTab('home');
          }}
          city={user.city}
          user={user}
          onTogglePrayerToday={handleTogglePrayerToday}
          onUpdateIqamaVoice={(voiceId) =>
            setUser((prev) => {
              const nextConfigs = { ...(prev.prayerConfigs || {}) };
              (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as PrayerKey[]).forEach((pk) => {
                if (nextConfigs[pk]) {
                  nextConfigs[pk] = { ...nextConfigs[pk]!, iqamaVoice: voiceId };
                }
              });
              return {
                ...prev,
                iqamaVoice: voiceId,
                iqamaVoiceManuallySelected: true,
                prayerConfigs: nextConfigs,
                appSounds: prev.appSounds
                  ? {
                      ...prev.appSounds,
                      otherAlerts: {
                        enabled: prev.appSounds.otherAlerts?.enabled !== false,
                        volumePercent: prev.appSounds.otherAlerts?.volumePercent ?? 85,
                        ...(prev.appSounds.otherAlerts || {}),
                        trackId: voiceId,
                      },
                    }
                  : prev.appSounds,
              };
            })
          }
          onUpdateCalculationMethod={(methodId) =>
            setUser((prev) => ({
              ...prev,
              calculationMethod: methodId,
              calculationMethodManuallySelected: true,
            }))
          }
          onOpenPrayerSettings={(key) => {
            if (key === 'sunrise' || key === 'duha') {
              setWidgetSettingsKey(key);
            } else {
              setPrayerSettingsKey(key);
            }
          }}
          onOpenAzanLibrary={() => setAzanLibraryOpen(true)}
          onOpenLocationSettings={() => {
            setPrayerOpen(false);
            setActiveTab('settings');
            setSettingsOpen(true);
          }}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={prayerSettingsKey !== null} modalKey="prayer-settings-modal" zIndexClass="z-[55]">
        <PrayerSettingsModal
          isOpen={prayerSettingsKey !== null}
          initialPrayerKey={prayerSettingsKey || 'fajr'}
          user={user}
          onOpenAzanLibrary={() => setAzanLibraryOpen(true)}
          onClose={() => {
            setPrayerSettingsKey(null);
            if (activeTab === 'prayer') {
              setActiveTab('home');
            }
          }}
          onCommitDrafts={(baselines, drafts, mode, activeKey) => {
            setUser((prev) =>
              commitPrayerDraftChanges(
                prev,
                baselines,
                drafts,
                mode,
                activeKey,
                OBLIGATORY_PRAYER_KEYS
              )
            );
          }}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={widgetSettingsKey !== null} modalKey="widget-advanced-settings-modal" zIndexClass="z-[58]">
        <WidgetAdvancedSettingsModal
          isOpen={widgetSettingsKey !== null}
          widgetKey={widgetSettingsKey || 'sunrise'}
          user={user}
          onClose={() => setWidgetSettingsKey(null)}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={qiblaOpen} modalKey="qibla-modal">
        <QiblaModal
          isOpen={qiblaOpen}
          onClose={() => {
            setQiblaOpen(false);
            if (activeTab === 'qibla') setActiveTab('home');
          }}
          city={user.city}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={hadithOpen} modalKey="hadith-modal">
        <HadithModal
          isOpen={hadithOpen}
          onClose={() => setHadithOpen(false)}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={seerahOpen} modalKey="seerah-modal">
        <SeerahModal
          isOpen={seerahOpen}
          onClose={() => setSeerahOpen(false)}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={hajjOpen} modalKey="hajj-modal">
        <HajjModal
          isOpen={hajjOpen}
          language={user.language}
          onClose={() => setHajjOpen(false)}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={masajidOpen} modalKey="masajid-modal">
        <MasajidModal
          isOpen={masajidOpen}
          onClose={() => setMasajidOpen(false)}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={duaOpen} modalKey="dua-modal">
        <DuaModal
          isOpen={duaOpen}
          onClose={() => setDuaOpen(false)}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={moreOpen} modalKey="more-modal">
        <MoreModal
          isOpen={moreOpen}
          onClose={() => {
            setMoreOpen(false);
            if (activeTab === 'more') setActiveTab('home');
          }}
          defaultSubTab={moreSubTab}
          onOpenAzanLibrary={() => {
            setMoreOpen(false);
            if (activeTab === 'more') setActiveTab('home');
            setAzanLibraryOpen(true);
          }}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={settingsOpen} modalKey="settings-modal">
        <SettingsModal
          isOpen={settingsOpen}
          onClose={() => {
            setSettingsOpen(false);
            if (activeTab === 'settings') setActiveTab('home');
          }}
          user={user}
          onOpenAzanLibrary={() => setAzanLibraryOpen(true)}
          onUpdateCity={(newCity) => {
            savePersistentLocation(newCity);
            setUser((prev) => ({
              ...prev,
              city: newCity,
              calculationMethod: prev.calculationMethodManuallySelected
                ? resolveCalculationMethodId(prev.calculationMethod)
                : resolveRecommendedMethodForCity(newCity, prev.calculationMethod),
            }));
          }}
          onUpdateCalculationMethod={(methodId) =>
            setUser((prev) => ({
              ...prev,
              calculationMethod: resolveCalculationMethodId(methodId),
              calculationMethodManuallySelected: true,
            }))
          }
          onUpdateAzanVoice={(voice) => setUser((prev) => ({ ...prev, azanVoice: voice }))}
          onUpdateFajrAzanVoice={(voice) => setUser((prev) => ({ ...prev, fajrAzanVoice: voice }))}
          onUpdateIqamaVoice={(voice) =>
            setUser((prev) => ({
              ...prev,
              iqamaVoice: voice,
              iqamaVoiceManuallySelected: true,
            }))
          }
          onToggleAutoPlayAzan={(en) => setUser((prev) => ({ ...prev, autoPlayAzan: en }))}
          onToggleSoundEnabled={(en) => setUser((prev) => ({ ...prev, soundEnabled: en }))}
          onUpdateUser={setUser}
          onOpenPrayerSettings={(key) => {
            setSettingsOpen(false);
            setActiveTab('home');
            setPrayerSettingsKey(key);
          }}
          onOpenFirstTimeSetup={() => {
            setSettingsOpen(false);
            if (activeTab === 'settings') setActiveTab('home');
            setFirstTimeSetupOpen(true);
          }}
          onLogoutReset={() => {
            soundService.stopAudio();
            resetFirstRunPermissionsState();
            resetAllFirstTimeOnboardingFlags();
            reminderScheduler.setCompletedFirstTimeSetup(false);
            setUser((prev) => ({ ...prev, onboardingCompleted: false }));
            try {
              const winBridge = window as unknown as {
                AndroidBridge?: { syncAzanDisplayConfig?: (json: string) => void };
                AndroidPrayerBridge?: { syncAzanDisplayConfig?: (json: string) => void };
              };
              const bridge = winBridge.AndroidBridge || winBridge.AndroidPrayerBridge;
              bridge?.syncAzanDisplayConfig?.(JSON.stringify({ onboardingCompleted: false }));
            } catch {
              // ignore
            }
            setSettingsOpen(false);
            setActiveTab('home');
            setFirstRunPermissionsOpen(false);
            setFirstTimeSetupOpen(true);
          }}
          onTriggerTestSmartAzanWidget={() => {
            setSettingsOpen(false);
            if (activeTab === 'settings') setActiveTab('home');
            const nowMs = Date.now();
            const iqamaDuration = (user.iqamaIntervals || DEFAULT_IQAMA_MINUTES).dhuhr || 15;
            setSmartAzanSession({
              prayerKey: 'dhuhr',
              prayerName: 'الظهر',
              azanTimeStr: new Date().toLocaleTimeString('ar-EG', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
              }),
              cityName: user.city.name,
              iqamaDurationMinutes: iqamaDuration,
              startedAtMs: nowMs,
              iqamaTargetMs: nowMs + iqamaDuration * 60 * 1000,
            });
            setSmartAzanMinimized(false);
            setSmartAzanAudioPlaying(true);
            soundService.playAzan(user.azanVoice || DEFAULT_REGULAR_AZAN_ID, false, () => {
              setSmartAzanAudioPlaying(false);
            });
          }}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={ramadanOpen} modalKey="ramadan-modal">
        <RamadanModal
          isOpen={ramadanOpen}
          onClose={() => {
            setRamadanOpen(false);
            if (activeTab === 'ramadan') setActiveTab('home');
          }}
          user={user}
          onUpdateFastingTracker={handleUpdateFastingTracker}
          onOpenQuranReader={handleOpenReaderAt}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={profileOpen} modalKey="profile-modal">
        <ProfileModal
          isOpen={profileOpen}
          onClose={() => {
            setProfileOpen(false);
            if (activeTab === 'profile') setActiveTab('home');
          }}
          user={user}
          onUpdateUserName={(name) => setUser((prev) => ({ ...prev, name }))}
          onOpenQuranReader={() => {
            setProfileOpen(false);
            handleOpenReaderAt(1, 1, user.lastReadPage || 1);
          }}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={notificationsOpen} modalKey="notifications-modal">
        <NotificationsModal
          isOpen={notificationsOpen}
          onClose={() => setNotificationsOpen(false)}
          user={user}
          onUpdateUser={setUser}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={ruqyahOpen} modalKey="ruqyah-modal">
        <RuqyahModal
          isOpen={ruqyahOpen}
          onClose={() => setRuqyahOpen(false)}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={quizOpen} modalKey="quiz-modal">
        <QuizModal
          isOpen={quizOpen}
          onClose={() => setQuizOpen(false)}
        />
      </MotionModalPresence>

      {/* Newly Added Section Modals */}
      <MotionModalPresence isOpen={tasbihOpen} modalKey="tasbih-modal">
        <TasbihModal
          isOpen={tasbihOpen}
          onClose={() => setTasbihOpen(false)}
          totalTasbihCount={user.totalTasbihCount}
          onIncrementTotalTasbih={handleIncrementTasbih}
          tasbihSoundConfig={user.appSounds?.tasbihDua}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={namesOpen} modalKey="names-modal">
        <NamesOfAllahModal
          isOpen={namesOpen}
          language={user.language}
          onClose={() => setNamesOpen(false)}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={recitationsOpen} modalKey="recitations-modal">
        <RecitationsModal
          isOpen={recitationsOpen}
          onClose={() => setRecitationsOpen(false)}
          onOpenSurahPage={(surahNum) => {
            setRecitationsOpen(false);
            handleOpenReaderAt(surahNum, 1);
          }}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={azanLibraryOpen} modalKey="azan-library-modal" zIndexClass="z-[70]">
        <AzanLibraryModal
          isOpen={azanLibraryOpen}
          onClose={() => setAzanLibraryOpen(false)}
          currentDefaultAzan={user.azanVoice}
          currentFajrAzan={user.fajrAzanVoice}
          onSelectAsDefaultAzan={(voiceId: string, forFajr: boolean) => {
            setUser((prev) => {
              const nextConfigs = { ...(prev.prayerConfigs || {}) };
              if (forFajr) {
                if (nextConfigs.fajr) {
                  nextConfigs.fajr = { ...nextConfigs.fajr, azanVoice: voiceId };
                }
                return {
                  ...prev,
                  fajrAzanVoice: voiceId,
                  prayerConfigs: nextConfigs,
                  prayerAzanVoices: { ...(prev.prayerAzanVoices || {}), fajr: voiceId },
                  appSounds: prev.appSounds
                    ? {
                        ...prev.appSounds,
                        fajrAzan: {
                          enabled: prev.appSounds.fajrAzan?.enabled !== false,
                          volumePercent: prev.appSounds.fajrAzan?.volumePercent ?? 100,
                          ...(prev.appSounds.fajrAzan || {}),
                          trackId: voiceId,
                        },
                      }
                    : prev.appSounds,
                };
              }
              (['dhuhr', 'asr', 'maghrib', 'isha'] as PrayerKey[]).forEach((pk) => {
                if (nextConfigs[pk]) {
                  nextConfigs[pk] = { ...nextConfigs[pk]!, azanVoice: voiceId };
                }
              });
              return {
                ...prev,
                azanVoice: voiceId,
                prayerConfigs: nextConfigs,
                prayerAzanVoices: {
                  ...(prev.prayerAzanVoices || {}),
                  dhuhr: voiceId,
                  asr: voiceId,
                  maghrib: voiceId,
                  isha: voiceId,
                },
                appSounds: prev.appSounds
                  ? {
                      ...prev.appSounds,
                      regularAzan: {
                        enabled: prev.appSounds.regularAzan?.enabled !== false,
                        volumePercent: prev.appSounds.regularAzan?.volumePercent ?? 100,
                        ...(prev.appSounds.regularAzan || {}),
                        trackId: voiceId,
                      },
                    }
                  : prev.appSounds,
              };
            });
          }}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={wallpapersOpen} modalKey="wallpapers-modal">
        <WallpapersModal
          isOpen={wallpapersOpen}
          onClose={() => setWallpapersOpen(false)}
        />
      </MotionModalPresence>

      <MotionModalPresence isOpen={prophetsOpen} modalKey="prophets-modal">
        <ProphetsModal
          isOpen={prophetsOpen}
          onClose={() => setProphetsOpen(false)}
        />
      </MotionModalPresence>

      {/* First-Time 4-Page Full-Screen Setup Wizard */}
      <MotionModalPresence isOpen={firstTimeSetupOpen} modalKey="first-time-setup" zIndexClass="z-[100]">
        <FirstTimeSetupModal
          isOpen={firstTimeSetupOpen}
          onComplete={() => {
            markFirstRunPermissionsSeen();
            reminderScheduler.setCompletedFirstTimeSetup(true);
            setUser((prev) => ({ ...prev, onboardingCompleted: true }));
            try {
              const winBridge = window as unknown as {
                AndroidBridge?: { syncAzanDisplayConfig?: (json: string) => void };
                AndroidPrayerBridge?: { syncAzanDisplayConfig?: (json: string) => void };
              };
              const bridge = winBridge.AndroidBridge || winBridge.AndroidPrayerBridge;
              bridge?.syncAzanDisplayConfig?.(JSON.stringify({ onboardingCompleted: true }));
            } catch {
              // ignore
            }
            setFirstTimeSetupOpen(false);
          }}
          user={user}
          onUpdateCity={(newCity) =>
            setUser((prev) => ({
              ...prev,
              city: newCity,
              calculationMethod: prev.calculationMethodManuallySelected
                ? resolveCalculationMethodId(prev.calculationMethod)
                : resolveRecommendedMethodForCity(newCity, prev.calculationMethod),
            }))
          }
          onUpdateAzanVoice={(voice) => setUser((prev) => ({ ...prev, azanVoice: voice }))}
          onToggleAutoPlayAzan={(en) => setUser((prev) => ({ ...prev, autoPlayAzan: en }))}
          onUpdateDstMode={(mode) => setUser((prev) => ({ ...prev, dstMode: mode }))}
          onUpdateLanguage={(lang) => setUser((prev) => ({ ...prev, language: lang }))}
          onUpdateUser={setUser}
        />
      </MotionModalPresence>

      {/* Dedicated Permissions Management Modal (Opened from Notification Shade reminders or Settings) */}
      <MotionModalPresence isOpen={firstRunPermissionsOpen} modalKey="permissions-modal" zIndexClass="z-[90]">
        <PermissionsModal
          isOpen={firstRunPermissionsOpen}
          isFirstRunWelcome={false}
          focusedPermissionKey={focusedPermissionKey}
          onClose={() => {
            markFirstRunPermissionsSeen();
            setFocusedPermissionKey(null);
            setFirstRunPermissionsOpen(false);
          }}
          onCompleteFirstRun={() => {
            markFirstRunPermissionsSeen();
            setFocusedPermissionKey(null);
            setFirstRunPermissionsOpen(false);
          }}
          onUpdateCity={(newCity) => {
            savePersistentLocation(newCity);
            setUser((prev) => ({
              ...prev,
              city: newCity,
              calculationMethod: prev.calculationMethodManuallySelected
                ? resolveCalculationMethodId(prev.calculationMethod)
                : resolveRecommendedMethodForCity(newCity, prev.calculationMethod),
            }))
          }}
        />
      </MotionModalPresence>

      {/* 10-Minute Pre-Prayer Floating Alert Banner with Live Countdown */}
      {approachingAlert && approachingSecondsLeft > 0 && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-md animate-fadeIn">
          <div className="moazen-widget text-[#172A28] p-3.5 rounded-2xl shadow-2xl border border-[#C5A059]/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#104B40]/10 border border-[#C5A059]/40 flex items-center justify-center text-[#9A7732] animate-pulse shrink-0">
                <BellRing className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-black text-[#104B40]">
                    اقتربت صلاة {approachingAlert.prayerName}
                  </span>
                  <span className="text-[10px] bg-[#104B40]/10 text-[#104B40] px-1.5 py-0.5 rounded-md font-sans font-bold">
                    {Math.floor(approachingSecondsLeft / 60)}:
                    {String(approachingSecondsLeft % 60).padStart(2, '0')}
                  </span>
                </div>
                <p className="text-[11px] text-[#4B5B58] line-clamp-1">
                  حان وقت الاستعداد والوضوء لصلاة {approachingAlert.prayerName} في {approachingAlert.cityName}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => {
                  setPrayerOpen(true);
                  setApproachingAlert(null);
                }}
                className="px-2.5 py-1.5 bg-[#104B40] text-white rounded-xl text-xs font-black hover:bg-[#0D3D34] transition-colors cursor-pointer"
              >
                عرض
              </button>
              <button
                onClick={() => setApproachingAlert(null)}
                className="p-1 rounded-lg text-[#4B5B58] hover:text-[#172A28] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Azan Window & Lock-Screen Azan Widget */}
      <SmartAzanIqamaWidget
        session={smartAzanSession}
        isMinimized={smartAzanMinimized}
        isAzanAudioPlaying={smartAzanAudioPlaying}
        onStopAzanAudioOnly={() => {
          soundService.stopAudio();
          setSmartAzanAudioPlaying(false);
        }}
        onMinimizeToNotification={() => {
          setSmartAzanMinimized(true);
        }}
        onRestoreFullScreen={() => {
          setSmartAzanMinimized(false);
        }}
        onDismissSession={() => {
          soundService.stopAudio();
          setSmartAzanAudioPlaying(false);
          setSmartAzanSession(null);
          setSmartAzanMinimized(false);
        }}
        onOpenPrayerAzkar={() => {
          setAzkarOpen(true);
        }}
        onOpenQuran={() => {
          setQuranInitialPage(user.lastReadPage || 1);
          setQuranInitialTab('hub');
          setQuranOpen(true);
        }}
        onOpenQibla={() => {
          setQiblaOpen(true);
        }}
      />

      {/* Floating Circular Vinyl/Turntable Recitation Player */}
      <FloatingRecitationPlayer />

      {/* Floating Circular Disk Player for Ruqyah and Asmaa Allah Al-Husna */}
      <FloatingDiskPlayer />

      {/* Home Exit Confirmation Dialog */}
      <MotionDialogPresence
        isOpen={exitConfirmOpen}
        dialogKey="exit-confirm-dialog"
        zIndexClass="z-[100]"
        onBackdropClick={() => setExitConfirmOpen(false)}
      >
        <div
          className="moazen-widget w-full rounded-3xl p-5 border-2 border-[#C5A059]/60 shadow-2xl space-y-4"
          dir={user.language === 'en' ? 'ltr' : 'rtl'}
        >
          <div className="text-center space-y-1.5">
            <h3 className="text-base font-black text-[#104B40] font-cairo">
              {user.language === 'en' ? 'Exit Rafeeq Al-Muslim' : 'الخروج من تطبيق رفيق المسلم'}
            </h3>
            <p className="text-xs text-[#4B5B58] font-semibold">
              {user.language === 'en'
                ? 'Do you want to exit Rafeeq Al-Muslim?'
                : 'هل تريد الخروج من تطبيق رفيق المسلم؟'}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setExitConfirmOpen(false)}
              className="flex-1 py-2.5 rounded-xl bg-[#104B40] hover:bg-[#0B3D35] text-white text-xs font-bold cursor-pointer transition-colors"
            >
              {user.language === 'en' ? 'Stay in App' : 'البقاء في التطبيق'}
            </button>
            <button
              type="button"
              onClick={() => {
                setExitConfirmOpen(false);
                try {
                  const winBridge = window as unknown as {
                    AndroidPrayerBridge?: { finishApp?: () => void };
                  };
                  if (typeof winBridge.AndroidPrayerBridge?.finishApp === 'function') {
                    winBridge.AndroidPrayerBridge.finishApp();
                  } else {
                    window.history.back();
                  }
                } catch {
                  // ignore
                }
              }}
              className="flex-1 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer transition-colors"
            >
              {user.language === 'en' ? 'Yes, Exit' : 'نعم، خروج'}
            </button>
          </div>
        </div>
      </MotionDialogPresence>

      {/* Cream Animated Pulse Splash Intro Overlay */}
      {showSplashIntro && (
        <div
          className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-[#FBF4DF] select-none transition-opacity duration-300"
          dir={user.language === 'en' ? 'ltr' : 'rtl'}
        >
          <div
            aria-hidden="true"
            className="absolute w-72 h-72 rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(212,175,55,0.28) 0%, rgba(212,175,55,0.08) 45%, transparent 72%)',
            }}
          />
          <div className="relative z-10 flex flex-col items-center gap-3 animate-rafeeq-splash px-6">
            <div className="w-40 h-40 sm:w-44 sm:h-44 rounded-[32px] p-[3px] shadow-[0_18px_40px_rgba(110,78,18,0.22)] bg-gradient-to-br from-[#FFF3BF] via-[#D9B14A] to-[#9B711C]">
              <img
                src="/assets/icons/rafeeq-icon-512.png"
                alt="رفيق المسلم"
                className="w-full h-full object-cover rounded-[29px] bg-[#FAF1D4]"
              />
            </div>
            <p className="text-sm font-bold text-[#104B40] font-cairo tracking-wide">
              {user.language === 'en' ? 'Your Islamic Prayer & Quran Companion' : 'مؤذنك الإسلامي .. رفيقك في طريق الإيمان'}
            </p>
          </div>
        </div>
      )}
    </div>
    </MotionConfig>
  );
}
