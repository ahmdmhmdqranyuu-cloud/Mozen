import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  CircleAlert,
  RefreshCw,
  Check,
  Languages,
  ChevronUp,
  ChevronDown,
  MapPin,
  Globe,
  Compass,
  SlidersVertical,
  Volume2,
  VolumeX,
  Square,
  Play,
  BellRing,
  Moon,
  Smartphone,
  Layers,
  Sparkles,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import {
  AppSoundSectionKey,
  CityLocation,
  DstMode,
  PrayerConfig,
  PrayerKey,
  SectionAudioConfig,
  UserProfile,
} from '../../types';
import {
  FirstTimeExtendedSettings,
  ManagedPermissionKey,
  PermissionStateMap,
  getExtendedSetupSettings,
  getSavedPermissionsState,
  saveExtendedSetupSettings,
  verifyAllPermissionsStatus,
  requestOrOpenSpecificPermission,
} from '../../utils/androidPermissionsManager';
import {
  CITIES_LIST,
  CALCULATION_METHODS,
  getSavedDstMode,
  setSavedDstMode,
  resolveCalculationMethodId,
} from '../../utils/prayerTimes';
import {
  getPrayerConfig,
  saveStoredPrayerConfigs,
} from '../../utils/prayerSettings';
import {
  WorldCity,
  savePersistentLocation,
  getWorldCountries,
  getWorldRegionsForCountry,
  searchWorldCities,
  searchGlobalLocationsOnline,
} from '../../data/worldCitiesData';
import { EGYPT_GOVERNORATES_DATA } from '../../data/egyptLocationsData';
import {
  AppLanguage,
  SUPPORTED_LANGUAGES,
  getSavedLanguage,
  setSavedLanguage,
  getTranslation,
  getLanguageDirection,
} from '../../utils/i18n';
import {
  soundService,
  DUHA_AUDIO_FILE,
  FAJR_AZAN_VOICES,
  AZAN_VOICES,
  PRE_PRAYER_AUDIO_OPTIONS,
  SALAWAT_AUDIO_OPTIONS,
  MORNING_AZKAR_AUDIO_OPTIONS,
  EVENING_AZKAR_AUDIO_OPTIONS,
  QURAN_RECITERS,
  IQAMA_VOICES,
} from '../../utils/audioPlayer';
import { reminderScheduler } from '../../utils/reminderScheduler';
import { markFirstRunPermissionsSeen } from './PermissionsModal';
import { setSmartAzanWidgetEnabled } from './SmartAzanIqamaWidget';

interface FirstTimeSetupModalProps {
  isOpen: boolean;
  onComplete: () => void;
  user: UserProfile;
  onUpdateCity?: (city: CityLocation) => void;
  onUpdateAzanVoice?: (voice: string) => void;
  onToggleAutoPlayAzan?: (enabled: boolean) => void;
  onUpdateDstMode?: (mode: DstMode) => void;
  onUpdateLanguage?: (lang: AppLanguage) => void;
  onUpdateUser?: React.Dispatch<React.SetStateAction<UserProfile>>;
}

interface PermissionCardConfig {
  permKey: ManagedPermissionKey;
  title: string;
  benefitExplanation: string;
  grantButtonText: string;
  isLoading?: boolean;
}

export const FirstTimeSetupModal: React.FC<FirstTimeSetupModalProps> = ({
  isOpen,
  onComplete,
  user,
  onUpdateCity,
  onToggleAutoPlayAzan,
  onUpdateDstMode,
  onUpdateLanguage,
  onUpdateUser,
}) => {
  const [step, setStep] = useState<number>(1);
  const [settings, setSettings] = useState<FirstTimeExtendedSettings>(() =>
    getExtendedSetupSettings()
  );
  const [permStatus, setPermStatus] = useState<PermissionStateMap>(() =>
    getSavedPermissionsState()
  );
  const [attemptedPerm, setAttemptedPerm] = useState<
    Partial<Record<ManagedPermissionKey, boolean>>
  >({});
  const [skippedPerm, setSkippedPerm] = useState<
    Partial<Record<ManagedPermissionKey, boolean>>
  >({});
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [privacyError, setPrivacyError] = useState(false);
  const [showPrivacyDetails, setShowPrivacyDetails] = useState(false);
  const [showLangSelector, setShowLangSelector] = useState(false);
  const [showManualCityPicker, setShowManualCityPicker] = useState(false);
  const [cityPickerTab, setCityPickerTab] = useState<'egypt' | 'world'>('egypt');
  const [selectedEgyptGovId, setSelectedEgyptGovId] = useState('gov_cairo');
  const [egyptSearchQuery, setEgyptSearchQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState<CityLocation>(
    () => user?.city || CITIES_LIST[0]
  );
  const [selectedMethod, setSelectedMethod] = useState<string>(() =>
    resolveCalculationMethodId(
      user?.calculationMethod || user?.city?.recommendedMethod || 'egypt'
    )
  );
  const [manualMethodLocked, setManualMethodLocked] = useState<boolean>(
    () => !!user?.calculationMethodManuallySelected
  );
  const [soundConfigs, setSoundConfigs] = useState<
    Record<AppSoundSectionKey, SectionAudioConfig>
  >(() => ({
    fajrAzan: user?.appSounds?.fajrAzan || {
      enabled: true,
      trackId: user?.fajrAzanVoice || 'abdulbasit_fajr',
      volumePercent: 100,
    },
    regularAzan: user?.appSounds?.regularAzan || {
      enabled: true,
      trackId: user?.azanVoice || 'makkah',
      volumePercent: 100,
    },
    prePrayer: user?.appSounds?.prePrayer || {
      enabled: user?.prePrayerReminderEnabled !== false,
      trackId: 'pre_prayer_15m',
      volumePercent: 90,
    },
    azkar: user?.appSounds?.azkar || {
      enabled: true,
      trackId: 'azkar_sabah_1',
      secondaryTrackId: 'azkar_massa_1',
      volumePercent: 100,
    },
    tasbihDua: user?.appSounds?.tasbihDua || {
      enabled: true,
      trackId: 'salawat_1',
      volumePercent: 85,
    },
    quran: user?.appSounds?.quran || {
      enabled: true,
      trackId: 'alafasy',
      volumePercent: 100,
    },
    otherAlerts: user?.appSounds?.otherAlerts || {
      enabled: user?.iqamaEnabled !== false,
      trackId: user?.iqamaVoice || 'iqama_1',
      secondaryTrackId: 'salawat_1',
      volumePercent: 85,
    },
  }));
  const [previewingSection, setPreviewingSection] =
    useState<AppSoundSectionKey | null>(null);
  const [selectedDst] = useState<DstMode>(
    () => user?.dstMode || getSavedDstMode()
  );
  const [selectedLanguage, setSelectedLanguage] = useState<AppLanguage>(
    () => (user?.language as AppLanguage) || getSavedLanguage()
  );

  const t = getTranslation(selectedLanguage);
  const dir = getLanguageDirection(selectedLanguage);

  const [worldCountryFilter, setWorldCountryFilter] = useState('');
  const [worldRegionFilter, setWorldRegionFilter] = useState('');
  const [worldSearchQuery, setWorldSearchQuery] = useState('');
  const [onlineResults, setOnlineResults] = useState<WorldCity[]>([]);
  const [isSearchingOnline, setIsSearchingOnline] = useState(false);
  const [isDetectingGps, setIsDetectingGps] = useState(false);

  const worldCountries = useMemo(() => getWorldCountries(), [onlineResults]);
  const worldRegions = useMemo(
    () => (worldCountryFilter ? getWorldRegionsForCountry(worldCountryFilter) : []),
    [worldCountryFilter, onlineResults]
  );
  const filteredWorldCities = useMemo(
    () =>
      searchWorldCities(
        worldSearchQuery,
        worldCountryFilter || undefined,
        worldRegionFilter || undefined
      ),
    [worldSearchQuery, worldCountryFilter, worldRegionFilter, onlineResults]
  );
  const activeEgyptGov = useMemo(
    () =>
      EGYPT_GOVERNORATES_DATA.find((g) => g.id === selectedEgyptGovId) ||
      EGYPT_GOVERNORATES_DATA[0],
    [selectedEgyptGovId]
  );
  const filteredEgyptLocations = useMemo(() => {
    const q = egyptSearchQuery.trim().toLowerCase();
    if (!q) return activeEgyptGov.locations;
    return EGYPT_GOVERNORATES_DATA.flatMap((g) => g.locations).filter(
      (loc) =>
        loc.name.toLowerCase().includes(q) ||
        loc.nameEn.toLowerCase().includes(q) ||
        loc.governorate.toLowerCase().includes(q)
    );
  }, [egyptSearchQuery, activeEgyptGov]);

  const refreshPermissions = useCallback(async () => {
    const updated = await verifyAllPermissionsStatus();
    setPermStatus(updated);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    refreshPermissions();

    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        refreshPermissions();
        setToastMsg('تم التحقق تلقائياً من حالة الأذونات بعد العودة إلى التطبيق ✓');
        setTimeout(() => setToastMsg(null), 3200);
      }
    };

    window.addEventListener('focus', handleResume);
    window.addEventListener('pageshow', handleResume);
    window.addEventListener('androidPermissionsResume', handleResume);
    document.addEventListener('visibilitychange', handleResume);

    return () => {
      window.removeEventListener('focus', handleResume);
      window.removeEventListener('pageshow', handleResume);
      window.removeEventListener('androidPermissionsResume', handleResume);
      document.removeEventListener('visibilitychange', handleResume);
    };
  }, [isOpen, refreshPermissions]);

  if (!isOpen) return null;

  const updateSettings = (
    updater: (prev: FirstTimeExtendedSettings) => FirstTimeExtendedSettings
  ) => {
    setSettings((prev) => saveExtendedSetupSettings(updater(prev)));
  };

  const handlePermissionAction = async (permKey: ManagedPermissionKey) => {
    if (permKey === 'location') setIsDetectingGps(true);
    setAttemptedPerm((prev) => ({ ...prev, [permKey]: true }));
    setSkippedPerm((prev) => ({ ...prev, [permKey]: false }));

    const result = await requestOrOpenSpecificPermission(permKey, {
      onLocationDetected: (city) => {
        setSelectedCity(city);
        savePersistentLocation(city);
        onUpdateCity?.(city);
        if (!manualMethodLocked && city.recommendedMethod) {
          setSelectedMethod(resolveCalculationMethodId(city.recommendedMethod));
        }
      },
    });

    if (permKey === 'location') setIsDetectingGps(false);
    const updated = await verifyAllPermissionsStatus();
    setPermStatus(updated);

    if (result.message) {
      setToastMsg(result.message);
      setTimeout(() => setToastMsg(null), 4000);
    }
  };

  const handleSelectManualCity = (city: CityLocation) => {
    setSelectedCity(city);
    savePersistentLocation(city);
    onUpdateCity?.(city);
    if (!manualMethodLocked && city.recommendedMethod) {
      setSelectedMethod(resolveCalculationMethodId(city.recommendedMethod));
    }
    setToastMsg(`تم اختيار وحفظ الموقع يدوياً: ${city.name} (${city.country}) ✓`);
    setTimeout(() => setToastMsg(null), 2800);
  };

  const handleOnlineCitySearch = async () => {
    const q = worldSearchQuery.trim();
    if (q.length < 2) return;
    setIsSearchingOnline(true);
    const countryCode = worldCountries.find(
      (c) => c.country === worldCountryFilter
    )?.countryCode;
    const results = await searchGlobalLocationsOnline(q, countryCode);
    setIsSearchingOnline(false);
    setOnlineResults(results);
    if (results.length > 0) {
      setToastMsg(
        `✓ تم العثور على ${results.length} موقع عالمي وحفظها للاستخدام دون إنترنت`
      );
      setTimeout(() => setToastMsg(null), 2800);
    }
  };

  const handleSelectLanguage = (langCode: AppLanguage) => {
    setSelectedLanguage(langCode);
    setSavedLanguage(langCode);
    onUpdateLanguage?.(langCode);
    const info = SUPPORTED_LANGUAGES.find((l) => l.code === langCode);
    setToastMsg(`تم حفظ لغة التطبيق: ${info?.nativeName || langCode} ✓`);
    setTimeout(() => setToastMsg(null), 2500);
  };

  const updateSoundSection = (
    key: AppSoundSectionKey,
    patch: Partial<SectionAudioConfig>
  ) => {
    setSoundConfigs((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
  };

  const handlePreviewSound = (key: AppSoundSectionKey) => {
    if (previewingSection === key) {
      soundService.stopAudio();
      setPreviewingSection(null);
      return;
    }
    soundService.stopAudio();
    const cfg = soundConfigs[key];
    const volume = Math.max(10, cfg.volumePercent);
    setPreviewingSection(key);
    const onDone = () => setPreviewingSection(null);

    if (key === 'fajrAzan') {
      soundService.playAzan(cfg.trackId, true, onDone, onDone, volume, 18000);
    } else if (key === 'regularAzan') {
      soundService.playAzan(cfg.trackId, false, onDone, onDone, volume, 18000);
    } else if (key === 'prePrayer') {
      soundService.playPrePrayerAlert(onDone, onDone, cfg.trackId, volume);
    } else if (key === 'azkar') {
      soundService.playAzkarSabah(cfg.trackId, onDone, volume);
    } else if (key === 'tasbihDua') {
      soundService.playSalawat(cfg.trackId, onDone, volume);
    } else if (key === 'quran') {
      soundService.playTrack(
        DUHA_AUDIO_FILE,
        'quran_preview',
        'recitation',
        onDone,
        onDone,
        volume,
        { forceUserAction: true }
      );
    } else {
      soundService.playIqama(cfg.trackId, onDone, onDone, volume);
    }
  };

  const applyAllSettings = (markCompleted: boolean) => {
    soundService.stopAudio();
    setPreviewingSection(null);
    setSavedDstMode(selectedDst);
    setSavedLanguage(selectedLanguage);
    setSmartAzanWidgetEnabled(settings.landscapeAzanScreenEnabled);
    savePersistentLocation(selectedCity);
    onUpdateCity?.(selectedCity);
    onToggleAutoPlayAzan?.(settings.azanNotificationsEnabled);
    onUpdateDstMode?.(selectedDst);
    onUpdateLanguage?.(selectedLanguage);

    reminderScheduler.updateSettings((prev) => ({
      ...prev,
      azkarVolumePercent: soundConfigs.azkar.volumePercent,
      prePrayerAlert: {
        ...prev.prePrayerAlert,
        enabled: soundConfigs.prePrayer.enabled,
        audioFile: soundConfigs.prePrayer.trackId,
      },
      morningAzkar: {
        ...prev.morningAzkar,
        enabled: soundConfigs.azkar.enabled,
        audioFile: soundConfigs.azkar.trackId,
        volumePercent: soundConfigs.azkar.volumePercent,
      },
      eveningAzkar: {
        ...prev.eveningAzkar,
        enabled: soundConfigs.azkar.enabled,
        audioFile: soundConfigs.azkar.secondaryTrackId || 'azkar_massa_1',
        volumePercent: soundConfigs.azkar.volumePercent,
      },
      salawat: {
        ...prev.salawat,
        enabled: soundConfigs.otherAlerts.enabled,
        audioFile: soundConfigs.otherAlerts.secondaryTrackId || 'salawat_1',
        volumePercent: soundConfigs.otherAlerts.volumePercent,
      },
    }));

    if (onUpdateUser) {
      onUpdateUser((prev) => {
        const nextPrayerConfigs: Partial<Record<PrayerKey, PrayerConfig>> = {
          ...(prev.prayerConfigs || {}),
        };
        const obligatoryKeys: PrayerKey[] = [
          'fajr',
          'dhuhr',
          'asr',
          'maghrib',
          'isha',
        ];

        obligatoryKeys.forEach((pKey) => {
          const base = getPrayerConfig(prev, pKey);
          const sec =
            pKey === 'fajr' ? soundConfigs.fajrAzan : soundConfigs.regularAzan;
          nextPrayerConfigs[pKey] = {
            ...base,
            soundEnabled: settings.prayerAlerts[pKey] && sec.enabled,
            azanVoice: sec.trackId,
            volumePercent: sec.volumePercent,
            preAlertEnabled: soundConfigs.prePrayer.enabled,
            preAlertVoice: soundConfigs.prePrayer.trackId,
            iqamaVoice: soundConfigs.otherAlerts.enabled
              ? soundConfigs.otherAlerts.trackId
              : 'none',
          };
        });

        saveStoredPrayerConfigs(nextPrayerConfigs);

        return {
          ...prev,
          city: selectedCity,
          calculationMethod: selectedMethod,
          calculationMethodManuallySelected:
            manualMethodLocked || markCompleted
              ? true
              : prev.calculationMethodManuallySelected,
          language: selectedLanguage,
          dstMode: selectedDst,
          fajrAzanVoice: soundConfigs.fajrAzan.trackId,
          azanVoice: soundConfigs.regularAzan.trackId,
          iqamaVoice: soundConfigs.otherAlerts.trackId,
          iqamaEnabled: soundConfigs.otherAlerts.enabled,
          iqamaSoundEnabled: soundConfigs.otherAlerts.enabled,
          prePrayerReminderEnabled: soundConfigs.prePrayer.enabled,
          soundEnabled:
            soundConfigs.fajrAzan.enabled || soundConfigs.regularAzan.enabled,
          autoPlayAzan:
            settings.azanNotificationsEnabled &&
            (soundConfigs.fajrAzan.enabled || soundConfigs.regularAzan.enabled),
          prayerNotificationsEnabled: settings.azanNotificationsEnabled,
          appSounds: soundConfigs,
          prayerConfigs: nextPrayerConfigs,
          prayerAzanEnabled: {
            fajr: settings.prayerAlerts.fajr && soundConfigs.fajrAzan.enabled,
            sunrise: settings.prayerAlerts.sunrise,
            duha: settings.prayerAlerts.duha,
            dhuhr:
              settings.prayerAlerts.dhuhr && soundConfigs.regularAzan.enabled,
            asr: settings.prayerAlerts.asr && soundConfigs.regularAzan.enabled,
            maghrib:
              settings.prayerAlerts.maghrib && soundConfigs.regularAzan.enabled,
            isha: settings.prayerAlerts.isha && soundConfigs.regularAzan.enabled,
          },
          onboardingCompleted: markCompleted ? true : prev.onboardingCompleted,
        };
      });
    }

    if (markCompleted) {
      markFirstRunPermissionsSeen();
      reminderScheduler.setCompletedFirstTimeSetup(true);
    }
  };

  const handleNext = () => {
    if (step === 1 && !settings.privacyPolicyAccepted) {
      setPrivacyError(true);
      setToastMsg('يرجى وضع علامة صح للموافقة على سياسة الخصوصية للمتابعة.');
      return;
    }
    setPrivacyError(false);
    applyAllSettings(false);
    if (step < 6) {
      setStep((prev) => prev + 1);
    } else {
      applyAllSettings(true);
      onComplete();
    }
  };

  const handleSkip = () => {
    if (step === 1 && !settings.privacyPolicyAccepted) {
      setPrivacyError(true);
      setToastMsg(
        'الموافقة على سياسة الخصوصية مطلوبة في الصفحة الأولى قبل المتابعة.'
      );
      return;
    }
    setPrivacyError(false);
    applyAllSettings(step === 6);
    if (step < 6) {
      setStep((prev) => prev + 1);
    } else {
      onComplete();
    }
  };

  const handleFinish = () => {
    if (settings.privacyPolicyAccepted) {
      applyAllSettings(true);
      onComplete();
    } else {
      setStep(1);
      setPrivacyError(true);
    }
  };

  const isArOrUr = selectedLanguage === 'ar' || selectedLanguage === 'ur';

  const stepHeaders: Record<
    number,
    { title: string; subtitle: string; tab: string }
  > = {
    1: {
      title: `${t.setupStep} 1: ${
        isArOrUr ? 'الموقع وطريقة الحساب' : 'Location & Calc Method'
      }`,
      subtitle: isArOrUr
        ? 'حدّد مدينتك والجهة الفلكية لبلدك'
        : 'Choose your city and official prayer calculation method',
      tab: isArOrUr ? 'الموقع والحساب' : 'Location',
    },
    2: {
      title: `${t.setupStep} 2: ${
        isArOrUr ? 'أصوات التطبيق المستقلة (7 أقسام)' : '7-Section App Sounds'
      }`,
      subtitle: isArOrUr
        ? 'خصص واستمع واضبط مستوى الصوت لكل قسم بشكل مستقل'
        : 'Customize, preview & set volume independently for all 7 sections',
      tab: isArOrUr ? 'الأصوات الـ7' : '7 Sounds',
    },
    3: {
      title: `${t.setupStep} 3: ${t.setupStep2Title}`,
      subtitle: t.setupStep2Sub,
      tab: t.setupStep2Tab,
    },
    4: {
      title: `${t.setupStep} 4: ${t.setupStep3Title}`,
      subtitle: t.setupStep3Sub,
      tab: t.setupStep3Tab,
    },
    5: {
      title: `${t.setupStep} 5: ${t.setupStep4Title}`,
      subtitle: t.setupStep4Sub,
      tab: t.setupStep4Tab,
    },
    6: {
      title: `${t.setupStep} 6: ${t.setupStep5Title}`,
      subtitle: t.setupStep5Sub,
      tab: t.setupStep5Tab,
    },
  };

  const renderPermissionCard = (config: PermissionCardConfig) => {
    const granted = permStatus[config.permKey];
    const attempted = attemptedPerm[config.permKey];
    const skipped = skippedPerm[config.permKey];

    return (
      <div className="moazen-widget rounded-2xl p-4 border border-gray-200/80 shadow-xs space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#104B40] shrink-0" />
            <h4 className="text-xs sm:text-sm font-black text-[#172A28]">
              {config.title}
            </h4>
          </div>

          {granted ? (
            <span className="inline-flex items-center gap-1 text-xs font-black text-emerald-800 bg-emerald-50 border border-emerald-300 px-3 py-1 rounded-full shrink-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{t.setupActivated}</span>
            </span>
          ) : skipped ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-600 bg-gray-100 px-2.5 py-1 rounded-full shrink-0">
              <span>{t.setupSkipped}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full shrink-0">
              <CircleAlert className="w-3.5 h-3.5 text-amber-600" />
              <span>{t.setupPending}</span>
            </span>
          )}
        </div>

        <div className="moazen-widget rounded-xl p-3 border border-gray-200/60 text-xs text-gray-700 leading-relaxed">
          <strong className="text-[#104B40] block mb-0.5">
            {t.setupBenefitWhy}
          </strong>
          {config.benefitExplanation}
        </div>

        {granted ? (
          <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-2.5 flex items-center justify-between text-xs font-bold text-emerald-900">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{t.setupGrantedSuccess}</span>
            </span>
            <button
              type="button"
              onClick={() => handlePermissionAction(config.permKey)}
              className="text-[11px] text-[#104B40] underline cursor-pointer"
            >
              {t.setupRefresh}
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={config.isLoading}
                onClick={() => handlePermissionAction(config.permKey)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#104B40] hover:bg-[#0B3D35] text-white text-xs font-black flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer disabled:opacity-50"
              >
                {config.isLoading ? (
                  <RefreshCw className="w-4 h-4 animate-spin text-[#C5A059]" />
                ) : (
                  <Check className="w-4 h-4 text-[#C5A059]" />
                )}
                <span>
                  {attempted
                    ? `${t.setupRetry} (${config.grantButtonText})`
                    : config.grantButtonText}
                </span>
              </button>

              {attempted && (
                <button
                  type="button"
                  onClick={() =>
                    setSkippedPerm((prev) => ({ ...prev, [config.permKey]: true }))
                  }
                  className="py-2.5 px-3.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold cursor-pointer shrink-0"
                >
                  {t.setupSkip}
                </button>
              )}
            </div>

            {attempted && !granted && (
              <p className="text-[11px] text-amber-800 bg-amber-50/70 border border-amber-200/70 rounded-lg px-2.5 py-1.5">
                {selectedLanguage === 'ar'
                  ? 'لم يتم رصد تفعيل الإذن بعد. يمكنك الضغط على «إعادة المحاولة» للانتقال مباشرة إلى صفحة الإذن، أو الضغط على «تخطي» والمتابعة.'
                  : 'Permission activation not detected yet. Tap "Retry" to open settings directly or "Skip" to proceed.'}
              </p>
            )}
          </div>
        )}
      </div>
    );
  };

  const currentLangInfo =
    SUPPORTED_LANGUAGES.find((l) => l.code === selectedLanguage) ||
    SUPPORTED_LANGUAGES[0];

  const soundSections: Array<{
    key: AppSoundSectionKey;
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
    options: Array<{ id: string; label: string }>;
  }> = [
    {
      key: 'fajrAzan',
      titleAr: '1. أذان الفجر المستقل',
      titleEn: '1. Fajr Azan (Independent)',
      descAr: 'صوت أذان الفجر («الصلاة خير من النوم»)',
      descEn: 'Dedicated Fajr call to prayer',
      options: FAJR_AZAN_VOICES.map((v) => ({ id: v.id, label: v.name })),
    },
    {
      key: 'regularAzan',
      titleAr: '2. أذان باقي الصلوات (الظهر، العصر، المغرب، العشاء)',
      titleEn: '2. Regular Prayers Azan',
      descAr: 'صوت المؤذن للصلوات الأربع',
      descEn: 'Dhuhr, Asr, Maghrib & Isha Azan voice',
      options: AZAN_VOICES.filter((v) => !v.isFajrOnly).map((v) => ({
        id: v.id,
        label: v.name,
      })),
    },
    {
      key: 'prePrayer',
      titleAr: '3. تنبيه ما قبل الصلاة',
      titleEn: '3. Pre-Prayer Reminder',
      descAr: 'التنبيه قبل دخول وقت الصلاة بـ 15 دقيقة',
      descEn: 'Alert played 15 minutes before prayer',
      options: [
        ...PRE_PRAYER_AUDIO_OPTIONS.map((v) => ({ id: v.id, label: v.title })),
        ...SALAWAT_AUDIO_OPTIONS.map((v) => ({ id: v.id, label: v.title })),
      ],
    },
    {
      key: 'azkar',
      titleAr: '4. أذكار الصباح والمساء',
      titleEn: '4. Morning & Evening Azkar',
      descAr: 'تنبيهات وتلاوة أذكار الصباح والمساء',
      descEn: 'Morning & Evening Azkar audio',
      options: [
        ...MORNING_AZKAR_AUDIO_OPTIONS.map((v) => ({ id: v.id, label: v.title })),
        ...EVENING_AZKAR_AUDIO_OPTIONS.map((v) => ({ id: v.id, label: v.title })),
      ],
    },
    {
      key: 'tasbihDua',
      titleAr: '5. أصوات السبحة والأدعية',
      titleEn: '5. Tasbih & Duas Sounds',
      descAr: 'مؤثر نقر السبحة وصوت الدعاء',
      descEn: 'Tasbih haptic/click & Dua audio',
      options: SALAWAT_AUDIO_OPTIONS.map((v) => ({ id: v.id, label: v.title })),
    },
    {
      key: 'quran',
      titleAr: '6. القرآن الكريم والتلاوات',
      titleEn: '6. Holy Quran & Recitations',
      descAr: 'القارئ الافتراضي ومستوى صوت التلاوة',
      descEn: 'Default reciter & recitation volume',
      options: QURAN_RECITERS.map((v) => ({ id: v.id, label: v.name })),
    },
    {
      key: 'otherAlerts',
      titleAr: '7. باقي التنبيهات (الإقامة والصلاة على النبي ﷺ)',
      titleEn: '7. Other Alerts (Iqama & Salawat)',
      descAr: 'أصوات الإقامة والتذكير بالصلاة على النبي ﷺ',
      descEn: 'Iqama & periodic Salawat reminder sounds',
      options: [
        ...IQAMA_VOICES.map((v) => ({ id: v.id, label: v.name })),
        ...SALAWAT_AUDIO_OPTIONS.map((v) => ({
          id: v.id,
          label: `الصلاة على النبي: ${v.title}`,
        })),
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[100] w-screen h-[100dvh] muslim-plus-canvas flex flex-col select-none animate-fadeIn overflow-hidden"
      dir={dir}
    >
      <div className="w-full h-full max-w-2xl mx-auto flex flex-col muslim-plus-canvas overflow-hidden">
        <div className="bg-[#FFFDF7]/95 text-[#172A28] px-4 pt-5 pb-3.5 shrink-0 shadow-xs border-b-2 border-[#C59B3F]/45">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#104B40] to-[#0B3D35] text-[#E6C56F] border border-[#C59B3F] flex items-center justify-center font-black text-sm shadow-xs shrink-0">
                {step}/6
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-black font-cairo text-[#104B40]">
                  {stepHeaders[step].title}
                </h2>
                <p className="text-[11px] text-[#5B5342] mt-0.5">
                  {stepHeaders[step].subtitle}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSkip}
              className="moazen-widget text-xs text-[#104B40] px-3.5 min-h-[44px] rounded-xl transition-all cursor-pointer font-bold shrink-0"
            >
              {t.setupSkip}
            </button>
          </div>

          <div className="grid grid-cols-6 gap-1.5 mt-3 pt-2.5 border-t border-[#E6D5AA]">
            {[1, 2, 3, 4, 5, 6].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  if (s > 1 && !settings.privacyPolicyAccepted) {
                    setPrivacyError(true);
                    setToastMsg(
                      selectedLanguage === 'ar'
                        ? 'يرجى الموافقة على سياسة الخصوصية في الصفحة الأولى أولاً'
                        : 'Please accept the privacy policy on the first page first'
                    );
                  } else {
                    setStep(s);
                  }
                }}
                className="space-y-1 text-start cursor-pointer"
              >
                <div
                  className={`h-2 rounded-full transition-all ${
                    s < step
                      ? 'bg-[#104B40]'
                      : s === step
                      ? 'bg-[#C59B3F]'
                      : 'bg-[#E6D5AA]/60'
                  }`}
                />
                <span
                  className={`text-[9.5px] font-bold block truncate ${
                    s === step ? 'text-[#104B40]' : 'text-[#7A6A47]'
                  }`}
                >
                  {stepHeaders[s].tab}
                </span>
              </button>
            ))}
          </div>
        </div>

        {toastMsg && (
          <div className="bg-[#104B40] text-white text-xs font-bold py-2 px-4 text-center shrink-0 animate-fadeIn">
            {toastMsg}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-right">
          {step === 1 && (
            <div className="space-y-3.5">
              <div className="moazen-widget rounded-2xl p-4 border border-gray-100 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 text-[#9A7732] flex items-center justify-center">
                      <Languages className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-xs sm:text-sm font-black text-[#172A28]">
                        {t.setupAppLanguage}
                      </h3>
                      <span className="text-[11px] text-gray-500">
                        {t.setupCurrentLang}: {currentLangInfo.flag}{' '}
                        {currentLangInfo.nativeName}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowLangSelector((prev) => !prev)}
                    className="px-3.5 py-2 rounded-xl bg-[#104B40] hover:bg-[#0B3D35] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <span>{t.setupChooseLangBtn}</span>
                    {showLangSelector ? (
                      <ChevronUp className="w-4 h-4 text-[#C5A059]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#C5A059]" />
                    )}
                  </button>
                </div>

                {showLangSelector && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-gray-100 animate-fadeIn">
                    {SUPPORTED_LANGUAGES.map((langOption) => {
                      const isActive = selectedLanguage === langOption.code;
                      return (
                        <button
                          key={langOption.code}
                          type="button"
                          onClick={() => handleSelectLanguage(langOption.code)}
                          className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between cursor-pointer transition-all ${
                            isActive
                              ? 'bg-[#ebf5f1] border-[#104B40] text-[#104B40]'
                              : 'bg-[#FAF9F5] border-gray-200 text-gray-700 hover:bg-gray-100'
                          }`}
                        >
                          <span>
                            {langOption.flag} {langOption.nativeName}
                          </span>
                          {isActive && (
                            <Check className="w-3.5 h-3.5 text-[#104B40]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="moazen-widget rounded-2xl p-4 border border-gray-100 shadow-xs space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#104B40] flex items-center justify-center">
                      <MapPin className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[10px] text-gray-500 font-bold block">
                        {t.setupCurrentLocationSelected}:
                      </span>
                      <h3 className="text-sm font-black text-[#172A28]">
                        {selectedCity.name} — {selectedCity.country}
                      </h3>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowManualCityPicker((prev) => !prev)}
                    className="px-3.5 py-2 rounded-xl bg-[#C5A059] hover:bg-[#B08D46] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs shrink-0"
                  >
                    <Globe className="w-4 h-4" />
                    <span>{t.setupManualLocationBtn}</span>
                    {showManualCityPicker ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {showManualCityPicker && (
                  <div className="pt-3 border-t border-gray-100 space-y-3 animate-fadeIn">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setCityPickerTab('egypt')}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                          cityPickerTab === 'egypt'
                            ? 'bg-[#104B40] text-white border-[#104B40]'
                            : 'bg-gray-50 text-gray-700 border-gray-200'
                        }`}
                      >
                        {t.setupEgyptGovs}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCityPickerTab('world')}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                          cityPickerTab === 'world'
                            ? 'bg-[#104B40] text-white border-[#104B40]'
                            : 'bg-gray-50 text-gray-700 border-gray-200'
                        }`}
                      >
                        {t.setupWorldCities} ({worldCountries.length})
                      </button>
                    </div>

                    {cityPickerTab === 'egypt' ? (
                      <div className="space-y-2">
                        <select
                          value={selectedEgyptGovId}
                          onChange={(e) => setSelectedEgyptGovId(e.target.value)}
                          className="w-full p-2.5 text-xs bg-[#FAF9F5] border border-gray-200 rounded-xl font-bold text-[#172A28]"
                        >
                          {EGYPT_GOVERNORATES_DATA.map((gov) => (
                            <option key={gov.id} value={gov.id}>
                              محافظة {gov.name} ({gov.locations.length} مدينة ومركز
                              وقرية)
                            </option>
                          ))}
                        </select>

                        <input
                          type="text"
                          value={egyptSearchQuery}
                          onChange={(e) => setEgyptSearchQuery(e.target.value)}
                          placeholder="ابحث عن محافظتك أو مدينتك أو مركزك أو قريتك..."
                          className="moazen-widget w-full p-2.5 text-xs border border-gray-200 rounded-xl"
                        />

                        <div className="moazen-widget max-h-48 overflow-y-auto space-y-1 p-1.5 rounded-xl border border-gray-200">
                          {filteredEgyptLocations.map((loc) => (
                            <button
                              key={loc.id}
                              type="button"
                              onClick={() =>
                                handleSelectManualCity({
                                  id: loc.id,
                                  name: `${loc.name} (${loc.governorate})`,
                                  country: 'مصر',
                                  latitude: loc.latitude,
                                  longitude: loc.longitude,
                                  timezone: 'Africa/Cairo',
                                })
                              }
                              className={`w-full text-right p-2 rounded-lg text-xs flex items-center justify-between cursor-pointer ${
                                selectedCity.id === loc.id
                                  ? 'bg-[#104B40] text-white font-bold'
                                  : 'hover:bg-white text-gray-800'
                              }`}
                            >
                              <span>
                                {loc.name} —{' '}
                                <span className="opacity-75">
                                  محافظة {loc.governorate}
                                </span>
                              </span>
                              <span className="text-[10px] px-2 py-0.5 rounded bg-black/10">
                                {loc.type}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <select
                            value={worldCountryFilter}
                            onChange={(e) => {
                              setWorldCountryFilter(e.target.value);
                              setWorldRegionFilter('');
                            }}
                            className="moazen-widget w-full p-2.5 text-xs border border-gray-200 rounded-xl font-bold text-[#172A28]"
                          >
                            <option value="">
                              🌍 جميع دول العالم ({worldCountries.length} دولة)
                            </option>
                            {worldCountries.map((c) => (
                              <option
                                key={`${c.countryCode}_${c.country}`}
                                value={c.country}
                              >
                                [{c.countryCode}] {c.country} ({c.countryEn})
                              </option>
                            ))}
                          </select>

                          <select
                            value={worldRegionFilter}
                            onChange={(e) => setWorldRegionFilter(e.target.value)}
                            disabled={
                              !worldCountryFilter || worldRegions.length === 0
                            }
                            className="w-full p-2.5 text-xs bg-[#FAF9F5] border border-gray-200 rounded-xl font-bold text-[#172A28] disabled:opacity-50"
                          >
                            <option value="">
                              {worldCountryFilter
                                ? `📍 كافة المناطق/المحافظات (${worldRegions.length})`
                                : 'اختر الدولة أولاً'}
                            </option>
                            {worldRegions.map((reg) => (
                              <option key={reg.state} value={reg.state}>
                                {reg.state} ({reg.cityCount})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={worldSearchQuery}
                            onChange={(e) => setWorldSearchQuery(e.target.value)}
                            placeholder="ابحث عن المدينة أو الدولة أو الحي (مكة، الرياض، القاهرة، دبي)..."
                            className="moazen-widget flex-1 p-2.5 text-xs border border-gray-200 rounded-xl"
                          />
                          <button
                            type="button"
                            onClick={handleOnlineCitySearch}
                            disabled={
                              isSearchingOnline ||
                              worldSearchQuery.trim().length < 2
                            }
                            className="px-3 py-2 rounded-xl bg-[#104B40] text-white text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${
                                isSearchingOnline ? 'animate-spin' : ''
                              }`}
                            />
                            <span>أونلاين</span>
                          </button>
                        </div>

                        <div className="moazen-widget max-h-48 overflow-y-auto space-y-1 p-1.5 rounded-xl border border-gray-200">
                          {(onlineResults.length > 0 && worldSearchQuery.trim()
                            ? [
                                ...onlineResults,
                                ...filteredWorldCities.filter(
                                  (c) => !onlineResults.some((o) => o.id === c.id)
                                ),
                              ]
                            : filteredWorldCities
                          )
                            .slice(0, 100)
                            .map((city) => (
                              <button
                                key={city.id}
                                type="button"
                                onClick={() => handleSelectManualCity(city)}
                                className={`w-full text-right p-2 rounded-lg text-xs flex items-center justify-between cursor-pointer ${
                                  selectedCity.id === city.id
                                    ? 'bg-[#104B40] text-white font-bold'
                                    : 'hover:bg-white text-gray-800'
                                }`}
                              >
                                <span className="truncate">
                                  {city.name}
                                  {city.state ? ` • ${city.state}` : ''}
                                </span>
                                <span className="text-[10px] opacity-80 shrink-0 mr-2">
                                  {city.country}
                                </span>
                              </button>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="moazen-widget rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 text-[#8B6924] flex items-center justify-center shrink-0">
                      <Compass className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-xs sm:text-sm font-black text-[#104B40]">
                        {isArOrUr
                          ? 'طريقة حساب مواقيت الصلاة لبلدك'
                          : 'Prayer Calculation Method for Your Country'}
                      </h3>
                      <p className="text-[11px] text-[#5B5342]">
                        {manualMethodLocked
                          ? isArOrUr
                            ? '✓ مثبّتة باختيارك اليدوي (لن يتغير تلقائياً)'
                            : '✓ Locked manually (GPS will not override)'
                          : isArOrUr
                          ? 'مقترحة حسب مدينتك — يمكنك التأكيد أو اختيار هيئة بلدك'
                          : 'Suggested by location — select or confirm your authority'}
                      </p>
                    </div>
                  </div>
                </div>

                <select
                  value={selectedMethod}
                  onChange={(e) => {
                    setSelectedMethod(e.target.value);
                    setManualMethodLocked(true);
                  }}
                  className="w-full min-h-[44px] px-3 py-2 text-xs font-bold text-[#104B40] bg-[#FFFDF7] border border-[#C59B3F]/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#104B40]/30"
                >
                  {CALCULATION_METHODS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'egypt', label: isArOrUr ? 'المصرية' : 'Egypt' },
                      {
                        id: 'makkah',
                        label: isArOrUr ? 'أم القرى' : 'Umm Al-Qura',
                      },
                      { id: 'mwl', label: isArOrUr ? 'الرابطة' : 'MWL' },
                      { id: 'dubai', label: isArOrUr ? 'دبي/الخليج' : 'Dubai' },
                      { id: 'uoif', label: 'UOIF 12°' },
                      { id: 'diyanet', label: isArOrUr ? 'تركيا' : 'Diyanet' },
                    ].map((chip) => {
                      const active = selectedMethod === chip.id;
                      return (
                        <button
                          key={chip.id}
                          type="button"
                          onClick={() => {
                            setSelectedMethod(chip.id);
                            setManualMethodLocked(true);
                          }}
                          className={`min-h-[36px] px-2.5 py-1 rounded-xl text-[11px] font-bold border cursor-pointer transition-all ${
                            active
                              ? 'bg-[#104B40] text-white border-[#C59B3F]'
                              : 'bg-[#FFFDF7] text-[#104B40] border-[#D6C18D] hover:bg-[#FAF2DB]'
                          }`}
                        >
                          {chip.label}
                        </button>
                      );
                    })}
                  </div>

                  {!manualMethodLocked && (
                    <button
                      type="button"
                      onClick={() => setManualMethodLocked(true)}
                      className="min-h-[36px] px-3 py-1 rounded-xl bg-[#9A7324] text-white text-[11px] font-bold cursor-pointer"
                    >
                      {isArOrUr ? 'اعتماد الطريقة' : 'Confirm Method'}
                    </button>
                  )}
                </div>
              </div>

              {renderPermissionCard({
                permKey: 'location',
                title:
                  selectedLanguage === 'ar'
                    ? 'تحديد الموقع تلقائيًا باستخدام إذن الموقع الدقيق (GPS)'
                    : 'Automatic Location via GPS Permission',
                benefitExplanation: t.permLocationBenefitText,
                grantButtonText: t.setupDetectGpsBtn,
                isLoading: isDetectingGps,
              })}

              <div
                className={`bg-white rounded-2xl p-4 border-2 shadow-xs space-y-2.5 transition-all ${
                  privacyError
                    ? 'border-rose-500 bg-rose-50/30'
                    : settings.privacyPolicyAccepted
                    ? 'border-[#104B40]'
                    : 'border-gray-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <label className="flex items-start gap-3 cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={settings.privacyPolicyAccepted}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setPrivacyError(false);
                        updateSettings((prev) => ({
                          ...prev,
                          privacyPolicyAccepted: checked,
                        }));
                      }}
                      className="w-5 h-5 mt-0.5 accent-[#104B40] rounded cursor-pointer shrink-0"
                    />
                    <div>
                      <span className="text-xs sm:text-sm font-black text-[#172A28] block">
                        {t.setupPrivacyTitle}{' '}
                        <span className="text-rose-600 text-[11px] font-bold">
                          {selectedLanguage === 'ar'
                            ? '(إجباري للمتابعة)'
                            : '(Required)'}
                        </span>
                      </span>
                      <p className="text-[11px] text-gray-500 mt-0.5 leading-relaxed">
                        {t.setupPrivacyAgreementLabel}
                      </p>
                    </div>
                  </label>

                  <button
                    type="button"
                    onClick={() => setShowPrivacyDetails((prev) => !prev)}
                    className="text-[11px] font-bold text-[#104B40] underline shrink-0 cursor-pointer"
                  >
                    {showPrivacyDetails
                      ? t.setupPrivacyHideDetails
                      : t.setupPrivacyViewDetails}
                  </button>
                </div>

                {showPrivacyDetails && (
                  <div className="moazen-widget p-3 rounded-xl border border-gray-200 text-[11px] text-gray-700 leading-relaxed space-y-1">
                    <p>
                      {selectedLanguage === 'ar'
                        ? '• يعمل التطبيق بنظام Offline-First وجميع الحسابات الفلكية تتم داخل هاتفك.'
                        : '• Offline-First design: all astronomical calculations run locally on device.'}
                    </p>
                    <p>
                      {selectedLanguage === 'ar'
                        ? '• يُستخدم إذن الموقع الجغرافي حصرياً لحساب مواقيت الصلاة واتجاه القبلة.'
                        : '• Geographic location is strictly used for prayer times and Qibla angle.'}
                    </p>
                    <p>
                      {selectedLanguage === 'ar'
                        ? '• لا يتم بيع أو إرسال بياناتك الشخصية أو إحداثيات موقعك إلى أي خوادم إعلانية.'
                        : '• Zero tracking: your personal data and coordinates are never shared.'}
                    </p>
                  </div>
                )}

                {privacyError && (
                  <p className="text-xs font-bold text-rose-600 flex items-center gap-1 pt-1">
                    <CircleAlert className="w-4 h-4 shrink-0" />
                    <span>
                      يجب وضع علامة صح في مربع الموافقة على سياسة الخصوصية للانتقال
                      للصفحة التالية.
                    </span>
                  </p>
                )}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <div className="moazen-widget rounded-2xl p-4 space-y-1.5">
                <div className="flex items-center gap-2">
                  <SlidersVertical className="w-5 h-5 text-[#104B40]" />
                  <h3 className="text-sm font-black text-[#104B40]">
                    {isArOrUr
                      ? 'تخصيص أصوات التطبيق المستقلة (7 أقسام)'
                      : 'Independent Sound Configuration (7 Sections)'}
                  </h3>
                </div>
                <p className="text-[11px] text-[#5B5342] leading-relaxed">
                  {isArOrUr
                    ? 'اختر المقطع الصوتي ومستوى الصوت (%) أو كتم الصوت لكل قسم بشكل مستقل، مع معاينة فورية.'
                    : 'Choose voice/track, set independent volume (0–100%), or mute each of the 7 app audio sections.'}
                </p>
              </div>

              {soundSections.map((section) => {
                const cfg = soundConfigs[section.key];
                const isPreviewing = previewingSection === section.key;
                return (
                  <div
                    key={section.key}
                    className="moazen-widget rounded-2xl p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-xs sm:text-sm font-black text-[#104B40]">
                          {isArOrUr ? section.titleAr : section.titleEn}
                        </h4>
                        <p className="text-[11px] text-[#5B5342]">
                          {isArOrUr ? section.descAr : section.descEn}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          updateSoundSection(section.key, {
                            enabled: !cfg.enabled,
                          })
                        }
                        className={`min-h-[40px] px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 border cursor-pointer shrink-0 transition-all ${
                          cfg.enabled
                            ? 'bg-[#104B40] text-white border-[#C59B3F]'
                            : 'bg-[#F5EBD2] text-[#7A3528] border-[#D6C18D]'
                        }`}
                      >
                        {cfg.enabled ? (
                          <>
                            <Volume2 className="w-3.5 h-3.5 text-[#E6C56F]" />
                            <span>{isArOrUr ? 'مفعّل' : 'Enabled'}</span>
                          </>
                        ) : (
                          <>
                            <VolumeX className="w-3.5 h-3.5" />
                            <span>{isArOrUr ? 'مكتوم' : 'Muted'}</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <select
                        value={cfg.trackId}
                        onChange={(e) =>
                          updateSoundSection(section.key, {
                            trackId: e.target.value,
                          })
                        }
                        className="flex-1 min-h-[44px] px-3 py-2 text-xs font-bold text-[#104B40] bg-[#FFFDF7] border border-[#D6C18D] rounded-xl"
                      >
                        {section.options.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => handlePreviewSound(section.key)}
                        className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 border cursor-pointer shrink-0 transition-all ${
                          isPreviewing
                            ? 'bg-rose-700 text-white border-rose-500'
                            : 'bg-[#FFFDF7] text-[#104B40] border-[#C59B3F] hover:bg-[#FAF2DB]'
                        }`}
                      >
                        {isPreviewing ? (
                          <>
                            <Square className="w-3.5 h-3.5 fill-current" />
                            <span>{isArOrUr ? 'إيقاف' : 'Stop'}</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5 fill-current text-[#9A7324]" />
                            <span>{isArOrUr ? 'تجربة' : 'Preview'}</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-3 pt-1">
                      <span className="text-[11px] font-bold text-[#5B5342] shrink-0">
                        {isArOrUr ? 'مستوى الصوت:' : 'Volume:'}
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={cfg.volumePercent}
                        onChange={(e) =>
                          updateSoundSection(section.key, {
                            volumePercent: Number(e.target.value),
                          })
                        }
                        className="flex-1 accent-[#104B40] cursor-pointer h-2"
                      />
                      <span className="text-xs font-black text-[#104B40] font-mono w-10 text-end">
                        {cfg.volumePercent}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3.5">
              <div className="moazen-widget rounded-2xl p-4 border border-gray-100 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <BellRing className="w-5 h-5 text-[#104B40]" />
                    <div>
                      <h3 className="text-xs sm:text-sm font-black text-[#172A28]">
                        إعداد تنبيهات الصلوات والشروق والضحى
                      </h3>
                      <span className="text-[11px] text-gray-500">
                        اختر الأوقات التي ترغب في تلقي تنبيهات لها
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(
                    [
                      {
                        key: 'fajr',
                        label: 'تنبيه صلاة الفجر',
                        sub: 'أذان وتنبيه الفجر الصادق',
                      },
                      {
                        key: 'sunrise',
                        label: 'تنبيه الشروق',
                        sub: 'موعد شروق الشمس وانتهاء وقت الفجر',
                      },
                      {
                        key: 'duha',
                        label: 'تنبيه صلاة الضحى',
                        sub: 'صلاة الأوابين بعد الشروق بـ 20 دقيقة',
                      },
                      {
                        key: 'dhuhr',
                        label: 'تنبيه صلاة الظهر',
                        sub: 'أذان وتنبيه صلاة الظهر',
                      },
                      {
                        key: 'asr',
                        label: 'تنبيه صلاة العصر',
                        sub: 'أذان وتنبيه صلاة العصر',
                      },
                      {
                        key: 'maghrib',
                        label: 'تنبيه صلاة المغرب',
                        sub: 'أذان وتنبيه صلاة المغرب والإفطار',
                      },
                      {
                        key: 'isha',
                        label: 'تنبيه صلاة العشاء',
                        sub: 'أذان وتنبيه صلاة العشاء',
                      },
                    ] as Array<{ key: PrayerKey; label: string; sub: string }>
                  ).map((item) => {
                    const checked = settings.prayerAlerts[item.key];
                    return (
                      <label
                        key={item.key}
                        className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                          checked
                            ? 'bg-[#ebf5f1]/70 border-[#104B40]/50'
                            : 'bg-[#FAF9F5] border-gray-200'
                        }`}
                      >
                        <div>
                          <span className="text-xs font-bold text-[#172A28] block">
                            {item.label}
                          </span>
                          <span className="text-[10px] text-gray-500">
                            {item.sub}
                          </span>
                        </div>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const val = e.target.checked;
                            updateSettings((prev) => ({
                              ...prev,
                              prayerAlerts: {
                                ...prev.prayerAlerts,
                                [item.key]: val,
                              },
                            }));
                          }}
                          className="w-5 h-5 accent-[#104B40] rounded cursor-pointer"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="moazen-widget rounded-2xl p-4 border border-gray-100 shadow-xs space-y-3">
                <h3 className="text-xs sm:text-sm font-black text-[#172A28] border-b border-gray-100 pb-2">
                  إشعارات الأذان وتنبيه قيام الليل
                </h3>

                <label className="moazen-widget p-3 rounded-xl border border-gray-200 flex items-center justify-between cursor-pointer">
                  <div className="flex items-center gap-2.5">
                    <Volume2 className="w-4 h-4 text-[#104B40]" />
                    <div>
                      <span className="text-xs font-black text-[#172A28] block">
                        تفعيل إشعارات وصوت الأذان الكامل
                      </span>
                      <span className="text-[10px] text-gray-500">
                        تشغيل الأذان وإظهار تنبيه الصلاة عند حلول الوقت
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.azanNotificationsEnabled}
                    onChange={(e) => {
                      const val = e.target.checked;
                      updateSettings((prev) => ({
                        ...prev,
                        azanNotificationsEnabled: val,
                      }));
                    }}
                    className="w-5 h-5 accent-[#104B40] rounded cursor-pointer"
                  />
                </label>

                <div className="moazen-widget p-3 rounded-xl border border-gray-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Moon className="w-4 h-4 text-[#9A7732]" />
                      <div>
                        <span className="text-xs font-black text-[#172A28] block">
                          تفعيل تنبيه وإشعارات قيام الليل (الثلث الأخير)
                        </span>
                        <span className="text-[10px] text-gray-500">
                          تذكير يومي بصلاة التهجد والوتر والاستغفار بالأسحار
                        </span>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.qiyamNightAlertEnabled}
                      onChange={(e) => {
                        const val = e.target.checked;
                        updateSettings((prev) => ({
                          ...prev,
                          qiyamNightAlertEnabled: val,
                        }));
                      }}
                      className="w-5 h-5 accent-[#104B40] rounded cursor-pointer"
                    />
                  </div>

                  {settings.qiyamNightAlertEnabled && (
                    <div className="flex items-center justify-between pt-2 border-t border-gray-200/70">
                      <span className="text-xs font-bold text-gray-700">
                        موعد تنبيه قيام الليل:
                      </span>
                      <input
                        type="time"
                        value={settings.qiyamNightTime}
                        onChange={(e) =>
                          updateSettings((prev) => ({
                            ...prev,
                            qiyamNightTime: e.target.value,
                          }))
                        }
                        className="bg-white border border-gray-200 rounded-lg px-2.5 py-1 text-xs font-bold font-mono"
                      />
                    </div>
                  )}
                </div>
              </div>

              {renderPermissionCard({
                permKey: 'notifications',
                title:
                  selectedLanguage === 'ar'
                    ? 'طلب إذن الإشعارات الرسمية'
                    : 'Notification Permission',
                benefitExplanation: t.permNotificationBenefitText,
                grantButtonText:
                  selectedLanguage === 'ar'
                    ? 'منح إذن الإشعارات الآن'
                    : 'Grant Notification Permission',
              })}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3.5">
              <div className="moazen-widget rounded-2xl p-4 border border-gray-100 shadow-xs space-y-3">
                <h3 className="text-xs sm:text-sm font-black text-[#172A28] border-b border-gray-100 pb-2">
                  {selectedLanguage === 'ar'
                    ? 'إعدادات التحكم بالأذان وشاشة الأذان التفاعلية'
                    : 'Azan Controls & Interactive Display'}
                </h3>

                <label className="moazen-widget p-3.5 rounded-xl border border-gray-200 flex items-center justify-between gap-3 cursor-pointer">
                  <div className="flex items-start gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#104B40] flex items-center justify-center shrink-0">
                      <Volume2 className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs sm:text-sm font-black text-[#172A28] block">
                        {t.setupVolDownHeading}
                      </span>
                      <p className="text-[11px] text-gray-500 mt-0.5 leading-relaxed">
                        {t.setupVolDownDesc}
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.volumeDownStopsAzan}
                    onChange={(e) => {
                      const val = e.target.checked;
                      updateSettings((prev) => ({
                        ...prev,
                        volumeDownStopsAzan: val,
                      }));
                    }}
                    className="w-5 h-5 accent-[#104B40] rounded cursor-pointer shrink-0"
                  />
                </label>

                <label className="moazen-widget p-3.5 rounded-xl border border-gray-200 flex items-center justify-between gap-3 cursor-pointer">
                  <div className="flex items-start gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-50 text-[#9A7732] flex items-center justify-center shrink-0">
                      <Smartphone className="w-4 h-4 rotate-90" />
                    </div>
                    <div>
                      <span className="text-xs sm:text-sm font-black text-[#172A28] block">
                        {t.setupLandscapeHeading}
                      </span>
                      <p className="text-[11px] text-gray-500 mt-0.5 leading-relaxed">
                        {t.setupLandscapeDesc}
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.landscapeAzanScreenEnabled}
                    onChange={(e) => {
                      const val = e.target.checked;
                      setSmartAzanWidgetEnabled(val);
                      updateSettings((prev) => ({
                        ...prev,
                        landscapeAzanScreenEnabled: val,
                      }));
                    }}
                    className="w-5 h-5 accent-[#104B40] rounded cursor-pointer shrink-0"
                  />
                </label>
              </div>

              {renderPermissionCard({
                permKey: 'overlay',
                title:
                  selectedLanguage === 'ar'
                    ? 'طلب إذن الظهور فوق التطبيقات الأخرى'
                    : 'Display Over Other Apps Permission',
                benefitExplanation: t.permOverlayBenefitText,
                grantButtonText:
                  selectedLanguage === 'ar'
                    ? 'منح إذن الظهور فوق التطبيقات'
                    : 'Grant Overlay Permission',
              })}
            </div>
          )}

          {step === 5 && (
            <div className="space-y-3.5">
              <div className="moazen-widget rounded-2xl p-4 border border-gray-100 shadow-xs space-y-3">
                <h3 className="text-xs sm:text-sm font-black text-[#172A28] border-b border-gray-100 pb-2">
                  {selectedLanguage === 'ar'
                    ? 'الإشعار الدائم واستمرارية العمل في الخلفية'
                    : 'Persistent Notification & Background Operation'}
                </h3>

                <label className="moazen-widget p-3.5 rounded-xl border border-gray-200 flex items-center justify-between gap-3 cursor-pointer">
                  <div className="flex items-start gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#104B40] flex items-center justify-center shrink-0">
                      <Layers className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs sm:text-sm font-black text-[#172A28] block">
                        {t.setupPersistentHeading}
                      </span>
                      <p className="text-[11px] text-gray-500 mt-0.5 leading-relaxed">
                        {t.setupPersistentDesc}
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.persistentNotificationEnabled}
                    onChange={(e) => {
                      const val = e.target.checked;
                      updateSettings((prev) => ({
                        ...prev,
                        persistentNotificationEnabled: val,
                      }));
                    }}
                    className="w-5 h-5 accent-[#104B40] rounded cursor-pointer shrink-0"
                  />
                </label>
              </div>

              {renderPermissionCard({
                permKey: 'battery',
                title:
                  selectedLanguage === 'ar'
                    ? 'طلب استثناء التطبيق من تحسينات البطارية'
                    : 'Battery Optimization Exemption',
                benefitExplanation: t.permBatteryBenefitText,
                grantButtonText:
                  selectedLanguage === 'ar'
                    ? 'منح استثناء تحسينات البطارية'
                    : 'Grant Battery Exemption',
              })}

              <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3.5 text-xs text-emerald-950 leading-relaxed">
                <strong className="font-black block mb-0.5">
                  {selectedLanguage === 'ar'
                    ? '✓ الخطوة التالية والأخيرة:'
                    : '✓ Next & Final Step:'}
                </strong>
                {selectedLanguage === 'ar'
                  ? 'إعداد نافذة الأذان العائمة فوق التطبيقات والظهور على شاشة القفل وإضاءة الشاشة.'
                  : 'Configure floating prayer alerts, lock screen appearance, and exact alarms.'}
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-3.5">
              <div className="moazen-widget rounded-2xl p-4 border border-gray-100 shadow-xs space-y-3">
                <div className="flex items-start gap-2.5 border-b border-gray-100 pb-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#104B40] text-[#C5A059] flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-black text-[#172A28]">
                      {t.setupFloatingAzanHeading}
                    </h3>
                    <p className="text-[11px] text-gray-600 mt-1 leading-relaxed">
                      {t.setupFloatingAzanDesc}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className="moazen-widget p-3 rounded-xl border border-gray-200 flex items-center justify-between gap-2 cursor-pointer">
                    <div>
                      <span className="text-xs font-black text-[#172A28] block">
                        {t.setupFloatingAzanHeading}
                      </span>
                      <span className="text-[10px] text-gray-500">
                        {t.setupFloatingAzanDesc.slice(0, 40)}...
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.floatingAzanWindowEnabled}
                      onChange={(e) => {
                        const val = e.target.checked;
                        setSmartAzanWidgetEnabled(val);
                        updateSettings((prev) => ({
                          ...prev,
                          floatingAzanWindowEnabled: val,
                        }));
                      }}
                      className="w-5 h-5 accent-[#104B40] rounded cursor-pointer shrink-0"
                    />
                  </label>

                  <label className="moazen-widget p-3 rounded-xl border border-gray-200 flex items-center justify-between gap-2 cursor-pointer">
                    <div>
                      <span className="text-xs font-black text-[#172A28] block">
                        {t.setupLockScreenHeading}
                      </span>
                      <span className="text-[10px] text-gray-500">
                        {t.setupLockScreenDesc}
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.lockScreenAzanEnabled}
                      onChange={(e) => {
                        const val = e.target.checked;
                        updateSettings((prev) => ({
                          ...prev,
                          lockScreenAzanEnabled: val,
                        }));
                      }}
                      className="w-5 h-5 accent-[#104B40] rounded cursor-pointer shrink-0"
                    />
                  </label>

                  <label className="moazen-widget p-3 rounded-xl border border-gray-200 flex items-center justify-between gap-2 cursor-pointer">
                    <div>
                      <span className="text-xs font-black text-[#172A28] block">
                        {t.setupWakeScreenHeading}
                      </span>
                      <span className="text-[10px] text-gray-500">
                        {t.setupWakeScreenDesc}
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.wakeScreenOnAzanEnabled}
                      onChange={(e) => {
                        const val = e.target.checked;
                        updateSettings((prev) => ({
                          ...prev,
                          wakeScreenOnAzanEnabled: val,
                        }));
                      }}
                      className="w-5 h-5 accent-[#104B40] rounded cursor-pointer shrink-0"
                    />
                  </label>

                  <label className="moazen-widget p-3 rounded-xl border border-gray-200 flex items-center justify-between gap-2 cursor-pointer">
                    <div>
                      <span className="text-xs font-black text-[#172A28] block">
                        {selectedLanguage === 'ar'
                          ? 'تشغيل صوت الأذان'
                          : 'Enable Azan Audio'}
                      </span>
                      <span className="text-[10px] text-gray-500">
                        {selectedLanguage === 'ar'
                          ? 'تشغيل الأذان بالتزامن مع النافذة'
                          : 'Play Azan synchronized with alerts'}
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.azanSoundEnabled}
                      onChange={(e) => {
                        const val = e.target.checked;
                        onToggleAutoPlayAzan?.(val);
                        updateSettings((prev) => ({
                          ...prev,
                          azanSoundEnabled: val,
                          azanNotificationsEnabled: val,
                        }));
                      }}
                      className="w-5 h-5 accent-[#104B40] rounded cursor-pointer shrink-0"
                    />
                  </label>
                </div>
              </div>

              {renderPermissionCard({
                permKey: 'overlay',
                title:
                  selectedLanguage === 'ar'
                    ? '1. إذن الظهور فوق التطبيقات الأخرى (SYSTEM_ALERT_WINDOW)'
                    : '1. Display Over Other Apps Permission (SYSTEM_ALERT_WINDOW)',
                benefitExplanation: t.permOverlayBenefitText,
                grantButtonText:
                  selectedLanguage === 'ar'
                    ? 'فتح إعدادات الظهور فوق التطبيقات ومنح الإذن'
                    : 'Open Overlay Settings',
              })}

              {renderPermissionCard({
                permKey: 'notifications',
                title:
                  selectedLanguage === 'ar'
                    ? '2. إذن الإشعارات الرسمية (POST_NOTIFICATIONS)'
                    : '2. Notifications Permission (POST_NOTIFICATIONS)',
                benefitExplanation: t.permNotificationBenefitText,
                grantButtonText:
                  selectedLanguage === 'ar'
                    ? 'منح إذن الإشعارات من إعدادات الهاتف'
                    : 'Grant Notification Permission',
              })}

              {renderPermissionCard({
                permKey: 'exact_alarm',
                title:
                  selectedLanguage === 'ar'
                    ? '3. إذن المنبهات الدقيقة (SCHEDULE_EXACT_ALARM)'
                    : '3. Exact Alarms Permission (SCHEDULE_EXACT_ALARM)',
                benefitExplanation: t.permExactAlarmBenefitText,
                grantButtonText:
                  selectedLanguage === 'ar'
                    ? 'فتح إعدادات المنبهات الدقيقة ومنح الإذن'
                    : 'Open Exact Alarms Settings',
              })}

              {renderPermissionCard({
                permKey: 'lock_screen',
                title:
                  selectedLanguage === 'ar'
                    ? '4. إذن الظهور على شاشة القفل وإضاءة الشاشة (Full Screen Intent)'
                    : '4. Lock Screen Display Permission (Full Screen Intent)',
                benefitExplanation: t.permLockScreenBenefitText,
                grantButtonText:
                  selectedLanguage === 'ar'
                    ? 'فتح إعدادات شاشة القفل ومنح الإذن'
                    : 'Open Lock Screen Settings',
              })}

              <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3.5 text-xs text-emerald-950 leading-relaxed">
                <strong className="font-black block mb-0.5">
                  {selectedLanguage === 'ar'
                    ? '✓ ملاحظة مهمة:'
                    : '✓ Important Note:'}
                </strong>
                {selectedLanguage === 'ar'
                  ? 'يمكنك تخطي هذه الصفحة الآن وتفعيل أو تعديل أي ميزة أو إذن لاحقًا من داخل صفحة الإعدادات، وستعمل بقية وظائف التطبيق بصورة طبيعية تمامًا.'
                  : 'You can skip this page now and configure any permission or setting later in Settings, while all other app features remain fully operational.'}
              </div>
            </div>
          )}
        </div>

        <div className="p-4 bg-[#FFFDF7]/95 border-t-2 border-[#C59B3F]/45 flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((prev) => prev - 1)}
                className="min-h-[44px] py-2.5 px-4 rounded-xl border border-[#C59B3F]/60 text-xs font-bold text-[#104B40] hover:bg-[#FAF2DB] flex items-center gap-1 transition-all cursor-pointer"
              >
                {dir === 'rtl' ? (
                  <ChevronRight className="w-4 h-4" />
                ) : (
                  <ChevronLeft className="w-4 h-4" />
                )}
                <span>{t.setupBack}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSkip}
              className="min-h-[44px] py-2.5 px-4 rounded-xl bg-[#F3E8D0] hover:bg-[#EBDAC0] text-[#5B5342] text-xs font-bold transition-all cursor-pointer"
            >
              {t.setupSkip}
            </button>
          </div>

          {step < 6 ? (
            <button
              type="button"
              onClick={handleNext}
              className="min-h-[44px] py-2.5 px-6 rounded-xl bg-[#104B40] hover:bg-[#0B3D35] text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
            >
              <span>{t.setupNext}</span>
              {dir === 'rtl' ? (
                <ChevronLeft className="w-4 h-4 text-[#E6C56F]" />
              ) : (
                <ChevronRight className="w-4 h-4 text-[#E6C56F]" />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="min-h-[44px] py-2.5 px-7 rounded-xl bg-gradient-to-r from-[#104B40] to-[#0B3D35] hover:opacity-95 text-[#E6C56F] border border-[#C59B3F] text-xs sm:text-sm font-black flex items-center gap-2 shadow-md transition-all cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{t.setupFinish}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
