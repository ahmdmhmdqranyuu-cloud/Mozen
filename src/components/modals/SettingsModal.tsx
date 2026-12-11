import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  RotateCcw,
  MapPin,
  Compass,
  Volume2,
  Play,
  Pause,
  Square,
  Sparkles,
  Sun,
  Moon,
  Clock,
  Info,
  ShieldCheck,
  Globe,
  CheckCircle2,
  Languages,
  Check,
  Sliders,
  X,
  ArrowRight,
  SlidersHorizontal,
  FolderOpen,
  Save,
  AlertTriangle,
  Search,
  RefreshCw,
  Eye,
  BookOpen,
} from 'lucide-react';
import { TimeSliderPicker } from '../common/TimeSliderPicker';
import { AudioPreviewControls } from '../common/AudioPreviewControls';
import {
  CALCULATION_METHODS,
  ASR_METHODS,
  HIGH_LATITUDE_RULES,
  calculatePrayerTimes,
  calculateNightThirds,
  detectDaylightSavingStatus,
  getSavedDstMode,
  setSavedDstMode,
  isEgyptCity,
  resolveCalculationMethodId,
  resolveRecommendedMethodForCity,
} from '../../utils/prayerTimes';
import {
  searchWorldCities,
  getWorldCountries,
  getWorldRegionsForCountry,
  searchGlobalLocationsOnline,
  detectSmartGpsLocation,
  savePersistentLocation,
  getLastSuccessfulGpsLocation,
  resetAllFirstTimeOnboardingFlags,
  WorldCity,
} from '../../data/worldCitiesData';
import { EGYPT_GOVERNORATES_DATA } from '../../data/egyptLocationsData';
import { PermissionsModal, resetFirstRunPermissionsState } from './PermissionsModal';
import { AudioDiagnosticModal } from './AudioDiagnosticModal';
import {
  isSmartAzanWidgetEnabled,
  setSmartAzanWidgetEnabled,
} from './SmartAzanIqamaWidget';
import {
  AppSoundPreferences,
  AppSoundSectionKey,
  CityLocation,
  DstMode,
  HighLatitudeRule,
  PrayerKey,
  SectionAudioConfig,
  UserProfile,
} from '../../types';
import { getPrayerConfig } from '../../utils/prayerSettings';
import {
  AZAN_VOICES,
  FAJR_AZAN_VOICES,
  IQAMA_VOICES,
  PRE_PRAYER_AUDIO_OPTIONS,
  MORNING_AZKAR_AUDIO_OPTIONS,
  EVENING_AZKAR_AUDIO_OPTIONS,
  QURAN_RECITERS,
  DUHA_AUDIO_FILE,
  DUHA_AUDIO_OPTIONS,
  SUNRISE_AUDIO_OPTIONS,
  SUNSET_AUDIO_OPTIONS,
  FRIDAY_KAHF_AUDIO_OPTIONS,
  FRIDAY_GROOMING_AUDIO_OPTIONS,
  FRIDAY_DOSARI_AUDIO_PATH,
  SURAH_MULK_AUDIO_OPTIONS,
  SURAH_MULK_AUDIO_PATH,
  QIYAM_AUDIO_OPTIONS,
  DUA_AFTER_AZAN_AUDIO_FILE,
  getCombinedAzanVoices,
  soundService,
  SALAWAT_AUDIO_OPTIONS,
  MUSAHARATI_AUDIO_OPTIONS,
} from '../../utils/audioPlayer';
import {
  DEFAULT_FAJR_AZAN_ID,
  DEFAULT_IQAMA_VOICE_ID,
  DEFAULT_REGULAR_AZAN_ID,
  dedupeAudioOptionsById,
  normalizeAzanVoiceId,
} from '../../utils/audioRegistry';
import { AZKAR_LIST } from '../../data/azkarData';

import {
  reminderScheduler,
  computeSalawatWindowForDate,
  computeThreePeriodNightSchedule,
  applyLeadMinutesBefore,
  areAzkarTimesColliding,
} from '../../utils/reminderScheduler';
import { ComprehensiveRemindersSettings, RepeatUnit } from '../../types/reminders';
import {
  AppLanguage,
  SUPPORTED_LANGUAGES,
  detectDeviceLanguage,
  getSavedLanguage,
  setSavedLanguage,
  getTranslation,
} from '../../utils/i18n';
import {
  getExtendedSetupSettings,
  saveExtendedSetupSettings,
  ExtendedSetupSettings,
} from '../../utils/androidPermissionsManager';
import {
  QIYAM_REMINDER_PRESETS,
  formatTime24FromDate,
  getQiyamPresetById,
  normalizeQiyamTime,
} from '../../utils/qiyamReminders';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  onUpdateCity: (city: CityLocation) => void;
  onUpdateCalculationMethod: (methodId: string) => void;
  onUpdateAzanVoice: (voice: string) => void;
  onUpdateFajrAzanVoice?: (voice: string) => void;
  onUpdateIqamaVoice?: (voice: string) => void;
  onToggleAutoPlayAzan?: (enabled: boolean) => void;
  onToggleSoundEnabled?: (enabled: boolean) => void;
  onUpdateUser?: (updater: (prev: UserProfile) => UserProfile) => void;
  onOpenFirstTimeSetup?: () => void;
  onLogoutReset?: () => void;
  onTriggerTestSmartAzanWidget?: () => void;
  onOpenPrayerSettings?: (prayerKey: PrayerKey) => void;
  onOpenAzanLibrary?: () => void;
}

const AutoFitBannerTitle: React.FC<{ text: string; isRootTitle?: boolean }> = ({
  text,
  isRootTitle = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [fontSize, setFontSize] = useState<number>(isRootTitle ? 28 : 20);

  const fitText = useCallback(() => {
    const box = containerRef.current;
    const span = textRef.current;
    if (!box || !span) return;

    const maxWidth = Math.max(40, box.clientWidth - 10);
    const maxHeight = Math.max(18, box.clientHeight - 4);
    const maxPx = isRootTitle ? Math.min(34, Math.floor(maxHeight * 0.85)) : Math.min(26, Math.floor(maxHeight * 0.78));
    const minPx = 10;

    let size = Math.max(minPx, maxPx);
    span.style.fontSize = `${size}px`;
    span.style.whiteSpace = text.length <= 16 ? 'nowrap' : 'normal';

    while (size > minPx && (span.scrollWidth > maxWidth || span.scrollHeight > maxHeight)) {
      size -= 1;
      span.style.fontSize = `${size}px`;
    }
    setFontSize(size);
  }, [text, isRootTitle]);

  useEffect(() => {
    fitText();
    const box = containerRef.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => fitText());
    ro.observe(box);
    return () => ro.disconnect();
  }, [fitText]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full flex items-center justify-center text-center px-1.5 overflow-hidden"
    >
      <span
        ref={textRef}
        style={{ fontSize: `${fontSize}px` }}
        className="font-cairo font-black text-[#104B40] leading-[1.12] text-center block max-w-full break-words"
      >
        {text}
      </span>
    </div>
  );
};

type PendingExitAction =
  | { type: 'close' }
  | { type: 'subpage_back' }
  | { type: 'switch_widget'; widgetId: string; expandedGroup?: string | null }
  | { type: 'open_prayer_settings'; prayerKey: PrayerKey }
  | { type: 'open_first_time_setup' };

interface SettingsBaselineSnapshot {
  user: UserProfile;
  reminders: ComprehensiveRemindersSettings;
  extSetup: ExtendedSetupSettings;
  smartWidgetEnabled: boolean;
  lang: AppLanguage;
  dstMode: DstMode;
  profileName: string;
  salawatIntervalInput: string;
  musaharatiAudio: string;
}

function buildNormalizedAppSounds(
  sourceUser: UserProfile,
  sourceReminders: ComprehensiveRemindersSettings
): AppSoundPreferences {
  return {
    fajrAzan: sourceUser.appSounds?.fajrAzan || {
      enabled: sourceUser.prayerAzanEnabled?.fajr !== false,
      trackId: normalizeAzanVoiceId(sourceUser.fajrAzanVoice, true) || DEFAULT_FAJR_AZAN_ID,
      volumePercent: 100,
    },
    regularAzan: sourceUser.appSounds?.regularAzan || {
      enabled: sourceUser.autoPlayAzan !== false,
      trackId: normalizeAzanVoiceId(sourceUser.azanVoice, false) || DEFAULT_REGULAR_AZAN_ID,
      volumePercent: 100,
    },
    prePrayer: sourceUser.appSounds?.prePrayer || {
      enabled: sourceReminders.prePrayerAlert?.enabled !== false,
      trackId: 'pre_prayer_15m',
      volumePercent: 90,
    },
    azkar: sourceUser.appSounds?.azkar || {
      enabled: sourceReminders.morningAzkar.enabled,
      trackId: sourceReminders.morningAzkar.audioFile || 'azkar_sabah_1',
      secondaryTrackId: sourceReminders.eveningAzkar.audioFile || 'azkar_massa_1',
      volumePercent: sourceReminders.morningAzkar.volumePercent ?? sourceReminders.azkarVolumePercent ?? 100,
    },
    tasbihDua: sourceUser.appSounds?.tasbihDua || {
      enabled: true,
      trackId: 'salawat_1',
      volumePercent: 85,
    },
    quran: sourceUser.appSounds?.quran || {
      enabled: true,
      trackId: 'alafasy',
      volumePercent: 100,
    },
    otherAlerts: sourceUser.appSounds?.otherAlerts || {
      enabled: sourceUser.iqamaEnabled !== false,
      trackId: sourceUser.iqamaVoice || DEFAULT_IQAMA_VOICE_ID,
      secondaryTrackId: sourceReminders.salawat.audioFile || 'salawat_1',
      volumePercent: sourceReminders.salawat.volumePercent ?? 85,
    },
  };
}

function buildNormalizedSnapshot(
  sourceUser: UserProfile,
  sourceReminders: ComprehensiveRemindersSettings,
  sourceExtSetup: ExtendedSetupSettings,
  sourceSmartWidget: boolean
): SettingsBaselineSnapshot {
  const resolvedLang = sourceUser.language || getSavedLanguage();
  const resolvedDst = sourceUser.dstMode || getSavedDstMode();
  const resolvedName = sourceUser.name || 'أحمد محمد';
  const normalizedReminders: ComprehensiveRemindersSettings = JSON.parse(
    JSON.stringify(sourceReminders)
  );
  const normalizedExt: ExtendedSetupSettings = JSON.parse(JSON.stringify(sourceExtSetup));
  const normalizedUser: UserProfile = {
    ...sourceUser,
    name: resolvedName,
    language: resolvedLang,
    dstMode: resolvedDst,
    calculationMethod: resolveCalculationMethodId(sourceUser.calculationMethod || 'egypt'),
    calculationMethodManuallySelected: Boolean(sourceUser.calculationMethodManuallySelected),
    asrJuristicMethod: sourceUser.asrJuristicMethod || 'standard',
    highLatitudeRule: sourceUser.highLatitudeRule || 'angle_based',
    autoPlayAzan: sourceUser.autoPlayAzan !== false,
    soundEnabled: sourceUser.soundEnabled !== false,
    azanVoice: normalizeAzanVoiceId(sourceUser.azanVoice, false) || DEFAULT_REGULAR_AZAN_ID,
    fajrAzanVoice: normalizeAzanVoiceId(sourceUser.fajrAzanVoice, true) || DEFAULT_FAJR_AZAN_ID,
    iqamaVoice: sourceUser.iqamaVoice || DEFAULT_IQAMA_VOICE_ID,
    iqamaEnabled: sourceUser.iqamaEnabled !== false,
    iqamaSoundEnabled: sourceUser.iqamaSoundEnabled !== false,
    prePrayerReminderEnabled: sourceUser.prePrayerReminderEnabled !== false,
    appSounds: buildNormalizedAppSounds(sourceUser, normalizedReminders),
    city: { ...sourceUser.city },
  };
  return {
    user: normalizedUser,
    reminders: normalizedReminders,
    extSetup: normalizedExt,
    smartWidgetEnabled: Boolean(sourceSmartWidget),
    lang: resolvedLang,
    dstMode: resolvedDst,
    profileName: resolvedName,
    salawatIntervalInput: String(normalizedReminders.salawat.repeatInterval || 15),
    musaharatiAudio: normalizedReminders.musaharati?.audioFile || 'musaharati_1',
  };
}

function serializeSettingsSnapshot(snap: SettingsBaselineSnapshot): string {
  return JSON.stringify({
    name: snap.profileName,
    city: {
      id: snap.user.city?.id || '',
      name: snap.user.city?.name || '',
      country: snap.user.city?.country || '',
      latitude: Number(snap.user.city?.latitude ?? 0),
      longitude: Number(snap.user.city?.longitude ?? 0),
      timezone: snap.user.city?.timezone || '',
      district: snap.user.city?.district || '',
      neighborhood: snap.user.city?.neighborhood || '',
      street: snap.user.city?.street || '',
      state: snap.user.city?.state || '',
      source: snap.user.city?.source || '',
    },
    calculationMethod: resolveCalculationMethodId(snap.user.calculationMethod || 'egypt'),
    calculationMethodManuallySelected: Boolean(snap.user.calculationMethodManuallySelected),
    asrJuristicMethod: snap.user.asrJuristicMethod || 'standard',
    highLatitudeRule: snap.user.highLatitudeRule || 'angle_based',
    language: snap.lang,
    dstMode: snap.dstMode,
    autoPlayAzan: snap.user.autoPlayAzan !== false,
    soundEnabled: snap.user.soundEnabled !== false,
    azanVoice: normalizeAzanVoiceId(snap.user.azanVoice, false) || DEFAULT_REGULAR_AZAN_ID,
    fajrAzanVoice: normalizeAzanVoiceId(snap.user.fajrAzanVoice, true) || DEFAULT_FAJR_AZAN_ID,
    iqamaVoice: snap.user.iqamaVoice || DEFAULT_IQAMA_VOICE_ID,
    iqamaEnabled: snap.user.iqamaEnabled !== false,
    iqamaSoundEnabled: snap.user.iqamaSoundEnabled !== false,
    prePrayerReminderEnabled: snap.user.prePrayerReminderEnabled !== false,
    appSounds: snap.user.appSounds,
    reminders: {
      ...snap.reminders,
      musaharati: {
        ...snap.reminders.musaharati,
        audioFile: snap.musaharatiAudio,
      },
    },
    salawatIntervalInput: snap.salawatIntervalInput,
    extSetup: snap.extSetup,
    smartWidgetEnabled: snap.smartWidgetEnabled,
  });
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  user: savedUserProp,
  onUpdateCity,
  onUpdateCalculationMethod,
  onUpdateAzanVoice,
  onUpdateFajrAzanVoice,
  onUpdateIqamaVoice,
  onToggleAutoPlayAzan,
  onToggleSoundEnabled,
  onUpdateUser,
  onOpenFirstTimeSetup,
  onLogoutReset,
  onTriggerTestSmartAzanWidget,
  onOpenPrayerSettings,
  onOpenAzanLibrary,
}) => {
  // Navigation: null = Main Settings Overview, string = Dedicated Subpage of that widget
  const [activeWidgetId, setActiveWidgetId] = useState<string | null>(null);
  // Inside dedicated subpage: collapsed by default, expandable on click
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);

  const initialSnapshot = useMemo(
    () =>
      buildNormalizedSnapshot(
        savedUserProp,
        reminderScheduler.getSettings(),
        getExtendedSetupSettings(),
        isSmartAzanWidgetEnabled()
      ),
    // Initial seed only
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [baselineSnapshot, setBaselineSnapshot] =
    useState<SettingsBaselineSnapshot>(initialSnapshot);
  const [draftUser, setDraftUser] = useState<UserProfile>(initialSnapshot.user);
  const [smartWidgetEnabled, setSmartWidgetEnabled] = useState<boolean>(
    initialSnapshot.smartWidgetEnabled
  );
  const [extSetup, setExtSetup] = useState<ExtendedSetupSettings>(initialSnapshot.extSetup);
  const [currentLang, setCurrentLang] = useState<AppLanguage>(initialSnapshot.lang);
  const [dstMode, setDstMode] = useState<DstMode>(initialSnapshot.dstMode);
  const [reminderSettings, setReminderSettings] = useState<ComprehensiveRemindersSettings>(
    initialSnapshot.reminders
  );

  const [playingReminderTrack, setPlayingReminderTrack] = useState<string | null>(null);
  const [azkarSaveToast, setAzkarSaveToast] = useState(false);
  const [toastMessage, setToastMessage] = useState<string>(
    '✓ تم حفظ التعديلات وتحديث الإعدادات بنجاح'
  );

  // Audition voices
  const [auditioningVoice, setAuditioningVoice] = useState<string | null>(null);
  const [auditioningFajrVoice, setAuditioningFajrVoice] = useState<string | null>(null);
  const [auditioningIqama, setAuditioningIqama] = useState<string | null>(null);
  const [auditioningSoundSection, setAuditioningSoundSection] = useState<AppSoundSectionKey | null>(null);
  const [liveCountdownInfo, setLiveCountdownInfo] = useState<{
    prayerName: string;
    countdownStr: string;
    remainingSeconds: number;
  } | null>(null);
  const [, setAzanCatalogRevision] = useState(0);
  const [liveNowMs, setLiveNowMs] = useState(() => Date.now());

  React.useEffect(() => {
    const handleCountdown = (e: Event) => {
      const custom = e as CustomEvent<{
        countdownStr: string;
        prayerName: string;
        remainingSeconds: number;
      }>;
      if (custom.detail?.countdownStr) {
        setLiveCountdownInfo({
          prayerName: custom.detail.prayerName,
          countdownStr: custom.detail.countdownStr,
          remainingSeconds: custom.detail.remainingSeconds,
        });
      }
    };
    const handleAzanLibUpdate = () => setAzanCatalogRevision((r) => r + 1);
    window.addEventListener('pre_prayer_countdown', handleCountdown);
    window.addEventListener('azanLibraryUpdated', handleAzanLibUpdate);
    const tick = setInterval(() => setLiveNowMs(Date.now()), 30000);
    return () => {
      window.removeEventListener('pre_prayer_countdown', handleCountdown);
      window.removeEventListener('azanLibraryUpdated', handleAzanLibUpdate);
      clearInterval(tick);
    };
  }, []);

  // City & Country & Offline Egypt Governorate search
  const [selectedEgyptGovId, setSelectedEgyptGovId] = useState<string>('gov_cairo');
  const [egyptSearchQuery, setEgyptSearchQuery] = useState<string>('');
  const [selectedCountry, setSelectedCountry] = useState<string>(savedUserProp.city?.country || '');
  const [selectedState, setSelectedState] = useState<string>('');
  const [citySearch, setCitySearch] = useState('');
  const [onlineSearchResults, setOnlineSearchResults] = useState<WorldCity[]>([]);
  const [onlineSearching, setOnlineSearching] = useState(false);
  const [onlineSearchNotice, setOnlineSearchNotice] = useState<string | null>(null);
  const [detectingGps, setDetectingGps] = useState(false);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [pendingGpsCity, setPendingGpsCity] = useState<CityLocation | null>(null);
  const [lastSavedGps, setLastSavedGps] = useState<CityLocation | null>(() =>
    getLastSuccessfulGpsLocation()
  );
  const [permissionsModalOpen, setPermissionsModalOpen] = useState(false);
  const [profileNameInput, setProfileNameInput] = useState(initialSnapshot.profileName);
  const [saveStatusBanner, setSaveStatusBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [salawatIntervalInput, setSalawatIntervalInput] = useState<string>(
    initialSnapshot.salawatIntervalInput
  );
  const [manualLatInput, setManualLatInput] = useState<string>(() =>
    String(savedUserProp.city?.latitude ?? 30.0444)
  );
  const [manualLngInput, setManualLngInput] = useState<string>(() =>
    String(savedUserProp.city?.longitude ?? 31.2357)
  );
  const [manualCityNameInput, setManualCityNameInput] = useState<string>(
    () => savedUserProp.city?.name || ''
  );
  const [manualCoordError, setManualCoordError] = useState<string | null>(null);

  // Unsaved Changes Dialog & Saving State
  const [showUnsavedDialog, setShowUnsavedDialog] = useState(false);
  const [pendingExitAction, setPendingExitAction] = useState<PendingExitAction | null>(null);
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  // Azkar Read-Only Preview & Musaharati Audio Preview State
  const [azkarPreviewCategory, setAzkarPreviewCategory] = useState<'sabah' | 'masaa' | null>(null);
  const previewAzkarItems = useMemo(() => {
    if (!azkarPreviewCategory) return [];
    return AZKAR_LIST.filter((item) => item.category === azkarPreviewCategory);
  }, [azkarPreviewCategory]);

  const savedMusaharatiAudio = baselineSnapshot.musaharatiAudio;
  const [pendingMusaharatiAudio, setPendingMusaharatiAudio] = useState<string>(
    initialSnapshot.musaharatiAudio
  );
  const [musaharatiPreviewId, setMusaharatiPreviewId] = useState<string | null>(null);
  const [musaharatiPreviewState, setMusaharatiPreviewState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [musaharatiDurations, setMusaharatiDurations] = useState<Record<string, string>>({});
  const [aboutVersionTapCount, setAboutVersionTapCount] = useState<number>(0);
  const [devAudioDiagUnlocked, setDevAudioDiagUnlocked] = useState<boolean>(() => {
    try {
      const hasQueryUnlock =
        typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('devAudioLogs') === '1';
      const storedUnlock =
        typeof localStorage !== 'undefined' &&
        localStorage.getItem('moazen_dev_audio_diag_unlocked') === '1';
      return Boolean(hasQueryUnlock || storedUnlock);
    } catch {
      return false;
    }
  });
  const [audioDiagnosticModalOpen, setAudioDiagnosticModalOpen] = useState<boolean>(false);

  const wasOpenRef = useRef(false);
  const savedUserRef = useRef(savedUserProp);
  savedUserRef.current = savedUserProp;

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      const snap = buildNormalizedSnapshot(
        savedUserRef.current,
        reminderScheduler.getSettings(),
        getExtendedSetupSettings(),
        isSmartAzanWidgetEnabled()
      );
      setBaselineSnapshot(snap);
      setDraftUser(snap.user);
      setReminderSettings(snap.reminders);
      setExtSetup(snap.extSetup);
      setSmartWidgetEnabled(snap.smartWidgetEnabled);
      setCurrentLang(snap.lang);
      setDstMode(snap.dstMode);
      setProfileNameInput(snap.profileName);
      setSalawatIntervalInput(snap.salawatIntervalInput);
      setPendingMusaharatiAudio(snap.musaharatiAudio);
      setManualLatInput(String(snap.user.city?.latitude ?? 30.0444));
      setManualLngInput(String(snap.user.city?.longitude ?? 31.2357));
      setManualCityNameInput(snap.user.city?.name || '');
      setSelectedCountry(snap.user.city?.country || '');
      setSelectedState('');
      setActiveWidgetId(null);
      setExpandedGroup(null);
      setShowUnsavedDialog(false);
      setPendingExitAction(null);
      setSaveStatusBanner(null);
      setIsSavingSettings(false);
    } else if (!isOpen) {
      wasOpenRef.current = false;
      soundService.stopAudio();
      setMusaharatiPreviewId(null);
      setMusaharatiPreviewState('idle');
    }
  }, [isOpen]);

  const currentDraftSnapshot: SettingsBaselineSnapshot = useMemo(
    () => ({
      user: {
        ...draftUser,
        name: profileNameInput,
        language: currentLang,
        dstMode,
        appSounds: buildNormalizedAppSounds(draftUser, reminderSettings),
      },
      reminders: reminderSettings,
      extSetup,
      smartWidgetEnabled,
      lang: currentLang,
      dstMode,
      profileName: profileNameInput,
      salawatIntervalInput,
      musaharatiAudio: pendingMusaharatiAudio,
    }),
    [
      draftUser,
      profileNameInput,
      currentLang,
      dstMode,
      reminderSettings,
      extSetup,
      smartWidgetEnabled,
      salawatIntervalInput,
      pendingMusaharatiAudio,
    ]
  );

  const hasUnsavedChanges = useMemo(() => {
    if (!isOpen) return false;
    return (
      serializeSettingsSnapshot(currentDraftSnapshot) !==
      serializeSettingsSnapshot(baselineSnapshot)
    );
  }, [isOpen, currentDraftSnapshot, baselineSnapshot]);

  useEffect(() => {
    if (!isOpen || activeWidgetId !== 'ramadan_fasting') {
      if (musaharatiPreviewId) {
        soundService.stopAudio();
        setMusaharatiPreviewId(null);
        setMusaharatiPreviewState('idle');
      }
      return;
    }
    let cancelled = false;
    MUSAHARATI_AUDIO_OPTIONS.forEach((opt) => {
      if (!musaharatiDurations[opt.id]) {
        soundService.getAudioDurationFormatted(opt.filePath).then((dur) => {
          if (!cancelled) {
            setMusaharatiDurations((prev) => ({ ...prev, [opt.id]: dur }));
          }
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, activeWidgetId]);

  const executeExitAction = useCallback(
    (action: PendingExitAction) => {
      soundService.stopAudio();
      setMusaharatiPreviewId(null);
      setMusaharatiPreviewState('idle');
      if (action.type === 'subpage_back') {
        setActiveWidgetId(null);
        setExpandedGroup(null);
      } else if (action.type === 'switch_widget') {
        setActiveWidgetId(action.widgetId);
        setExpandedGroup(action.expandedGroup ?? null);
      } else if (action.type === 'open_prayer_settings') {
        onClose();
        onOpenPrayerSettings?.(action.prayerKey);
      } else if (action.type === 'open_first_time_setup') {
        onOpenFirstTimeSetup?.();
      } else {
        onClose();
      }
    },
    [onClose, onOpenPrayerSettings, onOpenFirstTimeSetup]
  );

  const requestSettingsNavigation = useCallback(
    (action: PendingExitAction) => {
      if (hasUnsavedChanges) {
        setPendingExitAction(action);
        setShowUnsavedDialog(true);
        return;
      }
      executeExitAction(action);
    },
    [hasUnsavedChanges, executeExitAction]
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleBack = (e: Event) => {
      e.preventDefault();
      if (showUnsavedDialog) {
        if (!isSavingSettings) {
          setShowUnsavedDialog(false);
          setPendingExitAction(null);
        }
        return;
      }
      if (azkarPreviewCategory) {
        setAzkarPreviewCategory(null);
        return;
      }
      if (permissionsModalOpen) {
        setPermissionsModalOpen(false);
        return;
      }
      soundService.stopAudio();
      setMusaharatiPreviewId(null);
      setMusaharatiPreviewState('idle');
      if (activeWidgetId !== null) {
        requestSettingsNavigation({ type: 'subpage_back' });
      } else {
        requestSettingsNavigation({ type: 'close' });
      }
    };
    window.addEventListener('moazenBackRequested', handleBack);
    return () => window.removeEventListener('moazenBackRequested', handleBack);
  }, [
    isOpen,
    showUnsavedDialog,
    isSavingSettings,
    azkarPreviewCategory,
    permissionsModalOpen,
    activeWidgetId,
    requestSettingsNavigation,
  ]);

  const worldCountries = useMemo(() => getWorldCountries(), [onlineSearchResults]);
  const worldRegions = useMemo(
    () => (selectedCountry ? getWorldRegionsForCountry(selectedCountry) : []),
    [selectedCountry, onlineSearchResults]
  );
  const filteredCities = useMemo(
    () => searchWorldCities(citySearch, selectedCountry || undefined, selectedState || undefined),
    [citySearch, selectedCountry, selectedState, onlineSearchResults]
  );

  const selectedEgyptGov = useMemo(
    () =>
      EGYPT_GOVERNORATES_DATA.find((g) => g.id === selectedEgyptGovId) ||
      EGYPT_GOVERNORATES_DATA[0],
    [selectedEgyptGovId]
  );

  const filteredEgyptLocations = useMemo(() => {
    const q = egyptSearchQuery.trim().toLowerCase();
    if (!q) return selectedEgyptGov.locations;
    return EGYPT_GOVERNORATES_DATA.flatMap((g) => g.locations).filter(
      (loc) =>
        loc.name.toLowerCase().includes(q) ||
        loc.nameEn.toLowerCase().includes(q) ||
        loc.governorate.toLowerCase().includes(q) ||
        loc.type.toLowerCase().includes(q)
    );
  }, [egyptSearchQuery, selectedEgyptGov]);

  if (!isOpen) return null;

  const t = getTranslation(currentLang);
  const isRtl = currentLang === 'ar' || currentLang === 'ur';
  const dstStatus = detectDaylightSavingStatus(new Date(), draftUser.city.timezone);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setAzkarSaveToast(true);
    setTimeout(() => setAzkarSaveToast(false), 2200);
  };

  const buildNativePrayerSyncPayload = (
    user: UserProfile,
    remindersToSync: ComprehensiveRemindersSettings,
    prayerConfigsMap: Record<string, unknown>
  ) => {
    const adj = user.manualPrayerAdjustments || {};
    const azanSoundEnabled = user.autoPlayAzan !== false && user.soundEnabled !== false;
    return {
      city_latitude: user.city?.latitude || 30.0444,
      city_longitude: user.city?.longitude || 31.2357,
      city_name: user.city?.name || 'القاهرة',
      city_timezone_id: user.city?.timezone || 'Africa/Cairo',
      app_language: user.language || 'ar',
      calc_method: resolveCalculationMethodId(user.calculationMethod || 'egypt'),
      calc_method_manually_set: Boolean(user.calculationMethodManuallySelected),
      asr_method: user.asrJuristicMethod || 'standard',
      high_latitude_rule: user.highLatitudeRule || 'angle_based',
      azan_voice: normalizeAzanVoiceId(user.azanVoice, false) || DEFAULT_REGULAR_AZAN_ID,
      fajr_voice: normalizeAzanVoiceId(user.fajrAzanVoice, true) || DEFAULT_FAJR_AZAN_ID,
      azanSoundEnabled,
      fajr_sound_enabled: user.appSounds?.fajrAzan?.enabled !== false && azanSoundEnabled,
      iqama_enabled: user.iqamaEnabled !== false && user.iqamaSoundEnabled !== false,
      iqama_voice: user.iqamaVoice || DEFAULT_IQAMA_VOICE_ID,
      iqama_voice_manually_selected: Boolean(user.iqamaVoiceManuallySelected),
      pre_prayer_minutes: user.prePrayerReminderMinutes || 15,
      offset_fajr: adj.fajr ?? 0,
      offset_sunrise: adj.sunrise ?? 0,
      offset_duha: adj.duha ?? 0,
      offset_dhuhr: adj.dhuhr ?? 0,
      offset_asr: adj.asr ?? 0,
      offset_maghrib: adj.maghrib ?? 0,
      offset_isha: adj.isha ?? 0,
      iqama_intervals: user.iqamaIntervals || { fajr: 15, dhuhr: 15, asr: 15, maghrib: 7, isha: 15 },
      prayer_configs: prayerConfigsMap,
      pre_prayer_alert_enabled: remindersToSync.prePrayerAlert?.enabled !== false,
      salawat_enabled: remindersToSync.salawat.enabled,
      salawat_auto_after_fajr_iqama: remindersToSync.salawat.autoAfterFajrIqama !== false,
      salawat_time: remindersToSync.salawat.startTime || '06:00',
      salawat_end_time: remindersToSync.salawat.endTime || '23:59',
      salawat_repeat_type: remindersToSync.salawat.repeatType || 'repeat',
      salawat_repeat_interval: remindersToSync.salawat.repeatInterval || 15,
      salawat_repeat_unit: remindersToSync.salawat.repeatUnit || 'minutes',
      salawat_audio: remindersToSync.salawat.audioFile || 'salawat_1',
      salawat_volume_percent: remindersToSync.salawat.volumePercent ?? 85,
      salawat_notification_only: Boolean(remindersToSync.salawat.notificationOnly),
      morning_azkar_enabled: remindersToSync.morningAzkar.enabled,
      morning_azkar_time: remindersToSync.morningAzkar.startTime || '08:00',
      morning_azkar_audio: remindersToSync.morningAzkar.audioFile || 'azkar_sabah_1',
      morning_azkar_volume_percent:
        remindersToSync.morningAzkar.volumePercent ?? remindersToSync.azkarVolumePercent ?? 100,
      morning_azkar_notification_only: Boolean(remindersToSync.morningAzkar.notificationOnly),
      evening_azkar_enabled: remindersToSync.eveningAzkar.enabled,
      evening_azkar_time: remindersToSync.eveningAzkar.startTime || '21:00',
      evening_azkar_audio: remindersToSync.eveningAzkar.audioFile || 'azkar_massa_1',
      evening_azkar_volume_percent:
        remindersToSync.eveningAzkar.volumePercent ?? remindersToSync.azkarVolumePercent ?? 100,
      evening_azkar_notification_only: Boolean(remindersToSync.eveningAzkar.notificationOnly),
      azkar_volume_percent:
        remindersToSync.azkarVolumePercent ??
        remindersToSync.morningAzkar.volumePercent ??
        100,
      sunrise_alert_enabled: remindersToSync.sunriseAlert?.enabled !== false,
      sunrise_alert_offset_minutes: remindersToSync.sunriseAlert?.offsetMinutes ?? 0,
      sunrise_alert_audio: remindersToSync.sunriseAlert?.audioFile || 'sunrise_sunset_tasbih',
      sunrise_alert_volume_percent: remindersToSync.sunriseAlert?.volumePercent ?? 85,
      sunrise_alert_notification_only: Boolean(remindersToSync.sunriseAlert?.notificationOnly),
      sunset_alert_enabled: remindersToSync.sunsetAlert?.enabled !== false,
      sunset_alert_offset_minutes: remindersToSync.sunsetAlert?.offsetMinutes ?? 0,
      sunset_alert_audio: remindersToSync.sunsetAlert?.audioFile || 'sunrise_sunset_tasbih',
      sunset_alert_volume_percent: remindersToSync.sunsetAlert?.volumePercent ?? 85,
      sunset_alert_notification_only: Boolean(remindersToSync.sunsetAlert?.notificationOnly),
      friday_kahf_enabled: remindersToSync.fridayKahf?.enabled !== false,
      friday_kahf_time: remindersToSync.fridayKahf?.time || '10:00',
      friday_kahf_audio: remindersToSync.fridayKahf?.audioFile || 'kahf_1_3_friday',
      friday_kahf_volume_percent: remindersToSync.fridayKahf?.volumePercent ?? 90,
      friday_kahf_notification_only: Boolean(remindersToSync.fridayKahf?.notificationOnly),
      friday_grooming_enabled: remindersToSync.fridayGrooming?.enabled !== false,
      friday_grooming_time: remindersToSync.fridayGrooming?.time || '10:30',
      friday_grooming_audio:
        remindersToSync.fridayGrooming?.audioFile || 'friday_dosari_jumuah',
      friday_grooming_volume_percent: remindersToSync.fridayGrooming?.volumePercent ?? 90,
      friday_grooming_notification_only: Boolean(
        remindersToSync.fridayGrooming?.notificationOnly
      ),
      friday_kahf_read_enabled: remindersToSync.fridayKahfRead?.enabled !== false,
      friday_kahf_read_time: remindersToSync.fridayKahfRead?.time || '11:00',
      surah_mulk_enabled: remindersToSync.surahMulk?.enabled !== false,
      surah_mulk_time: remindersToSync.surahMulk?.time || '21:00',
      surah_mulk_audio: remindersToSync.surahMulk?.audioFile || 'surah_mulk_9pm',
      surah_mulk_volume_percent: remindersToSync.surahMulk?.volumePercent ?? 90,
      surah_mulk_notification_only: Boolean(remindersToSync.surahMulk?.notificationOnly),
      duha_alert_enabled: remindersToSync.duhaAlert?.enabled !== false,
      duha_fixed_time: remindersToSync.duhaAlert?.fixedTime || '10:00',
      duha_minutes_after_sunrise: remindersToSync.duhaAlert?.minutesAfterSunrise ?? 20,
      duha_alert_audio: remindersToSync.duhaAlert?.audioFile || 'duha_surah',
      duha_alert_volume_percent: remindersToSync.duhaAlert?.volumePercent ?? 90,
      duha_alert_notification_only: Boolean(remindersToSync.duhaAlert?.notificationOnly),
      qiyam_first_third_enabled: Boolean(remindersToSync.qiyam?.firstThirdEnabled),
      qiyam_first_third_audio: remindersToSync.qiyam?.firstThirdAudio || 'qiyam_first_third',
      qiyam_first_third_volume_percent: remindersToSync.qiyam?.firstThirdVolumePercent ?? 85,
      qiyam_first_third_lead_minutes: remindersToSync.qiyam?.firstThirdLeadMinutes ?? 0,
      qiyam_first_third_notification_only: Boolean(remindersToSync.qiyam?.firstThirdNotificationOnly),
      qiyam_midnight_enabled: Boolean(remindersToSync.qiyam?.midnightEnabled),
      qiyam_midnight_audio: remindersToSync.qiyam?.midnightAudio || 'qiyam_first_third',
      qiyam_midnight_volume_percent: remindersToSync.qiyam?.midnightVolumePercent ?? 85,
      qiyam_midnight_lead_minutes: remindersToSync.qiyam?.midnightLeadMinutes ?? 0,
      qiyam_midnight_notification_only: Boolean(remindersToSync.qiyam?.midnightNotificationOnly),
      qiyam_last_third_enabled: Boolean(remindersToSync.qiyam?.lastThirdEnabled),
      qiyam_last_third_audio: remindersToSync.qiyam?.lastThirdAudio || 'qiyam_last_third',
      qiyam_last_third_volume_percent: remindersToSync.qiyam?.lastThirdVolumePercent ?? 90,
      qiyam_last_third_lead_minutes: remindersToSync.qiyam?.lastThirdLeadMinutes ?? 0,
      qiyam_last_third_notification_only: Boolean(remindersToSync.qiyam?.lastThirdNotificationOnly),
      qiyam_auto_play_sound: remindersToSync.qiyam?.autoPlaySound !== false,
      musaharati_audio: remindersToSync.musaharati?.audioFile || 'musaharati_1',
      musaharati_enabled: remindersToSync.musaharati?.enabled ?? false,
      musaharati_time: remindersToSync.musaharati?.time || '03:30',
    };
  };

  const resolvedAppSounds: AppSoundPreferences = useMemo(
    () => buildNormalizedAppSounds(draftUser, reminderSettings),
    [draftUser, reminderSettings]
  );

  const commitAllPendingSettings = async (sectionId?: string | null): Promise<boolean> => {
    const trimmedName = profileNameInput.trim();
    if (!trimmedName) {
      setSaveStatusBanner({
        type: 'error',
        message: '✕ يرجى إدخال اسم مستخدم صالح قبل حفظ التعديلات.',
      });
      return false;
    }

    let validatedSalawatInterval = reminderSettings.salawat.repeatInterval || 15;
    if (reminderSettings.salawat.repeatType !== 'once') {
      const parsedInterval = parseInt(salawatIntervalInput, 10);
      if (!Number.isFinite(parsedInterval) || parsedInterval < 1 || parsedInterval > 240) {
        setSaveStatusBanner({
          type: 'error',
          message: '✕ يرجى إدخال فاصل زمني صحيح للتذكير بالصلاة على النبي ﷺ (من 1 إلى 240).',
        });
        return false;
      }
      validatedSalawatInterval = parsedInterval;
    }

    if (
      !draftUser.city ||
      !Number.isFinite(draftUser.city.latitude) ||
      !Number.isFinite(draftUser.city.longitude)
    ) {
      setSaveStatusBanner({
        type: 'error',
        message: '✕ بيانات الموقع غير صالحة. يرجى اختيار موقع صحيح قبل الحفظ.',
      });
      return false;
    }

    setIsSavingSettings(true);
    try {
      const committedReminders: ComprehensiveRemindersSettings = {
        ...reminderSettings,
        salawat: {
          ...reminderSettings.salawat,
          repeatInterval: validatedSalawatInterval,
        },
        musaharati: {
          ...reminderSettings.musaharati,
          audioFile:
            pendingMusaharatiAudio || reminderSettings.musaharati?.audioFile || 'musaharati_1',
        },
      };

      const committedUser: UserProfile = {
        ...draftUser,
        name: trimmedName,
        language: currentLang,
        dstMode,
        appSounds: buildNormalizedAppSounds(
          { ...draftUser, language: currentLang, dstMode },
          committedReminders
        ),
      };

      // 1. Validate storage persistence first before committing React/native state
      if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
        localStorage.setItem('moazen_user_settings', JSON.stringify(committedUser));
      }

      // 2. Apply language, DST, Smart Widget, Extended Qiyam, and persistent city ONLY on Save
      setSavedLanguage(currentLang);
      setSavedDstMode(dstMode);
      setSmartAzanWidgetEnabled(smartWidgetEnabled);
      const savedExt = saveExtendedSetupSettings(() => extSetup);

      if (
        JSON.stringify(committedUser.city) !== JSON.stringify(baselineSnapshot.user.city)
      ) {
        savePersistentLocation(committedUser.city);
      }

      // 3. Flush reminder settings & reschedule alarms
      reminderScheduler.setUserProfile(committedUser);
      reminderScheduler.updateSettings(() => committedReminders);
      if (
        JSON.stringify(committedReminders.fridayKahf) !==
          JSON.stringify(baselineSnapshot.reminders.fridayKahf) ||
        JSON.stringify(committedReminders.fridayGrooming) !==
          JSON.stringify(baselineSnapshot.reminders.fridayGrooming) ||
        JSON.stringify(committedReminders.fridayKahfRead) !==
          JSON.stringify(baselineSnapshot.reminders.fridayKahfRead)
      ) {
        reminderScheduler.cancelAndRescheduleAll('friday_kahf_changed', committedUser);
      } else if (
        JSON.stringify(committedReminders.sunriseAlert) !==
          JSON.stringify(baselineSnapshot.reminders.sunriseAlert) ||
        JSON.stringify(committedReminders.sunsetAlert) !==
          JSON.stringify(baselineSnapshot.reminders.sunsetAlert) ||
        JSON.stringify(committedReminders.duhaAlert) !==
          JSON.stringify(baselineSnapshot.reminders.duhaAlert) ||
        JSON.stringify(committedReminders.surahMulk) !==
          JSON.stringify(baselineSnapshot.reminders.surahMulk)
      ) {
        reminderScheduler.cancelAndRescheduleAll('settings_changed', committedUser);
      } else {
        reminderScheduler.rescheduleAll();
      }

      // 4. Commit React parent state
      if (onUpdateUser) {
        onUpdateUser(() => committedUser);
      } else {
        onUpdateCity(committedUser.city);
        onUpdateCalculationMethod(committedUser.calculationMethod);
        onUpdateAzanVoice(committedUser.azanVoice);
        if (onUpdateFajrAzanVoice && committedUser.fajrAzanVoice) {
          onUpdateFajrAzanVoice(committedUser.fajrAzanVoice);
        }
        if (onUpdateIqamaVoice && committedUser.iqamaVoice) {
          onUpdateIqamaVoice(committedUser.iqamaVoice);
        }
        if (onToggleAutoPlayAzan) {
          onToggleAutoPlayAzan(committedUser.autoPlayAzan !== false);
        }
        if (onToggleSoundEnabled) {
          onToggleSoundEnabled(committedUser.soundEnabled !== false);
        }
      }

      // 5. Trigger native Android Bridge sync
      const winBridge =
        typeof window !== 'undefined'
          ? (
              window as unknown as {
                AndroidPrayerBridge?: { syncNativePrayerConfig?: (s: string) => void };
              }
            ).AndroidPrayerBridge
          : null;

      if (winBridge && typeof winBridge.syncNativePrayerConfig === 'function') {
        const prayerConfigsMap: Record<string, unknown> = {};
        (['fajr', 'sunrise', 'duha', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).forEach((k) => {
          prayerConfigsMap[k] = getPrayerConfig(committedUser, k);
        });
        const payload = buildNativePrayerSyncPayload(
          committedUser,
          committedReminders,
          prayerConfigsMap
        );
        winBridge.syncNativePrayerConfig(JSON.stringify(payload));
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('prayerTimesUpdated'));
      }

      const committedSnapshot = buildNormalizedSnapshot(
        committedUser,
        committedReminders,
        savedExt,
        smartWidgetEnabled
      );
      setBaselineSnapshot(committedSnapshot);
      setDraftUser(committedSnapshot.user);
      setReminderSettings(committedSnapshot.reminders);
      setExtSetup(committedSnapshot.extSetup);
      setProfileNameInput(committedSnapshot.profileName);
      setSalawatIntervalInput(committedSnapshot.salawatIntervalInput);
      setPendingMusaharatiAudio(committedSnapshot.musaharatiAudio);

      const widgetTitle =
        (sectionId && widgetsList.find((w) => w.id === sectionId)?.title) || 'الإعدادات';
      setSaveStatusBanner({
        type: 'success',
        message: `✓ تم حفظ جميع تعديلات «${widgetTitle}» وتطبيق الجدولة الدائمة في الخلفية بنجاح!`,
      });
      showToast(`✓ تم حفظ تعديلات ${widgetTitle} بنجاح`);
      setTimeout(() => setSaveStatusBanner(null), 4500);
      return true;
    } catch (err) {
      console.error('Error saving settings:', err);
      setSaveStatusBanner({
        type: 'error',
        message: '✕ حدث خطأ أثناء حفظ التعديلات. لم يتم فقدان تعديلاتك؛ يرجى إعادة المحاولة.',
      });
      return false;
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleSaveCurrentSection = (sectionId: string) => {
    void commitAllPendingSettings(sectionId);
  };

  const handleSelectLanguage = (lang: AppLanguage) => {
    setCurrentLang(lang);
    setDraftUser((prev) => ({ ...prev, language: lang }));
  };

  const handleAutoDetectLanguage = () => {
    const detected = detectDeviceLanguage();
    handleSelectLanguage(detected);
  };

  const handleSelectDstMode = (mode: DstMode) => {
    setDstMode(mode);
    setDraftUser((prev) => ({ ...prev, dstMode: mode }));
  };

  const handleUpdateReminder = (
    updater: (prev: ComprehensiveRemindersSettings) => ComprehensiveRemindersSettings
  ) => {
    setReminderSettings((prev) => updater(prev));
  };

  const handleUpdateQiyamExtended = (
    updater: (prev: ExtendedSetupSettings) => ExtendedSetupSettings,
    _toastLabel?: string
  ) => {
    setExtSetup((prev) => updater(prev));
  };

  const handlePreviewQiyamNotification = () => {
    const preset = getQiyamPresetById(extSetup.qiyamReminderPresetId);
    const bodyText =
      (extSetup.qiyamReminderText && extSetup.qiyamReminderText.trim()) || preset.textAr;
    const notifTitle = `تنبيه قيام الليل (${extSetup.qiyamNightTime}) • ${preset.titleAr}`;
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        try {
          new Notification(notifTitle, {
            body: bodyText,
            icon: '/assets/icons/prayer.png?v=2',
          });
          showToast('✓ تم إرسال إشعار معاينة قيام الليل');
          return;
        } catch {
          // fallback toast below
        }
      } else if (Notification.permission === 'default') {
        Notification.requestPermission()
          .then((perm) => {
            if (perm === 'granted') {
              new Notification(notifTitle, {
                body: bodyText,
                icon: '/assets/icons/prayer.png?v=2',
              });
            }
          })
          .catch(() => {});
      }
    }
    showToast(`🌙 ${preset.titleAr}: ${bodyText}`);
  };

  const handleUpdateAppSoundSection = (
    key: AppSoundSectionKey,
    patch: Partial<SectionAudioConfig>
  ) => {
    const updatedSection: SectionAudioConfig = {
      ...resolvedAppSounds[key],
      ...patch,
    };
    const nextSounds: AppSoundPreferences = {
      ...resolvedAppSounds,
      [key]: updatedSection,
    };

    setDraftUser((prev) => {
      const nextConfigs = { ...(prev.prayerConfigs || {}) };
      if (key === 'fajrAzan' && nextConfigs.fajr) {
        nextConfigs.fajr = {
          ...nextConfigs.fajr,
          soundEnabled: updatedSection.enabled,
          azanVoice: updatedSection.trackId,
          volumePercent: updatedSection.volumePercent,
        };
      }
      if (key === 'regularAzan') {
        (['dhuhr', 'asr', 'maghrib', 'isha'] as PrayerKey[]).forEach((pk) => {
          if (nextConfigs[pk]) {
            nextConfigs[pk] = {
              ...nextConfigs[pk]!,
              soundEnabled: updatedSection.enabled,
              azanVoice: updatedSection.trackId,
              volumePercent: updatedSection.volumePercent,
            };
          }
        });
      }
      return {
        ...prev,
        appSounds: nextSounds,
        prayerConfigs: nextConfigs,
        fajrAzanVoice: key === 'fajrAzan' ? updatedSection.trackId : prev.fajrAzanVoice,
        azanVoice: key === 'regularAzan' ? updatedSection.trackId : prev.azanVoice,
        autoPlayAzan: key === 'regularAzan' ? updatedSection.enabled : prev.autoPlayAzan,
        prePrayerReminderEnabled:
          key === 'prePrayer' ? updatedSection.enabled : prev.prePrayerReminderEnabled,
        iqamaEnabled: key === 'otherAlerts' ? updatedSection.enabled : prev.iqamaEnabled,
        iqamaSoundEnabled:
          key === 'otherAlerts' ? updatedSection.enabled : prev.iqamaSoundEnabled,
        iqamaVoice: key === 'otherAlerts' ? updatedSection.trackId : prev.iqamaVoice,
        iqamaVoiceManuallySelected:
          key === 'otherAlerts' && patch.trackId !== undefined
            ? true
            : prev.iqamaVoiceManuallySelected,
      };
    });

    if (key === 'prePrayer') {
      setReminderSettings((prev) => ({
        ...prev,
        prePrayerAlert: {
          ...prev.prePrayerAlert,
          enabled: updatedSection.enabled,
        },
      }));
    } else if (key === 'azkar') {
      setReminderSettings((prev) => ({
        ...prev,
        azkarVolumePercent: updatedSection.volumePercent,
        morningAzkar: {
          ...prev.morningAzkar,
          enabled: updatedSection.enabled,
          audioFile: updatedSection.trackId,
          volumePercent: updatedSection.volumePercent,
        },
      }));
    } else if (key === 'otherAlerts') {
      setReminderSettings((prev) => ({
        ...prev,
        salawat: {
          ...prev.salawat,
          audioFile: updatedSection.secondaryTrackId || prev.salawat.audioFile,
          volumePercent: updatedSection.volumePercent,
        },
      }));
    }
  };

  const handlePreviewAppSoundSection = (key: AppSoundSectionKey) => {
    if (auditioningSoundSection === key) {
      soundService.stopAudio();
      setAuditioningSoundSection(null);
      return;
    }
    soundService.stopAudio();
    setAuditioningVoice(null);
    setAuditioningFajrVoice(null);
    setAuditioningIqama(null);
    setPlayingReminderTrack(null);
    setAuditioningSoundSection(key);

    const cfg = resolvedAppSounds[key];
    const done = () => setAuditioningSoundSection(null);

    if (key === 'fajrAzan' || key === 'regularAzan') {
      soundService.playAzan(cfg.trackId, key === 'fajrAzan', done, done, cfg.volumePercent);
    } else if (key === 'prePrayer') {
      const opt = PRE_PRAYER_AUDIO_OPTIONS.find((o) => o.id === cfg.trackId) || PRE_PRAYER_AUDIO_OPTIONS[0];
      soundService.playTrack(opt.filePath, opt.id, 'pre_prayer', done, done, cfg.volumePercent);
    } else if (key === 'azkar') {
      const opt = MORNING_AZKAR_AUDIO_OPTIONS.find((o) => o.id === cfg.trackId) || MORNING_AZKAR_AUDIO_OPTIONS[0];
      soundService.playTrack(opt.filePath, opt.id, 'azkar_morning', done, done, cfg.volumePercent);
    } else if (key === 'tasbihDua') {
      const opt = SALAWAT_AUDIO_OPTIONS.find((o) => o.id === cfg.trackId) || SALAWAT_AUDIO_OPTIONS[0];
      soundService.playTrack(opt.filePath, opt.id, 'salawat', done, done, cfg.volumePercent);
    } else if (key === 'quran') {
      const reciter = QURAN_RECITERS.find((r) => r.id === cfg.trackId) || QURAN_RECITERS[0];
      soundService.playTrack(
        `https://cdn.islamic.network/quran/audio/128/${reciter.serverKey}/1.mp3`,
        `quran_${reciter.id}`,
        'recitation',
        done,
        done,
        cfg.volumePercent,
        { forceUserAction: true }
      );
    } else {
      soundService.playIqama(cfg.trackId, done, done, cfg.volumePercent);
    }
  };

  const handleSelectFajrVoice = (voiceId: string) => {
    soundService.stopAudio();
    setAuditioningFajrVoice(null);
    setAuditioningVoice(null);
    setDraftUser((prev) => {
      const nextSounds = buildNormalizedAppSounds(prev, reminderSettings);
      return {
        ...prev,
        fajrAzanVoice: voiceId,
        appSounds: {
          ...nextSounds,
          fajrAzan: {
            ...nextSounds.fajrAzan,
            trackId: voiceId,
          },
        },
      };
    });
  };

  const handleAuditionFajrVoice = (voiceId: string) => {
    if (auditioningFajrVoice === voiceId) {
      soundService.stopAudio();
      setAuditioningFajrVoice(null);
    } else {
      soundService.stopAudio();
      setAuditioningVoice(null);
      setAuditioningIqama(null);
      setPlayingReminderTrack(null);
      setAuditioningFajrVoice(voiceId);
      soundService.playAzan(voiceId, true, () => setAuditioningFajrVoice(null));
    }
  };

  const handleAuditionVoice = (voiceId: string) => {
    if (auditioningVoice === voiceId) {
      soundService.stopAudio();
      setAuditioningVoice(null);
    } else {
      soundService.stopAudio();
      setAuditioningFajrVoice(null);
      setAuditioningIqama(null);
      setPlayingReminderTrack(null);
      setAuditioningVoice(voiceId);
      soundService.playAzan(voiceId, false, () => setAuditioningVoice(null));
    }
  };

  const handleAuditionIqama = (iqamaId: string) => {
    if (auditioningIqama === iqamaId) {
      soundService.stopAudio();
      setAuditioningIqama(null);
    } else {
      soundService.stopAudio();
      setAuditioningVoice(null);
      setAuditioningFajrVoice(null);
      setPlayingReminderTrack(null);
      setAuditioningIqama(iqamaId);
      soundService.playIqama(iqamaId, () => setAuditioningIqama(null));
    }
  };

  const handleAuditionReminderAudio = (trackId: string, filePath: string, category: string) => {
    if (playingReminderTrack === trackId) {
      soundService.stopAudio();
      setPlayingReminderTrack(null);
    } else {
      soundService.stopAudio();
      setAuditioningVoice(null);
      setAuditioningFajrVoice(null);
      setAuditioningIqama(null);
      setMusaharatiPreviewId(null);
      setMusaharatiPreviewState('idle');
      setPlayingReminderTrack(trackId);
      soundService.playTrack(filePath, trackId, category, () => setPlayingReminderTrack(null));
    }
  };

  const handleMusaharatiPlayPause = (trackId: string, filePath: string) => {
    if (musaharatiPreviewId === trackId && musaharatiPreviewState === 'playing') {
      if (soundService.pauseAudio()) {
        setMusaharatiPreviewState('paused');
      }
      return;
    }
    if (musaharatiPreviewId === trackId && musaharatiPreviewState === 'paused') {
      if (soundService.resumeAudio()) {
        setMusaharatiPreviewState('playing');
        return;
      }
    }
    // Start a fresh preview (automatically stops any previously playing track)
    soundService.stopAudio();
    setAuditioningVoice(null);
    setAuditioningFajrVoice(null);
    setAuditioningIqama(null);
    setPlayingReminderTrack(null);
    setMusaharatiPreviewId(trackId);
    setMusaharatiPreviewState('playing');
    soundService.playTrack(filePath, trackId, 'musaharati', () => {
      setMusaharatiPreviewId(null);
      setMusaharatiPreviewState('idle');
    });
  };

  const handleStopMusaharatiPreview = () => {
    soundService.stopAudio();
    setMusaharatiPreviewId(null);
    setMusaharatiPreviewState('idle');
  };

  const handleSaveMusaharatiSelection = () => {
    void commitAllPendingSettings('ramadan_fasting');
  };

  const applyLocationToApp = (city: CityLocation, sourceLabel?: string) => {
    setDraftUser((prev) => ({
      ...prev,
      city,
      calculationMethod: prev.calculationMethodManuallySelected
        ? resolveCalculationMethodId(prev.calculationMethod)
        : resolveRecommendedMethodForCity(city, prev.calculationMethod),
    }));
    setManualLatInput(String(city.latitude));
    setManualLngInput(String(city.longitude));
    setManualCityNameInput(city.name || '');
    setSelectedCountry(city.country);
    setSelectedState(city.state || '');
    showToast(
      `تم تحديد الموقع مؤقتاً: ${city.name}${
        sourceLabel ? ` (${sourceLabel})` : ''
      } — اضغط «حفظ التعديلات» لتثبيته`
    );
  };

  const handleDetectGps = () => {
    setDetectingGps(true);
    setGpsNotice(null);
    setGpsError(null);

    detectSmartGpsLocation(
      (detectedCity, message) => {
        setDetectingGps(false);
        setPendingGpsCity(detectedCity);
        setLastSavedGps(getLastSuccessfulGpsLocation());
        setGpsNotice(message);
      },
      (errorMsg) => {
        setDetectingGps(false);
        setGpsError(errorMsg);
        setLastSavedGps(getLastSuccessfulGpsLocation());
      },
      { autoSaveActiveLocation: false }
    );
  };

  const handleOnlineWorldSearch = async () => {
    const q = citySearch.trim();
    if (q.length < 2) {
      setOnlineSearchNotice('اكتب حرفين على الأقل للبحث العالمي عبر OpenStreetMap.');
      return;
    }
    setOnlineSearching(true);
    setOnlineSearchNotice(null);
    const countryCode = worldCountries.find((c) => c.country === selectedCountry)?.countryCode;
    const results = await searchGlobalLocationsOnline(q, countryCode);
    setOnlineSearching(false);
    setOnlineSearchResults(results);
    if (results.length === 0) {
      setOnlineSearchNotice('لم يتم العثور على نتائج إضافية أونلاين أو الاتصال غير متاح حاليًا.');
    } else {
      setOnlineSearchNotice(`✓ تم العثور على ${results.length} موقع إضافي وحفظها محليًا للاستخدام دون إنترنت.`);
    }
  };

  const toggleGroup = (groupId: string) => {
    soundService.stopAudio();
    setAuditioningVoice(null);
    setAuditioningFajrVoice(null);
    setAuditioningIqama(null);
    setPlayingReminderTrack(null);
    setExpandedGroup((prev) => (prev === groupId ? null : groupId));
  };

  const ramadanPrayers = calculatePrayerTimes(
    draftUser.city,
    new Date(),
    draftUser.calculationMethod,
    draftUser.asrJuristicMethod || 'standard',
    draftUser.manualPrayerAdjustments || {},
    dstMode,
    draftUser.highLatitudeRule || 'angle_based'
  );
  const nightThirds = calculateNightThirds(
    draftUser.city,
    new Date(),
    draftUser.calculationMethod,
    draftUser.asrJuristicMethod || 'standard',
    draftUser.manualPrayerAdjustments || {},
    dstMode,
    draftUser.highLatitudeRule || 'angle_based'
  );
  const todayFajrPrayer = ramadanPrayers.find((p) => p.key === 'fajr');
  const todayMaghribPrayer = ramadanPrayers.find((p) => p.key === 'maghrib');
  const imsakLeadMins = reminderSettings.imsakReminder?.minutesBeforeFajr ?? 10;
  const imsakTimeFormatted = todayFajrPrayer
    ? new Date(todayFajrPrayer.timestamp.getTime() - imsakLeadMins * 60000).toLocaleTimeString(
        currentLang === 'ar' ? 'ar-EG' : 'en-US',
        { hour: '2-digit', minute: '2-digit' }
      )
    : '--:--';
  const iftarTimeFormatted = todayMaghribPrayer?.time || '--:--';

  // All 10 Widgets (including dedicated About App section)
  const widgetsList = [
    {
      id: 'profile',
      order: 1,
      title: t.settingsProfile,
      subtitle: profileNameInput || draftUser.name || 'أحمد محمد',
      iconImg: '/assets/aistudio/1794629378091_86ac864e.jpg',
      badge: isRtl ? 'الحساب' : 'Profile',
      color: 'from-emerald-700 to-teal-800',
    },
    {
      id: 'permissions',
      order: 2,
      title: t.settingsPermissions,
      subtitle: isRtl
        ? 'الأذونات الدقيقة • تحسين البطارية • الإشعارات'
        : 'Exact Alarms • Battery Whitelist • Notifications',
      iconImg: '/assets/settings_icons/icon_permissions.jpg',
      badge: isRtl ? 'أمان وخلفية' : 'Background',
      color: 'from-amber-700 to-amber-900',
    },
    {
      id: 'location_time',
      order: 3,
      title: t.settingsLocationTime,
      subtitle: `${draftUser.city.name} (${draftUser.city.country}) • ${
        dstMode === 'summer'
          ? (isRtl ? 'صيفي' : 'Summer')
          : dstMode === 'winter'
          ? (isRtl ? 'شتوي' : 'Standard')
          : (isRtl ? 'تلقائي' : 'Auto')
      }`,
      iconImg: '/assets/settings_icons/icon_location.jpg',
      badge: isRtl ? 'فلكي دقيق' : 'Location',
      color: 'from-emerald-800 to-emerald-950',
    },
    {
      id: 'language_appearance',
      order: 4,
      title: t.settingsLanguage,
      subtitle: `${SUPPORTED_LANGUAGES.find((l) => l.code === currentLang)?.nativeName || 'العربية'} (${SUPPORTED_LANGUAGES.find((l) => l.code === currentLang)?.name})`,
      iconImg: '/assets/settings_icons/icon_language.jpg',
      badge: isRtl ? 'اللغة' : 'Language',
      color: 'from-blue-700 to-indigo-900',
    },
    {
      id: 'azan_iqama',
      order: 5,
      title: t.settingsAzan,
      subtitle: `${draftUser.autoPlayAzan !== false ? (isRtl ? 'الأذان التلقائي: مفعّل' : 'Auto Azan: On') : (isRtl ? 'الأذان صامت' : 'Silent')} • ${
        getCombinedAzanVoices(true).find((v) => v.id === draftUser.fajrAzanVoice)?.name ||
        getCombinedAzanVoices(false).find((v) => v.id === draftUser.azanVoice)?.name ||
        'الشيخ عبد الباسط عبد الصمد'
      }`,
      iconImg: '/assets/aistudio/1794629551290_c4ed90c5.jpg',
      badge: isRtl ? 'أصوات ومواقيت' : 'Azan Audio',
      color: 'from-teal-800 to-emerald-900',
    },
    {
      id: 'azkar_reminders',
      order: 6,
      title: t.settingsAzkar,
      subtitle: isRtl
        ? `الصباح ${reminderSettings.morningAzkar.startTime} • المساء ${reminderSettings.eveningAzkar.startTime} • قيام الليل ${
            extSetup.qiyamNightAlertEnabled ? extSetup.qiyamNightTime : 'معطل'
          }`
        : `Morning ${reminderSettings.morningAzkar.startTime} • Evening ${reminderSettings.eveningAzkar.startTime} • Qiyam ${
            extSetup.qiyamNightAlertEnabled ? extSetup.qiyamNightTime : 'Off'
          }`,
      iconImg: '/assets/settings_icons/icon_azkar.jpg',
      badge: isRtl ? 'تنبيهات وأذكار' : 'Azkar & Qiyam',
      color: 'from-emerald-700 to-green-900',
    },
    {
      id: 'ramadan_fasting',
      order: 7,
      title: t.settingsRamadan,
      subtitle: isRtl
        ? `الإفطار: ${iftarTimeFormatted} • الإمساك: ${imsakTimeFormatted} • مدفع الإفطار والمسحراتي`
        : `Iftar: ${iftarTimeFormatted} • Imsak: ${imsakTimeFormatted}`,
      iconImg: '/assets/settings_icons/icon_ramadan.jpg',
      badge: isRtl ? 'صيام ومدفع' : 'Ramadan',
      color: 'from-amber-800 to-yellow-950',
    },
    {
      id: 'privacy_policy',
      order: 8,
      title: t.settingsPrivacy,
      subtitle: isRtl
        ? 'المصادر المعتمدة • حماية بياناتك وأمانها دون إنترنت'
        : 'Verified Sources • 100% Offline',
      iconImg: '/assets/aistudio/1794629233882_237cc7a3.jpg',
      badge: isRtl ? 'أمان تام' : 'Privacy',
      color: 'from-emerald-900 to-teal-950',
    },
    {
      id: 'about_app',
      order: 9,
      title: t.settingsAbout,
      subtitle: t.settingsAboutSub,
      iconImg: '/assets/icons/rafeeq-icon-192.png',
      badge: isRtl ? 'معلومات التطبيق' : 'About',
      color: 'from-emerald-800 to-teal-950',
    },
    {
      id: 'about_reset',
      order: 10,
      title: t.settingsLogout,
      subtitle: t.settingsLogoutSub,
      iconImg: '/assets/settings_icons/icon_logout.jpg',
      badge: isRtl ? 'إعادة ضبط' : 'Reset',
      color: 'from-rose-700 to-red-900',
    },
  ];

  const currentActiveWidget = widgetsList.find((w) => w.id === activeWidgetId);

  return (
    <>
      <div className="fixed inset-0 z-50 w-screen h-[100dvh] bg-[#D9E4C8] flex flex-col overflow-hidden animate-fadeIn">
        {/* SINGLE SCROLL CONTAINER with Integrated Synchronized Settings Background */}
        <div
          className="relative z-10 w-full h-full overflow-y-auto overflow-x-hidden smooth-scroll-container scrollbar-none"
          dir={isRtl ? 'rtl' : 'ltr'}
        >
          <div className="relative min-h-full w-full flex flex-col justify-between pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
            <img
              src="/assets/aistudio/_______________________c271e9db.png"
              alt="خلفية الإعدادات"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover object-top pointer-events-none select-none z-0"
            />
            <div className="relative z-10 flex-1 flex flex-col">
            {/* TRANSPARENT TOP CONTROLS + UNIFIED IVORY-GOLD PILL «الإعدادات / Settings» */}
            <div className="relative w-full shrink-0 px-3 pt-2 pb-1 flex flex-col items-center">
              {/* Top corner controls leaving central mosque clear */}
              <div className="w-full flex items-center justify-between">
                {/* Right side in RTL: Subpage Back Button */}
                <div>
                  {activeWidgetId && (
                    <button
                      type="button"
                      onClick={() => requestSettingsNavigation({ type: 'subpage_back' })}
                      className="moazen-widget px-3 py-1 rounded-full text-[#104B40] text-xs font-black flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-sm border border-[#D6C18D] hover:border-[#C5A059]"
                    >
                      {isRtl ? (
                        <ChevronRight className="w-4 h-4 text-[#104B40]" />
                      ) : (
                        <ChevronLeft className="w-4 h-4 text-[#104B40]" />
                      )}
                      <span>{isRtl ? 'الرجوع' : t.setupBack}</span>
                    </button>
                  )}
                </div>

                {/* Left side in RTL: Language Switch & Close */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() =>
                      requestSettingsNavigation({
                        type: 'switch_widget',
                        widgetId: 'language_appearance',
                        expandedGroup: 'lang_group_1',
                      })
                    }
                    className="moazen-widget px-2.5 py-1 rounded-full text-[#104B40] text-xs font-black flex items-center gap-1 transition-all cursor-pointer shadow-sm border border-[#D6C18D] hover:border-[#C5A059]"
                    title={t.settingsChangeLangTitle}
                  >
                    <Languages className="w-3.5 h-3.5 text-[#104B40]" />
                    <span>{SUPPORTED_LANGUAGES.find((l) => l.code === currentLang)?.flag || '🌐'}</span>
                  </button>

                  <button
                    onClick={() => requestSettingsNavigation({ type: 'close' })}
                    className="moazen-widget w-8 h-8 rounded-full text-[#104B40] flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-sm border border-[#D6C18D] hover:border-[#C5A059]"
                    title={t.closeBtn}
                  >
                    <X className="w-4 h-4 text-[#104B40]" />
                  </button>
                </div>
              </div>

              {/* Clearance beneath top illuminated mosque silhouette so Title Pill aligns directly on the golden curved line while keeping all 10 stacked widgets fit cleanly */}
              <div className={`${!activeWidgetId ? 'h-[clamp(58px,9dvh,88px)]' : 'h-4 sm:h-6'} w-full pointer-events-none`} />

              {/* Centered Unified Ivory-Cream Pill with Light Gold Border & Subtle Islamic Ornament */}
              <div className="moazen-widget w-[54%] max-w-[230px] h-8.5 sm:h-9.5 rounded-full border-[1.5px] border-[#D6C18D] shadow-md flex items-center justify-center px-3 pointer-events-none select-none">
                <AutoFitBannerTitle
                  text={activeWidgetId && currentActiveWidget ? currentActiveWidget.title : t.settingsTitle}
                  isRootTitle={!(activeWidgetId && currentActiveWidget)}
                />
              </div>
            </div>

            {/* SAVE NOTIFICATION TOAST */}
            {azkarSaveToast && (
              <div className="bg-[#104B40] text-white text-xs font-bold py-2 px-4 text-center shrink-0 shadow-md animate-fadeIn sticky top-0 z-30">
                {toastMessage}
              </div>
            )}
            {saveStatusBanner?.type === 'error' && (
              <div
                role="alert"
                className="mx-3 mt-2 p-3 rounded-2xl text-xs font-bold flex items-center gap-2 bg-rose-50 text-rose-900 border border-rose-300 shadow-md sticky top-2 z-30"
              >
                <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
                <span>{saveStatusBanner.message}</span>
              </div>
            )}

            {/* CONTENT AREA */}
            <div
              className={`max-w-5xl mx-auto w-full px-3 sm:px-5 flex-1 flex flex-col ${
                !activeWidgetId ? 'justify-between py-0.5 sm:py-1.5' : 'justify-start py-2.5 sm:py-4'
              }`}
            >
              {/* VIEW MODE 1: MAIN SETTINGS OVERVIEW (All 10 creamy-ivory glass widgets with slightly taller rows + bottom clearance showing the green mosque art) */}
              {!activeWidgetId ? (
                <div className="animate-fadeIn max-w-2xl mx-auto w-full mt-1.5 mb-auto pb-[clamp(64px,11dvh,104px)]">
                  <div className="flex flex-col gap-[4.5px] sm:gap-[5px]">
                    {widgetsList.map((sec) => (
                      <div
                        key={sec.id}
                        onClick={() => {
                          setActiveWidgetId(sec.id);
                          setExpandedGroup(null);
                        }}
                        className="moazen-widget rounded-xl px-2.5 py-[5.5px] sm:px-3 sm:py-[6.5px] min-h-[38px] sm:min-h-[41px] border border-[#D6C18D] flex items-center justify-between cursor-pointer transition-all active:scale-[0.99] group hover:border-[#C5A059]"
                      >
                        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                          {/* Framed Square Icon filled 100% edge-to-edge */}
                          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#0B1412] border border-[#D6C18D] shadow-sm p-0 shrink-0 overflow-hidden flex items-center justify-center group-hover:scale-105 transition-transform">
                            <img
                              src={sec.iconImg}
                              alt={sec.title}
                              className="w-full h-full object-cover object-center block"
                            />
                          </div>

                          <span className="text-[10px] sm:text-xs font-black w-5 h-5 rounded-full bg-[#6AA06E]/25 border border-[#6AA06E]/45 text-[#104B40] flex items-center justify-center shrink-0">
                            {sec.order}
                          </span>

                          <div className="min-w-0 flex-1 flex items-center gap-2">
                            <h4 className="text-[11.5px] sm:text-[12.5px] font-black text-[#104B40] leading-tight truncate">
                              {sec.title}
                            </h4>
                            <span className="hidden sm:inline text-[11px] text-[#4B5B58] truncate font-sans">
                              — {sec.subtitle}
                            </span>
                          </div>
                        </div>

                        <div className="w-5.5 h-5.5 rounded-full bg-[#EDE2C8]/90 border border-[#D6C18D] flex items-center justify-center shrink-0 mx-0.5 group-hover:bg-[#104B40] group-hover:text-white transition-colors">
                          {isRtl ? (
                            <ChevronLeft className="w-3 h-3 text-[#104B40] group-hover:text-white" />
                          ) : (
                            <ChevronRight className="w-3 h-3 text-[#104B40] group-hover:text-white" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                /* VIEW MODE 2: DEDICATED WIDGET SUBPAGE */
                <div className="space-y-3 pb-6 animate-fadeIn">
                  {/* Subpage Breadcrumb Header Card */}
                  {currentActiveWidget && (
                    <div className="moazen-widget rounded-2xl p-3 border border-[#D6C18D] shadow-2xs flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#0B1412] border-2 border-[#D6C18D] p-0 shrink-0 overflow-hidden flex items-center justify-center">
                          <img
                            src={currentActiveWidget.iconImg}
                            alt={currentActiveWidget.title}
                            className="w-full h-full object-cover scale-[1.16] object-center block"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-bold text-[#104B40] bg-[#EDE2C8] px-2 py-0.5 rounded-full border border-[#D6C18D]">
                              {currentActiveWidget.badge}
                            </span>
                            <h3 className="text-sm font-black text-[#104B40] truncate">
                              {currentActiveWidget.title}
                            </h3>
                          </div>
                          <p className="text-[11px] text-[#4B5B58] mt-0.5 font-sans truncate">
                            {currentActiveWidget.subtitle}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => requestSettingsNavigation({ type: 'subpage_back' })}
                        className="moazen-widget shrink-0 px-3 py-1.5 rounded-xl border border-[#D6C18D] text-[#104B40] text-xs font-black transition-all cursor-pointer shadow-xs hover:border-[#C5A059] active:scale-95"
                      >
                        {t.allSettingsLabel}
                      </button>
                    </div>
                  )}


                {/* 1. Profile Widget Subpage */}
                {activeWidgetId === 'profile' && (
                  <div className="space-y-2.5">
                    {/* Group 1: Username & Profile Name */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('profile_name')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <span className="text-xs font-black text-gray-900">
                          تعديل اسم المستخدم وبيانات الحساب
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'profile_name' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'profile_name' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-2">
                          <label className="text-xs font-bold text-gray-700 block">
                            اسم المستخدم:
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={profileNameInput}
                              onChange={(e) => {
                                const val = e.target.value;
                                setProfileNameInput(val);
                                setDraftUser((prev) => ({ ...prev, name: val }));
                              }}
                              className="flex-1 p-2.5 text-xs bg-white border border-gray-200 rounded-xl font-bold text-right"
                            />
                            <button
                              type="button"
                              onClick={() => void commitAllPendingSettings('profile')}
                              className="bg-[#104B40] hover:bg-[#0B3D35] text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer shadow-xs"
                            >
                              حفظ
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 2: First-Time Onboarding Wizard */}
                    {onOpenFirstTimeSetup && (
                      <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                        <button
                          type="button"
                          onClick={() => toggleGroup('profile_setup')}
                          className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                        >
                          <span className="text-xs font-black text-gray-900">
                            معالج إعداد التطبيق لأول مرة (الموقع، التوقيت، الأذان)
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-gray-500 transition-transform ${
                              expandedGroup === 'profile_setup' ? 'rotate-180 text-[#104B40]' : ''
                            }`}
                          />
                        </button>
                        {expandedGroup === 'profile_setup' && (
                          <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 flex items-center justify-between">
                            <span className="text-xs text-gray-600">
                              إعادة تشغيل معالج البدء لضبط المدينة وصوت المؤذن.
                            </span>
                            <button
                              onClick={() =>
                                requestSettingsNavigation({ type: 'open_first_time_setup' })
                              }
                              className="bg-[#104B40] hover:bg-[#0B3D35] text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer shadow-xs"
                            >
                              تشغيل المعالج الآن
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* 2. Permissions Widget Subpage */}
                {activeWidgetId === 'permissions' && (
                  <div className="space-y-2.5">
                    {/* Group 1: Battery Whitelist */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('perm_battery')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <span className="text-xs font-black text-gray-900">
                          استثناء التطبيق من قيود توفير طاقة البطارية
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'perm_battery' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'perm_battery' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-2">
                          <p className="text-[11px] text-gray-600 leading-relaxed font-sans">
                            ضروري لضمان انطلاق صوت الأذان في موعده الدقيق عند إغلاق التطبيق وقفل
                            الهاتف دون أن يوقفه نظام الأندرويد لتوفير الطاقة.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                typeof window !== 'undefined' &&
                                (window as any).AndroidBridge?.requestIgnoreBatteryOptimizations
                              ) {
                                (window as any).AndroidBridge.requestIgnoreBatteryOptimizations();
                              } else {
                                showToast(
                                  'تطبيق الأندرويد: يرجى فتح الإعدادات > البطارية > استثناء التطبيق'
                                );
                              }
                            }}
                            className="moazen-widget w-full p-2.5 border border-[#104B40]/30 rounded-xl text-xs font-bold text-[#104B40] flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
                          >
                            <ShieldCheck className="w-4 h-4 text-[#104B40]" />
                            <span>فتح إعدادات تحسين البطارية على هاتفك</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Group 2: Exact Alarms */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('perm_alarms')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <span className="text-xs font-black text-gray-900">
                          إذن التنبيهات الدقيقة (Exact Alarms - AlarmManager)
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'perm_alarms' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'perm_alarms' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-2">
                          <p className="text-[11px] text-gray-600 leading-relaxed font-sans">
                            يستخدم نظام AlarmManager في نظام أندرويد لجدولة الأذان بالثانية.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                typeof window !== 'undefined' &&
                                (window as any).AndroidBridge?.openExactAlarmSettings
                              ) {
                                (window as any).AndroidBridge.openExactAlarmSettings();
                              } else {
                                showToast('التنبيهات الدقيقة: مفعّلة عبر AlarmManager');
                              }
                            }}
                            className="moazen-widget w-full p-2.5 border border-[#104B40]/30 rounded-xl text-xs font-bold text-[#104B40] flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
                          >
                            <Clock className="w-4 h-4 text-[#104B40]" />
                            <span>تأكيد تفعيل إذن التنبيهات الدقيقة</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Group 3: Comprehensive Wizard */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => setPermissionsModalOpen(true)}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer bg-gradient-to-r from-emerald-50 to-teal-50 hover:from-emerald-100/70 hover:to-teal-100/70"
                      >
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-[#104B40]" />
                          <span className="text-xs font-black text-[#104B40]">
                            فتح المعالج الشامل لفحص وتفعيل كافة الأذونات
                          </span>
                        </div>
                        <ChevronLeft className="w-4 h-4 text-[#104B40]" />
                      </button>
                    </div>
                  </div>
                )}

                {/* 3. Location & Time Subpage */}
                {activeWidgetId === 'location_time' && (
                  <div className="space-y-2.5">
                    {/* Current Active Location Summary Strip */}
                    <div className="moazen-widget rounded-2xl p-3.5 border border-[#104B40]/20 shadow-2xs flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#104B40] flex items-center justify-center shrink-0">
                          <MapPin className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-bold text-gray-500">الموقع النشط حاليًا:</span>
                            {draftUser.city.isSavedLocation && (
                              <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300">
                                موقع محفوظ
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-black text-[#172A28] truncate">
                            {draftUser.city.name} — {draftUser.city.country}
                            {draftUser.city.state && !draftUser.city.name.includes(draftUser.city.state) ? ` (${draftUser.city.state})` : ''}
                          </p>
                          <p className="text-[10px] text-gray-500 font-mono">
                            {draftUser.city.latitude.toFixed(4)}°, {draftUser.city.longitude.toFixed(4)}°
                            {draftUser.city.district ? ` • ${draftUser.city.district}` : ''}
                            {draftUser.city.neighborhood ? ` • ${draftUser.city.neighborhood}` : ''}
                            {draftUser.city.street ? ` • ${draftUser.city.street}` : ''}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Group 1: GPS Auto Detection (Detailed Hierarchy + Safe Fallback + Explicit Confirm) */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('loc_gps')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <span className="text-xs font-black text-gray-900">
                          الكشف التلقائي عن الموقع الدقيق عبر GPS (هجين مع الشبكة)
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'loc_gps' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'loc_gps' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-2.5">
                          <button
                            type="button"
                            onClick={handleDetectGps}
                            disabled={detectingGps}
                            className="w-full py-2.5 px-4 rounded-xl bg-[#104B40] hover:bg-[#0B3D35] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer disabled:opacity-50"
                          >
                            <Compass
                              className={`w-4 h-4 text-amber-300 ${detectingGps ? 'animate-spin' : ''}`}
                            />
                            <span>
                              {detectingGps
                                ? 'جاري تحديد موقعك الجغرافي الدقيق عبر GPS...'
                                : 'تحديد الموقع الجغرافي الدقيق الآن عبر GPS'}
                            </span>
                          </button>

                          {/* Detected GPS Details & Explicit Confirmation Card */}
                          {pendingGpsCity && (
                            <div className="moazen-widget p-3 border-2 border-[#104B40]/30 rounded-xl space-y-2 shadow-2xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-black text-[#104B40] flex items-center gap-1.5">
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                  {pendingGpsCity.isSavedLocation
                                    ? 'استرجاع آخر موقع محفوظ (موقع محفوظ)'
                                    : 'تم رصد موقعك الجغرافي عبر GPS'}
                                </span>
                                <span
                                  className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                                    pendingGpsCity.isSavedLocation
                                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                      : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                  }`}
                                >
                                  {pendingGpsCity.isSavedLocation ? 'موقع محفوظ' : 'GPS مباشر'}
                                </span>
                              </div>

                              <div className="grid grid-cols-2 gap-1.5 text-[11px] bg-[#FAF8F5] p-2.5 rounded-lg border border-gray-200/80">
                                <div>
                                  <span className="text-gray-500">الدولة: </span>
                                  <strong className="text-gray-900">{pendingGpsCity.country}</strong>
                                </div>
                                <div>
                                  <span className="text-gray-500">المحافظة/المنطقة: </span>
                                  <strong className="text-gray-900">{pendingGpsCity.state || '—'}</strong>
                                </div>
                                <div>
                                  <span className="text-gray-500">المدينة/المركز: </span>
                                  <strong className="text-gray-900">{pendingGpsCity.name}</strong>
                                </div>
                                <div>
                                  <span className="text-gray-500">المنطقة/الحي: </span>
                                  <strong className="text-gray-900">
                                    {[pendingGpsCity.district, pendingGpsCity.neighborhood]
                                      .filter(Boolean)
                                      .join(' • ') || '—'}
                                  </strong>
                                </div>
                                {pendingGpsCity.street && (
                                  <div className="col-span-2">
                                    <span className="text-gray-500">الشارع: </span>
                                    <strong className="text-gray-900">{pendingGpsCity.street}</strong>
                                  </div>
                                )}
                                <div className="col-span-2 font-mono text-[10.5px] text-[#104B40]">
                                  الإحداثيات: {pendingGpsCity.latitude.toFixed(5)}°, {pendingGpsCity.longitude.toFixed(5)}°
                                  {pendingGpsCity.accuracyMeters ? ` (±${pendingGpsCity.accuracyMeters}م)` : ''}
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    applyLocationToApp(
                                      pendingGpsCity,
                                      pendingGpsCity.isSavedLocation ? 'موقع محفوظ' : 'GPS مباشر'
                                    );
                                    setPendingGpsCity(null);
                                  }}
                                  className="flex-1 py-2 px-3 rounded-lg bg-[#104B40] hover:bg-[#0B3D35] text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <Check className="w-4 h-4 text-amber-300" />
                                  <span>اعتماد وتحديث المواقيت والقبلة والتقويم</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingGpsCity(null)}
                                  className="py-2 px-3 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold cursor-pointer"
                                >
                                  إلغاء
                                </button>
                              </div>
                            </div>
                          )}

                          {gpsNotice && !pendingGpsCity && (
                            <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-xl text-xs font-bold flex items-center justify-between">
                              <span>{gpsNotice}</span>
                              <button
                                type="button"
                                onClick={() => setGpsNotice(null)}
                                className="font-bold text-gray-500 px-1"
                              >
                                ×
                              </button>
                            </div>
                          )}

                          {/* Error Card with Retry, Last Saved GPS ("موقع محفوظ"), and Manual Selection */}
                          {gpsError && (
                            <div className="p-3 bg-rose-50/90 border border-rose-200 rounded-xl space-y-2">
                              <p className="text-xs font-bold text-rose-900 flex items-start gap-1.5">
                                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                                <span>{gpsError}</span>
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  onClick={handleDetectGps}
                                  className="px-3 py-1.5 rounded-lg bg-[#104B40] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <RefreshCw className="w-3.5 h-3.5" />
                                  <span>إعادة المحاولة</span>
                                </button>
                                {lastSavedGps && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPendingGpsCity(lastSavedGps);
                                      setGpsError(null);
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-[11px] font-bold cursor-pointer"
                                  >
                                    استخدام آخر موقع محفوظ (موقع محفوظ)
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setExpandedGroup('loc_world')}
                                  className="px-3 py-1.5 rounded-lg bg-white border border-gray-300 text-gray-800 text-[11px] font-bold cursor-pointer"
                                >
                                  الاختيار اليدوي من الخريطة العالمية
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Group 2: Prayer Calculation Method & Asr Juristic */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('loc_method')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <span className="text-xs font-black text-gray-900">
                          طريقة حساب المواقيت الفلكية والمذهب الفقهي
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'loc_method' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'loc_method' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-3">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <label className="text-xs text-gray-700 font-bold block">
                                الهيئة الفلكية المعتمدة:
                              </label>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                  draftUser.calculationMethodManuallySelected
                                    ? 'bg-emerald-50 text-[#104B40] border-emerald-200'
                                    : 'bg-amber-50 text-amber-900 border-amber-200'
                                }`}
                              >
                                {draftUser.calculationMethodManuallySelected
                                  ? 'مثبّت يدوياً (لا يتغير بتغيير الموقع)'
                                  : 'مقترح تلقائياً حسب المدينة'}
                              </span>
                            </div>
                            <select
                              value={draftUser.calculationMethod}
                              onChange={(e) => {
                                const methodId = resolveCalculationMethodId(e.target.value);
                                setDraftUser((prev) => ({
                                  ...prev,
                                  calculationMethod: methodId,
                                  calculationMethodManuallySelected: true,
                                }));
                              }}
                              className="w-full p-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none min-h-[44px]"
                            >
                              {CALCULATION_METHODS.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.name}
                                </option>
                              ))}
                            </select>
                            {draftUser.calculationMethodManuallySelected && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDraftUser((prev) => ({
                                    ...prev,
                                    calculationMethodManuallySelected: false,
                                    calculationMethod: resolveRecommendedMethodForCity(
                                      prev.city,
                                      prev.calculationMethod
                                    ),
                                  }));
                                }}
                                className="text-[11px] font-bold text-[#104B40] underline cursor-pointer"
                              >
                                إعادة التفعيل التلقائي حسب المدينة (
                                {(() => {
                                  const autoId = isEgyptCity(draftUser.city)
                                    ? 'egypt'
                                    : draftUser.city?.recommendedMethod
                                    ? resolveCalculationMethodId(draftUser.city.recommendedMethod)
                                    : '';
                                  return autoId
                                    ? CALCULATION_METHODS.find((m) => m.id === autoId)?.name || 'الافتراضية'
                                    : 'الافتراضية';
                                })()}
                                )
                              </button>
                            )}
                          </div>

                          <div className="space-y-1">
                            <label className="text-xs text-gray-700 font-bold block">
                              مذهب حساب صلاة العصر:
                            </label>
                            <select
                              value={draftUser.asrJuristicMethod || 'standard'}
                              onChange={(e) => {
                                const val = e.target.value as 'standard' | 'hanafi';
                                setDraftUser((prev) => ({
                                  ...prev,
                                  asrJuristicMethod: val,
                                }));
                              }}
                              className="moazen-widget w-full p-2.5 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none"
                            >
                              {ASR_METHODS.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="text-xs text-gray-700 font-bold block">
                              حساب خطوط العرض العليا والمناطق القطبية:
                            </label>
                            <select
                              value={draftUser.highLatitudeRule || 'angle_based'}
                              onChange={(e) => {
                                const rule = e.target.value as HighLatitudeRule;
                                setDraftUser((prev) => ({
                                  ...prev,
                                  highLatitudeRule: rule,
                                }));
                              }}
                              className="moazen-widget w-full p-2.5 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none"
                            >
                              {HIGH_LATITUDE_RULES.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.name}
                                </option>
                              ))}
                            </select>
                            <p className="text-[10px] text-[#4B5B58] font-medium">
                              {HIGH_LATITUDE_RULES.find(
                                (r) => r.id === (draftUser.highLatitudeRule || 'angle_based')
                              )?.description}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 2.5: Manual Latitude & Longitude Entry */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('loc_coords')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <span className="text-xs font-black text-gray-900">
                          إدخال الإحداثيات الجغرافية يدويًا (خط العرض والطول لأي مكان بالعالم)
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'loc_coords' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'loc_coords' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-2.5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div>
                              <label className="text-[11px] font-bold text-gray-700 block mb-1">
                                خط العرض (Latitude: -90 إلى +90)
                              </label>
                              <input
                                type="number"
                                step="any"
                                min={-90}
                                max={90}
                                value={manualLatInput}
                                onChange={(e) => {
                                  setManualLatInput(e.target.value);
                                  setManualCoordError(null);
                                }}
                                placeholder="مثال: 59.9139"
                                className="w-full p-2 bg-white border border-gray-200 rounded-xl text-xs font-mono text-gray-900"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] font-bold text-gray-700 block mb-1">
                                خط الطول (Longitude: -180 إلى +180)
                              </label>
                              <input
                                type="number"
                                step="any"
                                min={-180}
                                max={180}
                                value={manualLngInput}
                                onChange={(e) => {
                                  setManualLngInput(e.target.value);
                                  setManualCoordError(null);
                                }}
                                placeholder="مثال: 10.7522"
                                className="w-full p-2 bg-white border border-gray-200 rounded-xl text-xs font-mono text-gray-900"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-[11px] font-bold text-gray-700 block mb-1">
                              اسم الموقع (اختياري)
                            </label>
                            <input
                              type="text"
                              value={manualCityNameInput}
                              onChange={(e) => setManualCityNameInput(e.target.value)}
                              placeholder="مثال: موقع مخصص / أوسلو"
                              className="w-full p-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-900"
                            />
                          </div>
                          {manualCoordError && (
                            <p className="text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
                              {manualCoordError}
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const latNum = parseFloat(manualLatInput);
                              const lngNum = parseFloat(manualLngInput);
                              if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
                                setManualCoordError('خط العرض غير صالح — يجب أن يكون بين -90 و +90.');
                                return;
                              }
                              if (!Number.isFinite(lngNum) || lngNum < -180 || lngNum > 180) {
                                setManualCoordError('خط الطول غير صالح — يجب أن يكون بين -180 و +180.');
                                return;
                              }
                              const absLat = Math.abs(latNum);
                              const recommendedMethod =
                                absLat >= 48
                                  ? 'mwl'
                                  : Math.abs(latNum - 26.8) <= 6 && Math.abs(lngNum - 30.8) <= 6
                                  ? 'egypt'
                                  : Math.abs(latNum - 24.0) <= 9 && Math.abs(lngNum - 45.0) <= 10
                                  ? 'makkah'
                                  : 'mwl';
                              const customCity: CityLocation = {
                                id: `custom_${latNum.toFixed(4)}_${lngNum.toFixed(4)}`,
                                name:
                                  manualCityNameInput.trim() ||
                                  `إحداثيات (${latNum.toFixed(2)}°, ${lngNum.toFixed(2)}°)`,
                                country: 'موقع يدوي',
                                latitude: latNum,
                                longitude: lngNum,
                                timezone: '',
                                recommendedMethod,
                                source: 'manual',
                                isSavedLocation: true,
                              };
                              setManualCoordError(null);
                              applyLocationToApp(customCity, 'إحداثيات يدوية');
                            }}
                            className="w-full py-2.5 px-4 rounded-xl bg-[#104B40] hover:bg-[#0B3D35] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                          >
                            <Check className="w-4 h-4 text-amber-300" />
                            <span>اعتماد الإحداثيات وتحديث المواقيت والقبلة</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Group 3: Daylight Saving Time (DST) */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('loc_dst')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <span className="text-xs font-black text-gray-900">
                          ضبط التوقيت الصيفي والشتوي (DST)
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'loc_dst' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'loc_dst' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-2">
                          <div className="moazen-widget grid grid-cols-3 gap-1.5 p-1 rounded-xl border border-gray-200">
                            {[
                              { id: 'auto', label: 'تلقائي (الهاتف)' },
                              { id: 'summer', label: 'صيفي (+60د)' },
                              { id: 'winter', label: 'شتوي قياسي' },
                            ].map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => handleSelectDstMode(m.id as DstMode)}
                                className={`py-2 px-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                                  dstMode === m.id
                                    ? 'bg-[#104B40] text-white shadow-xs'
                                    : 'text-gray-600 hover:text-gray-900'
                                }`}
                              >
                                {m.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 4: الإعدادات المتقدمة (Replaces manual adjustments accordion) */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => {
                          if (onOpenPrayerSettings) {
                            requestSettingsNavigation({
                              type: 'open_prayer_settings',
                              prayerKey: 'fajr',
                            });
                          }
                        }}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70 transition-colors"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-[#FAF8F5] border border-[#C5A059]/30 text-[#9E7B34] flex items-center justify-center shrink-0">
                            <SlidersHorizontal className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="text-xs font-black text-gray-900 block">
                              الإعدادات المتقدمة
                            </span>
                            <span className="text-[10.5px] text-gray-500 block">
                              تعديل وقت كل صلاة، صوت الأذان، التذكير، الإقامة، والوضع الصامت
                            </span>
                          </div>
                        </div>
                        <ChevronLeft className="w-4 h-4 text-gray-400 shrink-0" />
                      </button>
                    </div>

                    {/* Group 5: Global Countries, Regions & Cities Hierarchical Picker + Online Search */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('loc_world')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <div className="flex items-center gap-2">
                          <Globe className="w-4 h-4 text-[#104B40]" />
                          <span className="text-xs font-black text-gray-900">
                            قاعدة بيانات دول ومدن ومناطق العالم ({worldCountries.length} دولة وإقليم)
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'loc_world' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'loc_world' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-2.5">
                          {/* Step 1 & 2: Country -> Governorate / State */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <select
                              value={selectedCountry}
                              onChange={(e) => {
                                setSelectedCountry(e.target.value);
                                setSelectedState('');
                              }}
                              className="moazen-widget p-2.5 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none"
                            >
                              <option value="">🌍 كافة دول العالم ({worldCountries.length} دولة)</option>
                              {worldCountries.map((c) => (
                                <option key={`${c.countryCode}_${c.country}`} value={c.country}>
                                  [{c.countryCode}] {c.country} — {c.countryEn} ({c.cityCount})
                                </option>
                              ))}
                            </select>

                            <select
                              value={selectedState}
                              onChange={(e) => setSelectedState(e.target.value)}
                              disabled={!selectedCountry || worldRegions.length === 0}
                              className="p-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none disabled:opacity-50"
                            >
                              <option value="">
                                {selectedCountry
                                  ? `📍 كافة المناطق/المحافظات (${worldRegions.length})`
                                  : 'اختر الدولة أولاً لعرض المناطق'}
                              </option>
                              {worldRegions.map((reg) => (
                                <option key={reg.state} value={reg.state}>
                                  {reg.state} ({reg.cityCount})
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Step 3: Arabic/English Instant Search + Online OpenStreetMap Search */}
                          <div className="flex gap-2">
                            <div className="relative flex-1">
                              <Search className="w-3.5 h-3.5 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                placeholder="ابحث بالعربية أو الإنجليزية: مكة، الرياض، القاهرة، حي، قرية..."
                                value={citySearch}
                                onChange={(e) => setCitySearch(e.target.value)}
                                className="moazen-widget w-full pr-8 pl-3 py-2.5 border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-none focus:border-[#104B40]"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={handleOnlineWorldSearch}
                              disabled={onlineSearching || citySearch.trim().length < 2}
                              className="px-3 py-2 rounded-xl bg-[#104B40] hover:bg-[#0B3D35] text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${onlineSearching ? 'animate-spin' : ''}`} />
                              <span>بحث عالمي أونلاين</span>
                            </button>
                          </div>

                          {onlineSearchNotice && (
                            <p className="text-[11px] font-bold text-[#104B40] bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                              {onlineSearchNotice}
                            </p>
                          )}

                          {/* Combined Ranked Cities + Discovered Online Results */}
                          <div className="space-y-1 pt-1 max-h-56 overflow-y-auto pr-1">
                            {(onlineSearchResults.length > 0 && citySearch.trim()
                              ? [
                                  ...onlineSearchResults,
                                  ...filteredCities.filter(
                                    (fc) => !onlineSearchResults.some((or) => or.id === fc.id)
                                  ),
                                ]
                              : filteredCities
                            )
                              .slice(0, 120)
                              .map((city) => {
                                const isActive = draftUser.city?.id === city.id;
                                return (
                                  <button
                                    key={city.id}
                                    type="button"
                                    onClick={() => {
                                      const chosenCity: CityLocation = {
                                        id: city.id,
                                        name: city.name,
                                        nameEn: city.nameEn,
                                        country: city.country,
                                        countryEn: city.countryEn,
                                        countryCode: city.countryCode,
                                        state: city.state,
                                        stateEn: city.stateEn,
                                        district: city.district,
                                        neighborhood: city.neighborhood,
                                        street: city.street,
                                        latitude: city.latitude,
                                        longitude: city.longitude,
                                        timezone: city.timezone,
                                        recommendedMethod: city.recommendedMethod,
                                        source: city.source || 'offline',
                                        isSavedLocation: false,
                                      };
                                      applyLocationToApp(
                                        chosenCity,
                                        city.source === 'osm' ? 'بحث عالمي محفوظ' : 'قاعدة بيانات العالم'
                                      );
                                    }}
                                    className={`w-full p-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer text-right transition-colors ${
                                      isActive
                                        ? 'bg-[#ebf5f1] border-[#104B40] font-black'
                                        : 'bg-white hover:bg-emerald-50/70 border-gray-100'
                                    }`}
                                  >
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="font-bold text-gray-900">{city.name}</span>
                                        {city.nameEn && (
                                          <span className="text-[10px] text-gray-500 font-sans">
                                            ({city.nameEn})
                                          </span>
                                        )}
                                        {city.source === 'osm' && (
                                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                                            OSM
                                          </span>
                                        )}
                                      </div>
                                      <span className="text-[10px] text-gray-500 block">
                                        {city.country}
                                        {city.state ? ` • ${city.state}` : ''}
                                        {city.district ? ` • ${city.district}` : ''}
                                      </span>
                                    </div>
                                    <span className="text-[10px] text-gray-400 font-mono shrink-0 mr-2">
                                      {city.latitude.toFixed(2)}°, {city.longitude.toFixed(2)}°
                                    </span>
                                  </button>
                                );
                              })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 6: Egypt Governorates Selector (Offline) */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('loc_egypt')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <span className="text-xs font-black text-gray-900">
                          محافظات ومدن ومراكز جمهورية مصر العربية (شامل بدون إنترنت)
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'loc_egypt' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'loc_egypt' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-2">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <select
                              value={selectedEgyptGovId}
                              onChange={(e) => setSelectedEgyptGovId(e.target.value)}
                              className="p-2.5 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none"
                            >
                              {EGYPT_GOVERNORATES_DATA.map((gov) => (
                                <option key={gov.id} value={gov.id}>
                                  {gov.name} ({gov.locations.length} مركز/مدينة)
                                </option>
                              ))}
                            </select>

                            <input
                              type="text"
                              placeholder="ابحث بالاسم: دكرنس، بلقاس، طامية..."
                              value={egyptSearchQuery}
                              onChange={(e) => setEgyptSearchQuery(e.target.value)}
                              className="moazen-widget p-2.5 border border-gray-200 rounded-xl text-xs text-gray-800"
                            />
                          </div>

                          <div className="space-y-1 pt-1 max-h-44 overflow-y-auto pr-1">
                            {filteredEgyptLocations.map((loc) => (
                              <div
                                key={loc.id}
                                onClick={() => {
                                  const newCity: CityLocation = {
                                    id: loc.id,
                                    name: loc.name,
                                    nameEn: loc.nameEn,
                                    country: 'مصر',
                                    countryEn: 'Egypt',
                                    countryCode: 'EG',
                                    state: loc.governorate,
                                    stateEn: loc.governorateEn,
                                    district: loc.type,
                                    latitude: loc.latitude,
                                    longitude: loc.longitude,
                                    timezone: 'Africa/Cairo',
                                    recommendedMethod: 'egypt',
                                    source: 'offline',
                                    isSavedLocation: false,
                                  };
                                  applyLocationToApp(newCity, 'مصر - أوفلاين');
                                }}
                                className="moazen-widget p-2 rounded-xl border border-gray-100 text-xs flex items-center justify-between cursor-pointer"
                              >
                                <div>
                                  <span className="font-bold text-gray-800">{loc.name}</span>
                                  <span className="text-[10px] text-gray-500 mr-2">
                                    ({loc.governorate} • {loc.type})
                                  </span>
                                </div>
                                <span className="text-[10px] text-gray-400 font-mono">
                                  {loc.latitude.toFixed(2)}°, {loc.longitude.toFixed(2)}°
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 4. Language & Appearance Subpage */}
                {activeWidgetId === 'language_appearance' && (
                  <div className="space-y-2.5">
                    {/* Group 1: Language selection */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('lang_group_1')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <span className="text-xs font-black text-gray-900">
                          اختر لغة الواجهة من اللغات المعتمدة
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'lang_group_1' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'lang_group_1' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-2.5">
                          <button
                            type="button"
                            onClick={handleAutoDetectLanguage}
                            className="w-full bg-[#104B40] hover:bg-[#0B3D35] text-white text-xs font-bold py-2 rounded-xl cursor-pointer"
                          >
                            اعتماد لغة الهاتف تلقائياً
                          </button>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {SUPPORTED_LANGUAGES.map((lang) => {
                              const isSelected = currentLang === lang.code;
                              return (
                                <button
                                  key={lang.code}
                                  type="button"
                                  onClick={() => handleSelectLanguage(lang.code)}
                                  className={`p-3 rounded-xl border text-right flex items-center justify-between transition-all cursor-pointer ${
                                    isSelected
                                      ? 'bg-emerald-50 border-[#104B40] shadow-2xs'
                                      : 'bg-white border-gray-200 hover:bg-gray-50'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5">
                                    <span className="text-xl">{lang.flag}</span>
                                    <div>
                                      <span className="text-xs font-black text-gray-900 block">
                                        {lang.nativeName}
                                      </span>
                                      <span className="text-[10px] text-gray-500 font-sans">
                                        {lang.name}
                                      </span>
                                    </div>
                                  </div>
                                  {isSelected && <Check className="w-4 h-4 text-[#104B40]" />}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 5. Azan & Iqama Subpage */}
                {activeWidgetId === 'azan_iqama' && (
                  <div className="space-y-2.5">
                    {/* Azan Library Banner */}
                    {onOpenAzanLibrary && (
                      <button
                        type="button"
                        onClick={() => onOpenAzanLibrary()}
                        className="w-full p-3.5 rounded-2xl bg-gradient-to-r from-[#104B40] to-[#175F50] text-white border border-[#C5A059] shadow-sm flex items-center justify-between cursor-pointer hover:brightness-105 transition-all"
                      >
                        <div className="flex items-center gap-2.5 text-right">
                          <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                            <Volume2 className="w-5 h-5 text-[#F5D77F]" />
                          </div>
                          <div>
                            <span className="text-xs font-black block">مكتبة الأذانات السحابية</span>
                            <span className="text-[10px] text-[#E9DFC4] block">
                              معاينة وتحميل أذانات الحرمين وكبار المؤذنين للعمل دون إنترنت
                            </span>
                          </div>
                        </div>
                        <ChevronLeft className="w-4 h-4 text-[#F5D77F] shrink-0" />
                      </button>
                    )}

                    {/* Group 0: 7 Independent App Sound Sections */}
                    <div className="moazen-widget rounded-2xl border border-[#C59B3F] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('azan_7_sections')}
                        className="w-full p-3.5 min-h-[48px] flex items-center justify-between text-right cursor-pointer bg-amber-50/55 hover:bg-amber-50/85"
                      >
                        <div className="flex items-center gap-2">
                          <Volume2 className="w-4 h-4 text-[#104B40]" />
                          <span className="text-xs font-black text-[#104B40]">
                            إعدادات الأصوات المستقلة (الأقسام الـ 7 ومستوى الصوت)
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-[#104B40] transition-transform ${
                            expandedGroup === 'azan_7_sections' ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'azan_7_sections' && (
                        <div className="p-3.5 bg-[#FAF4E4]/85 border-t border-[#D6C18D]/60 space-y-2.5">
                          <p className="text-[11px] text-[#355A50] font-semibold">
                            تحكم مستقل كامل في الصوت ومستوى العلو والتشغيل أو الكتم لكل قسم من أقسام رفيق المسلم:
                          </p>
                          {(
                            [
                              {
                                key: 'fajrAzan',
                                title: '1. أذان الفجر',
                                subtitle: 'نداء الفجر «الصلاة خير من النوم»',
                                options: getCombinedAzanVoices(true).map((v) => ({ id: v.id, label: v.name })),
                              },
                              {
                                key: 'regularAzan',
                                title: '2. أذان باقي الصلوات',
                                subtitle: 'الظهر والعصر والمغرب والعشاء',
                                options: getCombinedAzanVoices(false).map((v) => ({
                                  id: v.id,
                                  label: v.name,
                                })),
                              },
                              {
                                key: 'prePrayer',
                                title: '3. التنبيه قبل الصلاة',
                                subtitle: 'تنبيه تذكيري قبل دخول الوقت',
                                options: PRE_PRAYER_AUDIO_OPTIONS.map((v) => ({
                                  id: v.id,
                                  label: v.title,
                                })),
                              },
                              {
                                key: 'azkar',
                                title: '4. أذكار الصباح',
                                subtitle: 'تلاوة أذكار الصباح (التحكم في أذكار المساء ضمن قسم التحكم في الأذكار)',
                                options: MORNING_AZKAR_AUDIO_OPTIONS.map((v) => ({
                                  id: v.id,
                                  label: v.title,
                                })),
                              },
                              {
                                key: 'tasbihDua',
                                title: '5. التسبيح والأدعية',
                                subtitle: 'صوت التسبيح والأدعية الصوتية',
                                options: SALAWAT_AUDIO_OPTIONS.map((v) => ({
                                  id: v.id,
                                  label: v.title,
                                })),
                              },
                              {
                                key: 'quran',
                                title: '6. القرآن والتلاوات',
                                subtitle: 'قارئ المصحف الشريف والمقارئ',
                                options: QURAN_RECITERS.map((r) => ({
                                  id: r.id,
                                  label: r.name,
                                })),
                              },
                              {
                                key: 'otherAlerts',
                                title: '7. التنبيهات والتذكيرات الأخرى',
                                subtitle: 'الإقامة والصلاة على النبي والتنبيهات',
                                options: IQAMA_VOICES.map((v) => ({
                                  id: v.id,
                                  label: `${v.name} — ${v.muezzin}`,
                                })),
                              },
                            ] as {
                              key: AppSoundSectionKey;
                              title: string;
                              subtitle: string;
                              options: { id: string; label: string }[];
                            }[]
                          ).map((sec) => {
                            const cfg = resolvedAppSounds[sec.key];
                            const isPreviewing = auditioningSoundSection === sec.key;
                            return (
                              <div
                                key={sec.key}
                                className="rounded-xl bg-[#FFFDF7] border border-[#C59B3F]/45 p-3 space-y-2 shadow-2xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <h4 className="text-xs font-black text-[#104B40] truncate">
                                      {sec.title}
                                    </h4>
                                    <p className="text-[10px] text-[#5C6E69] truncate">
                                      {sec.subtitle}
                                    </p>
                                  </div>
                                  <label className="flex items-center gap-1.5 min-h-[44px] px-1 cursor-pointer shrink-0">
                                    <span className="text-[10px] font-bold text-[#104B40]">
                                      {cfg.enabled ? 'مفعّل' : 'مكتوم'}
                                    </span>
                                    <input
                                      type="checkbox"
                                      checked={cfg.enabled}
                                      onChange={(e) =>
                                        handleUpdateAppSoundSection(sec.key, {
                                          enabled: e.target.checked,
                                        })
                                      }
                                      className="w-5 h-5 accent-[#104B40] cursor-pointer"
                                    />
                                  </label>
                                </div>

                                <div className="flex items-center gap-2">
                                  <select
                                    value={cfg.trackId}
                                    disabled={!cfg.enabled}
                                    onChange={(e) =>
                                      handleUpdateAppSoundSection(sec.key, {
                                        trackId: e.target.value,
                                      })
                                    }
                                    className="flex-1 min-w-0 min-h-[44px] px-2.5 py-2 rounded-xl bg-white border border-[#D6C18D] text-[11px] font-bold text-[#172A28] disabled:opacity-50"
                                  >
                                    {sec.options.map((opt) => (
                                      <option key={opt.id} value={opt.id}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => handlePreviewAppSoundSection(sec.key)}
                                    className={`min-h-[44px] px-3 rounded-xl text-[11px] font-black flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors ${
                                      isPreviewing
                                        ? 'bg-rose-100 text-rose-700 border border-rose-300'
                                        : 'bg-[#104B40] text-white hover:bg-[#0B3D35]'
                                    }`}
                                  >
                                    {isPreviewing ? (
                                      <>
                                        <Square className="w-3.5 h-3.5 fill-current" />
                                        <span>إيقاف</span>
                                      </>
                                    ) : (
                                      <>
                                        <Play className="w-3.5 h-3.5 fill-current" />
                                        <span>معاينة</span>
                                      </>
                                    )}
                                  </button>
                                </div>

                                <div className="flex items-center gap-2.5 pt-0.5">
                                  <span className="text-[10px] font-bold text-[#355A50] shrink-0">
                                    مستوى الصوت:
                                  </span>
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    step={5}
                                    disabled={!cfg.enabled}
                                    value={cfg.volumePercent}
                                    onChange={(e) =>
                                      handleUpdateAppSoundSection(sec.key, {
                                        volumePercent: Number(e.target.value),
                                      })
                                    }
                                    className="flex-1 accent-[#104B40] cursor-pointer disabled:opacity-45"
                                  />
                                  <span className="text-[11px] font-black text-[#104B40] w-9 text-left tabular-nums">
                                    {cfg.volumePercent}%
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Group 1: General Azan and Sound Switches */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('azan_master')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <span className="text-xs font-black text-gray-900">
                          تفعيل الأذان التلقائي والأصوات العامة
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'azan_master' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'azan_master' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-2">
                          <div className="moazen-widget flex items-center justify-between p-2.5 rounded-xl border border-gray-200">
                            <div>
                              <h4 className="text-xs font-bold text-gray-900">
                                رفع الأذان كاملاً تلقائياً عند حلول وقت الصلاة
                              </h4>
                              <p className="text-[10px] text-gray-500">
                                تشغيل صوت الأذان كاملاً في موعده
                              </p>
                            </div>
                            <input
                              type="checkbox"
                              checked={draftUser.autoPlayAzan !== false}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                handleUpdateAppSoundSection('regularAzan', { enabled: checked });
                              }}
                              className="w-5 h-5 accent-[#104B40] rounded cursor-pointer"
                            />
                          </div>

                          <div className="moazen-widget flex items-center justify-between p-2.5 rounded-xl border border-gray-200">
                            <div>
                              <h4 className="text-xs font-bold text-gray-900">
                                تفعيل الأصوات العامة
                              </h4>
                              <p className="text-[10px] text-gray-500">
                                تفعيل كافة التنبيهات الصوتية
                              </p>
                            </div>
                            <input
                              type="checkbox"
                              checked={draftUser.soundEnabled !== false}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setDraftUser((prev) => ({ ...prev, soundEnabled: checked }));
                              }}
                              className="w-5 h-5 accent-[#104B40] rounded cursor-pointer"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 2: Standalone Fajr Azan Voice Selection (Core + Downloaded) */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('azan_fajr')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer bg-amber-50/40 hover:bg-amber-50/70"
                      >
                        <div className="flex items-center gap-2">
                          <Sun className="w-4 h-4 text-amber-600" />
                          <span className="text-xs font-black text-amber-950">
                            صوت أذان الفجر (الأصوات الأساسية والمحملة)
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-amber-700 transition-transform ${
                            expandedGroup === 'azan_fajr' ? 'rotate-180 text-amber-800' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'azan_fajr' && (
                        <div className="p-3.5 bg-white border-t border-amber-200/60 space-y-2">
                          <p className="text-[11px] text-gray-600 mb-2 font-sans">
                            اختر صوت أذان الفجر المخصص؛ يشمل الأصوات الأساسية وأي أذان قمت بتحميله من مكتبة الأذانات.
                          </p>
                          <div className="grid grid-cols-1 gap-2 max-h-60 overflow-y-auto pr-1">
                            {getCombinedAzanVoices(true).map((fv) => {
                              const isSelected =
                                (draftUser.fajrAzanVoice || 'abdulbasit_fajr') === fv.id;
                              return (
                                <div
                                  key={fv.id}
                                  onClick={() => handleSelectFajrVoice(fv.id)}
                                  className={`p-3 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-all ${
                                    isSelected
                                      ? 'bg-amber-50/60 border-amber-500 ring-1 ring-amber-400 font-bold text-[#172A28] shadow-2xs'
                                      : 'bg-white border-gray-200 hover:bg-gray-50 text-gray-800'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5">
                                    <div
                                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                        isSelected
                                          ? 'border-amber-600 bg-amber-600'
                                          : 'border-gray-300 bg-white'
                                      }`}
                                    >
                                      {isSelected && (
                                        <div className="w-1.5 h-1.5 rounded-full bg-white" />
                                      )}
                                    </div>
                                    <div>
                                      <span className="block font-black text-gray-900">
                                        {fv.name}
                                      </span>
                                      <span className="text-[10px] text-gray-500 font-normal">
                                        {fv.muezzin} • {fv.location}
                                      </span>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleAuditionFajrVoice(fv.id);
                                    }}
                                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                                      auditioningFajrVoice === fv.id
                                        ? 'bg-rose-100 text-rose-700'
                                        : 'bg-gray-100 hover:bg-gray-200 text-gray-800'
                                    }`}
                                  >
                                    {auditioningFajrVoice === fv.id ? (
                                      <>
                                        <Square className="w-3.5 h-3.5 fill-current text-rose-600" />
                                        <span className="text-[10px]">إيقاف</span>
                                      </>
                                    ) : (
                                      <>
                                        <Play className="w-3.5 h-3.5 fill-current text-[#104B40]" />
                                        <span className="text-[10px]">استماع</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 3: Azan Voices for Remaining Prayers (Core + Downloaded) */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('azan_others')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <span className="text-xs font-black text-gray-900">
                          صوت المؤذن الافتراضي لباقي الصلوات (الأساسي والمحمل)
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'azan_others' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'azan_others' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-2">
                          <div className="grid grid-cols-1 gap-1.5 max-h-60 overflow-y-auto pr-1">
                            {getCombinedAzanVoices(false).map((v) => (
                              <div
                                key={v.id}
                                onClick={() => {
                                  soundService.stopAudio();
                                  setAuditioningVoice(null);
                                  handleUpdateAppSoundSection('regularAzan', { trackId: v.id });
                                }}
                                className={`p-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-all ${
                                  draftUser.azanVoice === v.id
                                    ? 'bg-emerald-50 border-[#104B40] font-bold text-[#172A28]'
                                    : 'bg-white border-gray-200 hover:bg-gray-50 text-gray-800'
                                }`}
                              >
                                <div>
                                  <span className="block font-bold">{v.name}</span>
                                  <span className="text-[10px] text-gray-500 font-normal">
                                    {v.muezzin} • {v.location}
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleAuditionVoice(v.id);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-[#172A28] cursor-pointer flex items-center gap-1 font-bold"
                                >
                                  {auditioningVoice === v.id ? (
                                    <>
                                      <Square className="w-3.5 h-3.5 fill-current text-rose-600" />
                                      <span className="text-[10px]">إيقاف</span>
                                    </>
                                  ) : (
                                    <>
                                      <Play className="w-3.5 h-3.5 fill-current text-[#104B40]" />
                                      <span className="text-[10px]">استماع</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 4: 15-Minute Pre-Prayer Alert */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('azan_preprayer')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-[#104B40]" />
                          <span className="text-xs font-black text-gray-900">
                            التنبيه الصوتي قبل الصلاة بـ 15 دقيقة
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'azan_preprayer' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'azan_preprayer' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-2">
                          <div className="flex items-center justify-between pb-1.5 border-b border-gray-100">
                            <span className="text-xs font-bold text-gray-800">
                              تفعيل التنبيه الصوتي قبل الأذان بـ 15 دقيقة:
                            </span>
                            <input
                              type="checkbox"
                              checked={reminderSettings.prePrayerAlert?.enabled !== false}
                              onChange={(e) => {
                                const val = e.target.checked;
                                handleUpdateReminder((prev) => ({
                                  ...prev,
                                  prePrayerAlert: {
                                    ...prev.prePrayerAlert,
                                    enabled: val,
                                  },
                                }));
                              }}
                              className="w-5 h-5 accent-[#104B40] cursor-pointer"
                            />
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (playingReminderTrack === 'pre_prayer_15m') {
                                  soundService.stopAudio();
                                  setPlayingReminderTrack(null);
                                } else {
                                  setPlayingReminderTrack('pre_prayer_15m');
                                  soundService.playPrePrayerAlert(() =>
                                    setPlayingReminderTrack(null)
                                  );
                                }
                              }}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                                playingReminderTrack === 'pre_prayer_15m'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-[#104B40] hover:bg-[#0B3D35] text-white'
                              }`}
                            >
                              {playingReminderTrack === 'pre_prayer_15m' ? (
                                <>
                                  <Square className="w-3.5 h-3.5 fill-current" />
                                  <span>إيقاف المقطع</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-3.5 h-3.5 fill-current" />
                                  <span>استماع للمقطع الصوتي</span>
                                </>
                              )}
                            </button>

                            <span className="text-[10px] text-emerald-800 font-bold bg-emerald-100/70 px-2 py-1 rounded-lg">
                              يعمل بدون إنترنت
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 5: Iqama Voices */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('azan_iqama_group')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <span className="text-xs font-black text-gray-900">
                          أصوات إقامة الصلاة المدمجة
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'azan_iqama_group'
                              ? 'rotate-180 text-[#104B40]'
                              : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'azan_iqama_group' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-1.5">
                          {IQAMA_VOICES.map((iq) => {
                            const isSelected = (draftUser.iqamaVoice || DEFAULT_IQAMA_VOICE_ID) === iq.id;
                            return (
                              <div
                                key={iq.id}
                                onClick={() =>
                                  handleUpdateAppSoundSection('otherAlerts', { trackId: iq.id })
                                }
                                className={`p-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-all ${
                                  isSelected
                                    ? 'bg-emerald-50 border-[#104B40] font-bold text-[#172A28]'
                                    : 'bg-white border-gray-200 hover:bg-gray-50 text-gray-800'
                                }`}
                              >
                                <div>
                                  <span className="block font-bold">{iq.name}</span>
                                  <span className="text-[10px] text-gray-500 block font-normal">
                                    {iq.muezzin}
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleAuditionIqama(iq.id);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-[#172A28] text-xs font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  {auditioningIqama === iq.id ? (
                                    <>
                                      <Square className="w-3.5 h-3.5 fill-current text-rose-600" />
                                      <span className="text-[10px]">إيقاف</span>
                                    </>
                                  ) : (
                                    <>
                                      <Play className="w-3.5 h-3.5 fill-current text-[#104B40]" />
                                      <span className="text-[10px]">استماع</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Group 6: Sunrise Alert, Sunset Alert, Duha Prayer Alert & Short Dua After Azan */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs p-3.5 space-y-3">
                      <span className="text-xs font-black text-gray-900 block">
                        تنبيه الشروق والغروب وصلاة الضحى والدعاء بعد الأذان
                      </span>

                      {/* Sunrise Alert Configuration */}
                      {(() => {
                        const sunriseP = ramadanPrayers.find((p) => p.key === 'sunrise');
                        const sunriseCfg = reminderSettings.sunriseAlert || {
                          enabled: true,
                          audioFile: 'sunrise_sunset_tasbih',
                          volumePercent: 85,
                          notificationOnly: false,
                          offsetMinutes: 0,
                        };
                        return (
                          <div className="moazen-widget p-3 rounded-xl border border-amber-200 bg-amber-50/35 space-y-2.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <span className="font-black text-amber-950 block">
                                  تنبيه الشروق المستقل ({sunriseP?.time || '--:--'})
                                </span>
                                <span className="text-[10px] text-gray-600 block">
                                  «وَسَبِّحْ بِحَمْدِ رَبِّكَ قَبْلَ طُلُوعِ الشَّمْسِ وَقَبْلَ غُرُوبِهَا»
                                </span>
                              </div>
                              <input
                                type="checkbox"
                                checked={sunriseCfg.enabled !== false}
                                onChange={(e) =>
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    sunriseAlert: {
                                      enabled: e.target.checked,
                                      audioFile: prev.sunriseAlert?.audioFile || 'sunrise_sunset_tasbih',
                                      volumePercent: prev.sunriseAlert?.volumePercent ?? 85,
                                      notificationOnly: Boolean(prev.sunriseAlert?.notificationOnly),
                                      offsetMinutes: prev.sunriseAlert?.offsetMinutes ?? 0,
                                    },
                                  }))
                                }
                                className="w-5 h-5 accent-[#104B40] cursor-pointer shrink-0"
                              />
                            </div>

                            {sunriseCfg.enabled !== false && (
                              <div className="space-y-2 pt-2 border-t border-amber-200/70">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10.5px] font-bold text-gray-700">
                                    توقيت التنبيه نسبة للشروق:
                                  </span>
                                  <select
                                    value={sunriseCfg.offsetMinutes ?? 0}
                                    onChange={(e) =>
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        sunriseAlert: {
                                          enabled: prev.sunriseAlert?.enabled !== false,
                                          audioFile: prev.sunriseAlert?.audioFile || 'sunrise_sunset_tasbih',
                                          volumePercent: prev.sunriseAlert?.volumePercent ?? 85,
                                          notificationOnly: Boolean(prev.sunriseAlert?.notificationOnly),
                                          offsetMinutes: Number(e.target.value) || 0,
                                        },
                                      }))
                                    }
                                    className="bg-white border border-amber-300 rounded-lg px-2 py-1 text-[11px] font-bold text-[#104B40]"
                                  >
                                    <option value={-30}>قبل الشروق بـ 30 دقيقة</option>
                                    <option value={-20}>قبل الشروق بـ 20 دقيقة</option>
                                    <option value={-15}>قبل الشروق بـ 15 دقيقة</option>
                                    <option value={-10}>قبل الشروق بـ 10 دقائق</option>
                                    <option value={-5}>قبل الشروق بـ 5 دقائق</option>
                                    <option value={0}>في وقت الشروق تماماً</option>
                                    <option value={5}>بعد الشروق بـ 5 دقائق</option>
                                    <option value={10}>بعد الشروق بـ 10 دقائق</option>
                                  </select>
                                </div>

                                <div className="space-y-2">
                                  <select
                                    value={sunriseCfg.audioFile || 'sunrise_sunset_tasbih'}
                                    onChange={(e) => {
                                      soundService.stopAudio();
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        sunriseAlert: {
                                          enabled: prev.sunriseAlert?.enabled !== false,
                                          audioFile: e.target.value,
                                          volumePercent: prev.sunriseAlert?.volumePercent ?? 85,
                                          notificationOnly: Boolean(prev.sunriseAlert?.notificationOnly),
                                          offsetMinutes: prev.sunriseAlert?.offsetMinutes ?? 0,
                                        },
                                      }));
                                    }}
                                    className="w-full bg-white border border-amber-300 rounded-lg px-2 py-1.5 text-[11px] font-bold text-[#172A28]"
                                  >
                                    {SUNRISE_AUDIO_OPTIONS.map((opt) => (
                                      <option key={opt.id} value={opt.id}>
                                        {opt.title}
                                      </option>
                                    ))}
                                  </select>
                                  {(() => {
                                    const opt =
                                      SUNRISE_AUDIO_OPTIONS.find((o) => o.id === sunriseCfg.audioFile) ||
                                      SUNRISE_AUDIO_OPTIONS[0];
                                    return (
                                      <AudioPreviewControls
                                        compact
                                        trackId={opt.id}
                                        trackLabel={opt.title}
                                        filePath={opt.filePath}
                                        onPlay={() =>
                                          soundService.playSunriseAlert(
                                            opt.id,
                                            undefined,
                                            undefined,
                                            sunriseCfg.volumePercent ?? 85
                                          )
                                        }
                                      />
                                    );
                                  })()}
                                </div>

                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-bold text-gray-700">
                                    مستوى الصوت: {sunriseCfg.volumePercent ?? 85}%
                                  </span>
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    step={5}
                                    disabled={Boolean(sunriseCfg.notificationOnly)}
                                    value={sunriseCfg.volumePercent ?? 85}
                                    onChange={(e) =>
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        sunriseAlert: {
                                          enabled: prev.sunriseAlert?.enabled !== false,
                                          audioFile: prev.sunriseAlert?.audioFile || 'sunrise_sunset_tasbih',
                                          volumePercent: Number(e.target.value),
                                          notificationOnly: Boolean(prev.sunriseAlert?.notificationOnly),
                                          offsetMinutes: prev.sunriseAlert?.offsetMinutes ?? 0,
                                        },
                                      }))
                                    }
                                    className="w-36 accent-[#104B40] cursor-pointer disabled:opacity-45"
                                  />
                                </div>

                                <label className="flex items-center justify-between gap-2 cursor-pointer">
                                  <span className="text-[10.5px] font-bold text-gray-700">
                                    إشعار صامت فقط عند الشروق (بدون صوت)
                                  </span>
                                  <input
                                    type="checkbox"
                                    checked={Boolean(sunriseCfg.notificationOnly)}
                                    onChange={(e) =>
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        sunriseAlert: {
                                          enabled: prev.sunriseAlert?.enabled !== false,
                                          audioFile: prev.sunriseAlert?.audioFile || 'sunrise_sunset_tasbih',
                                          volumePercent: prev.sunriseAlert?.volumePercent ?? 85,
                                          notificationOnly: e.target.checked,
                                          offsetMinutes: prev.sunriseAlert?.offsetMinutes ?? 0,
                                        },
                                      }))
                                    }
                                    className="w-4 h-4 accent-[#104B40] cursor-pointer"
                                  />
                                </label>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Sunset Alert Configuration (Calculated dynamically from Maghrib + offset) */}
                      {(() => {
                        const maghribP = ramadanPrayers.find((p) => p.key === 'maghrib');
                        const sunsetCfg = reminderSettings.sunsetAlert || {
                          enabled: true,
                          audioFile: 'sunrise_sunset_tasbih',
                          volumePercent: 85,
                          notificationOnly: false,
                          offsetMinutes: 0,
                        };
                        return (
                          <div className="moazen-widget p-3 rounded-xl border border-[#D6C18D] bg-[#FAF4E4]/55 space-y-2.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <span className="font-black text-[#104B40] block">
                                  تنبيه الغروب المستقل ({maghribP?.time || '--:--'})
                                </span>
                                <span className="text-[10px] text-gray-600 block">
                                  «وَسَبِّحْ بِحَمْدِ رَبِّكَ قَبْلَ طُلُوعِ الشَّمْسِ وَقَبْلَ غُرُوبِهَا»
                                </span>
                              </div>
                              <input
                                type="checkbox"
                                checked={sunsetCfg.enabled !== false}
                                onChange={(e) =>
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    sunsetAlert: {
                                      enabled: e.target.checked,
                                      audioFile: prev.sunsetAlert?.audioFile || 'sunrise_sunset_tasbih',
                                      volumePercent: prev.sunsetAlert?.volumePercent ?? 85,
                                      notificationOnly: Boolean(prev.sunsetAlert?.notificationOnly),
                                      offsetMinutes: prev.sunsetAlert?.offsetMinutes ?? 0,
                                    },
                                  }))
                                }
                                className="w-5 h-5 accent-[#104B40] cursor-pointer shrink-0"
                              />
                            </div>

                            {sunsetCfg.enabled !== false && (
                              <div className="space-y-2 pt-2 border-t border-[#D6C18D]/50">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10.5px] font-bold text-gray-700">
                                    توقيت التنبيه نسبة للغروب:
                                  </span>
                                  <select
                                    value={sunsetCfg.offsetMinutes ?? 0}
                                    onChange={(e) =>
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        sunsetAlert: {
                                          enabled: prev.sunsetAlert?.enabled !== false,
                                          audioFile: prev.sunsetAlert?.audioFile || 'sunrise_sunset_tasbih',
                                          volumePercent: prev.sunsetAlert?.volumePercent ?? 85,
                                          notificationOnly: Boolean(prev.sunsetAlert?.notificationOnly),
                                          offsetMinutes: Number(e.target.value) || 0,
                                        },
                                      }))
                                    }
                                    className="bg-white border border-[#D6C18D] rounded-lg px-2 py-1 text-[11px] font-bold text-[#104B40]"
                                  >
                                    <option value={-30}>قبل الغروب بـ 30 دقيقة</option>
                                    <option value={-20}>قبل الغروب بـ 20 دقيقة</option>
                                    <option value={-15}>قبل الغروب بـ 15 دقيقة</option>
                                    <option value={-10}>قبل الغروب بـ 10 دقائق</option>
                                    <option value={-5}>قبل الغروب بـ 5 دقائق</option>
                                    <option value={0}>عند الغروب تماماً</option>
                                    <option value={5}>بعد الغروب بـ 5 دقائق</option>
                                    <option value={10}>بعد الغروب بـ 10 دقائق</option>
                                  </select>
                                </div>

                                <div className="space-y-2">
                                  <select
                                    value={sunsetCfg.audioFile || 'sunrise_sunset_tasbih'}
                                    onChange={(e) => {
                                      soundService.stopAudio();
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        sunsetAlert: {
                                          enabled: prev.sunsetAlert?.enabled !== false,
                                          audioFile: e.target.value,
                                          volumePercent: prev.sunsetAlert?.volumePercent ?? 85,
                                          notificationOnly: Boolean(prev.sunsetAlert?.notificationOnly),
                                          offsetMinutes: prev.sunsetAlert?.offsetMinutes ?? 0,
                                        },
                                      }));
                                    }}
                                    className="w-full bg-white border border-[#D6C18D] rounded-lg px-2 py-1.5 text-[11px] font-bold text-[#172A28]"
                                  >
                                    {SUNSET_AUDIO_OPTIONS.map((opt) => (
                                      <option key={opt.id} value={opt.id}>
                                        {opt.title}
                                      </option>
                                    ))}
                                  </select>
                                  {(() => {
                                    const opt =
                                      SUNSET_AUDIO_OPTIONS.find((o) => o.id === sunsetCfg.audioFile) ||
                                      SUNSET_AUDIO_OPTIONS[0];
                                    return (
                                      <AudioPreviewControls
                                        compact
                                        trackId={opt.id}
                                        trackLabel={opt.title}
                                        filePath={opt.filePath}
                                        onPlay={() =>
                                          soundService.playSunsetAlert(
                                            opt.id,
                                            undefined,
                                            undefined,
                                            sunsetCfg.volumePercent ?? 85
                                          )
                                        }
                                      />
                                    );
                                  })()}
                                </div>

                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-bold text-gray-700">
                                    مستوى الصوت: {sunsetCfg.volumePercent ?? 85}%
                                  </span>
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    step={5}
                                    disabled={Boolean(sunsetCfg.notificationOnly)}
                                    value={sunsetCfg.volumePercent ?? 85}
                                    onChange={(e) =>
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        sunsetAlert: {
                                          enabled: prev.sunsetAlert?.enabled !== false,
                                          audioFile: prev.sunsetAlert?.audioFile || 'sunrise_sunset_tasbih',
                                          volumePercent: Number(e.target.value),
                                          notificationOnly: Boolean(prev.sunsetAlert?.notificationOnly),
                                          offsetMinutes: prev.sunsetAlert?.offsetMinutes ?? 0,
                                        },
                                      }))
                                    }
                                    className="w-36 accent-[#104B40] cursor-pointer disabled:opacity-45"
                                  />
                                </div>

                                <label className="flex items-center justify-between gap-2 cursor-pointer">
                                  <span className="text-[10.5px] font-bold text-gray-700">
                                    إشعار صامت فقط عند الغروب (بدون صوت)
                                  </span>
                                  <input
                                    type="checkbox"
                                    checked={Boolean(sunsetCfg.notificationOnly)}
                                    onChange={(e) =>
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        sunsetAlert: {
                                          enabled: prev.sunsetAlert?.enabled !== false,
                                          audioFile: prev.sunsetAlert?.audioFile || 'sunrise_sunset_tasbih',
                                          volumePercent: prev.sunsetAlert?.volumePercent ?? 85,
                                          notificationOnly: e.target.checked,
                                          offsetMinutes: prev.sunsetAlert?.offsetMinutes ?? 0,
                                        },
                                      }))
                                    }
                                    className="w-4 h-4 accent-[#104B40] cursor-pointer"
                                  />
                                </label>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Duha Prayer Alert Configuration (Fixed 10:00 AM Local Globally) */}
                      {(() => {
                        const duhaCfg = reminderSettings.duhaAlert || {
                          enabled: true,
                          fixedTime: '10:00',
                          minutesAfterSunrise: 20,
                          audioFile: 'duha_surah',
                          volumePercent: 90,
                          notificationOnly: false,
                        };
                        const opt =
                          DUHA_AUDIO_OPTIONS.find((o) => o.id === duhaCfg.audioFile) ||
                          DUHA_AUDIO_OPTIONS[0];
                        return (
                          <div className="moazen-widget p-3 rounded-xl border border-[#D6C18D] bg-white space-y-2.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <span className="font-black text-[#104B40] block">
                                  تنبيه صلاة الضحى (ثابت الساعة 10:00 صباحاً)
                                </span>
                                <span className="text-[10px] text-[#4B5B58] block">
                                  موعد ثابت في الساعة 10:00 ص بالتوقيت المحلي لموقعك في جميع دول العالم — مستقل تماماً عن ودجت مواقيت الصلاة
                                </span>
                              </div>
                              <input
                                type="checkbox"
                                checked={duhaCfg.enabled !== false}
                                onChange={(e) =>
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    duhaAlert: {
                                      enabled: e.target.checked,
                                      fixedTime: prev.duhaAlert?.fixedTime || '10:00',
                                      minutesAfterSunrise: prev.duhaAlert?.minutesAfterSunrise ?? 20,
                                      audioFile: prev.duhaAlert?.audioFile || 'duha_surah',
                                      volumePercent: prev.duhaAlert?.volumePercent ?? 90,
                                      notificationOnly: Boolean(prev.duhaAlert?.notificationOnly),
                                    },
                                  }))
                                }
                                className="w-5 h-5 accent-[#104B40] cursor-pointer shrink-0"
                              />
                            </div>

                            {duhaCfg.enabled !== false && (
                              <div className="space-y-2 pt-2 border-t border-[#D6C18D]/40">
                                <select
                                  value={duhaCfg.audioFile || 'duha_surah'}
                                  onChange={(e) => {
                                    soundService.stopAudio();
                                    handleUpdateReminder((prev) => ({
                                      ...prev,
                                      duhaAlert: {
                                        enabled: prev.duhaAlert?.enabled !== false,
                                        fixedTime: prev.duhaAlert?.fixedTime || '10:00',
                                        minutesAfterSunrise: prev.duhaAlert?.minutesAfterSunrise ?? 20,
                                        audioFile: e.target.value,
                                        volumePercent: prev.duhaAlert?.volumePercent ?? 90,
                                        notificationOnly: Boolean(prev.duhaAlert?.notificationOnly),
                                      },
                                    }));
                                  }}
                                  className="w-full bg-white border border-[#D6C18D] rounded-lg px-2 py-1.5 text-[11px] font-bold text-[#172A28]"
                                >
                                  {DUHA_AUDIO_OPTIONS.map((o) => (
                                    <option key={o.id} value={o.id}>
                                      {o.title}
                                    </option>
                                  ))}
                                </select>

                                <AudioPreviewControls
                                  compact
                                  trackId={opt.id}
                                  trackLabel={opt.title}
                                  filePath={opt.filePath || DUHA_AUDIO_FILE}
                                  onPlay={() =>
                                    soundService.playDuha(
                                      undefined,
                                      undefined,
                                      duhaCfg.volumePercent ?? 90,
                                      opt.id
                                    )
                                  }
                                />

                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-bold text-gray-700">
                                    مستوى الصوت: {duhaCfg.volumePercent ?? 90}%
                                  </span>
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    step={5}
                                    disabled={Boolean(duhaCfg.notificationOnly)}
                                    value={duhaCfg.volumePercent ?? 90}
                                    onChange={(e) =>
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        duhaAlert: {
                                          enabled: prev.duhaAlert?.enabled !== false,
                                          fixedTime: prev.duhaAlert?.fixedTime || '10:00',
                                          minutesAfterSunrise: prev.duhaAlert?.minutesAfterSunrise ?? 20,
                                          audioFile: prev.duhaAlert?.audioFile || 'duha_surah',
                                          volumePercent: Number(e.target.value),
                                          notificationOnly: Boolean(prev.duhaAlert?.notificationOnly),
                                        },
                                      }))
                                    }
                                    className="w-36 accent-[#104B40] cursor-pointer disabled:opacity-45"
                                  />
                                </div>

                                <label className="flex items-center justify-between gap-2 cursor-pointer">
                                  <span className="text-[10.5px] font-bold text-gray-700">
                                    إشعار صامت فقط لصلاة الضحى (بدون صوت)
                                  </span>
                                  <input
                                    type="checkbox"
                                    checked={Boolean(duhaCfg.notificationOnly)}
                                    onChange={(e) =>
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        duhaAlert: {
                                          enabled: prev.duhaAlert?.enabled !== false,
                                          fixedTime: prev.duhaAlert?.fixedTime || '10:00',
                                          minutesAfterSunrise: prev.duhaAlert?.minutesAfterSunrise ?? 20,
                                          audioFile: prev.duhaAlert?.audioFile || 'duha_surah',
                                          volumePercent: prev.duhaAlert?.volumePercent ?? 90,
                                          notificationOnly: e.target.checked,
                                        },
                                      }))
                                    }
                                    className="w-4 h-4 accent-[#104B40] cursor-pointer"
                                  />
                                </label>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      <div className="moazen-widget p-2.5 rounded-xl border border-gray-200 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-bold text-gray-900 block">
                            الدعاء القصير بعد الأذان والصلاة
                          </span>
                          <span className="text-[10px] text-gray-500 block">
                            يعمل تلقائيًا بعد انتهاء الأذان عند تفعيله
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleAuditionReminderAudio(
                              'dua_after_azan',
                              DUA_AFTER_AZAN_AUDIO_FILE,
                              'dua_after'
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 hover:bg-amber-50 text-[#172A28] text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          {playingReminderTrack === 'dua_after_azan' ? (
                            <>
                              <Square className="w-3.5 h-3.5 fill-current text-rose-600" />
                              <span className="text-[10px]">إيقاف</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 fill-current text-[#C5A059]" />
                              <span className="text-[10px]">استماع</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* 6. Azkar & Reminders Subpage */}
                {activeWidgetId === 'azkar_reminders' && (
                  <div className="space-y-2.5">
                    {/* Group 1a: Morning Azkar */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('azkar_sabah')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-black text-gray-900 truncate">
                            أذكار الصباح المباركة (تصل مرة واحدة في موعدها)
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                              reminderSettings.morningAzkar.enabled
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-gray-100 text-gray-500'
                            }`}
                          >
                            {reminderSettings.morningAzkar.enabled
                              ? reminderSettings.morningAzkar.startTime || '08:00'
                              : 'معطّل'}
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform shrink-0 ${
                            expandedGroup === 'azkar_sabah'
                              ? 'rotate-180 text-[#104B40]'
                              : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'azkar_sabah' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-2.5">
                          <div className="moazen-widget rounded-2xl p-3 border border-[#D6C18D] shadow-2xs space-y-2.5">
                            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                              <div className="flex items-center gap-2">
                                <Sun className="w-4 h-4 text-amber-500" />
                                <div>
                                  <h5 className="text-xs font-black text-gray-900">أذكار الصباح المباركة</h5>
                                  <span className="text-[10px] text-gray-500 font-sans">
                                    تصل مرة واحدة يومياً في موعدها المحدد
                                  </span>
                                </div>
                              </div>
                              <input
                                type="checkbox"
                                checked={reminderSettings.morningAzkar.enabled}
                                onChange={(e) =>
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    morningAzkar: {
                                      ...prev.morningAzkar,
                                      enabled: e.target.checked,
                                    },
                                  }))
                                }
                                className="w-5 h-5 accent-[#104B40] rounded cursor-pointer"
                              />
                            </div>
                            {reminderSettings.morningAzkar.enabled && (
                              <div className="space-y-2.5">
                                <TimeSliderPicker
                                  label="موعد أذكار الصباح"
                                  sublabel="حرك المنزلق لضبط الساعة والدقيقة بدقة (الافتراضي 08:00)"
                                  value={reminderSettings.morningAzkar.startTime || '08:00'}
                                  onChange={(newTime) =>
                                    handleUpdateReminder((prev) => ({
                                      ...prev,
                                      morningAzkar: {
                                        ...prev.morningAzkar,
                                        startTime: newTime,
                                      },
                                    }))
                                  }
                                />

                                <select
                                  value={reminderSettings.morningAzkar.audioFile || 'azkar_sabah_1'}
                                  onChange={(e) => {
                                    soundService.stopAudio();
                                    handleUpdateReminder((prev) => ({
                                      ...prev,
                                      morningAzkar: {
                                        ...prev.morningAzkar,
                                        audioFile: e.target.value,
                                      },
                                    }));
                                  }}
                                  className="w-full bg-white border border-[#D6C18D] rounded-xl px-2 py-1.5 text-[11px] font-bold text-[#172A28]"
                                >
                                  {MORNING_AZKAR_AUDIO_OPTIONS.map((opt) => (
                                    <option key={opt.id} value={opt.id}>
                                      {opt.title}
                                    </option>
                                  ))}
                                </select>

                                {(() => {
                                  const morningOpt =
                                    MORNING_AZKAR_AUDIO_OPTIONS.find(
                                      (o) => o.id === reminderSettings.morningAzkar.audioFile
                                    ) || MORNING_AZKAR_AUDIO_OPTIONS[0];
                                  return (
                                    <AudioPreviewControls
                                      compact
                                      trackId={morningOpt.id}
                                      trackLabel={morningOpt.title}
                                      filePath={morningOpt.filePath}
                                      onPlay={() =>
                                        soundService.playTrack(
                                          morningOpt.filePath,
                                          morningOpt.id,
                                          'azkar_morning',
                                          undefined,
                                          undefined,
                                          reminderSettings.morningAzkar.volumePercent ?? 100
                                        )
                                      }
                                    />
                                  );
                                })()}

                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10.5px] font-bold text-gray-700">
                                    مستوى صوت الصباح: {reminderSettings.morningAzkar.volumePercent ?? 100}%
                                  </span>
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    step={5}
                                    disabled={Boolean(reminderSettings.morningAzkar.notificationOnly)}
                                    value={reminderSettings.morningAzkar.volumePercent ?? 100}
                                    onChange={(e) =>
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        morningAzkar: {
                                          ...prev.morningAzkar,
                                          volumePercent: Number(e.target.value),
                                        },
                                      }))
                                    }
                                    className="w-36 accent-[#104B40] cursor-pointer disabled:opacity-45"
                                  />
                                </div>

                                <label className="flex items-center justify-between gap-2 cursor-pointer">
                                  <span className="text-[10.5px] font-bold text-gray-700">
                                    إشعار صامت فقط لأذكار الصباح (بدون صوت)
                                  </span>
                                  <input
                                    type="checkbox"
                                    checked={Boolean(reminderSettings.morningAzkar.notificationOnly)}
                                    onChange={(e) =>
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        morningAzkar: {
                                          ...prev.morningAzkar,
                                          notificationOnly: e.target.checked,
                                          autoPlaySound: !e.target.checked,
                                        },
                                      }))
                                    }
                                    className="w-4 h-4 accent-[#104B40] cursor-pointer"
                                  />
                                </label>
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() => setAzkarPreviewCategory('sabah')}
                              className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#104B40] to-[#175F50] hover:from-[#0C3E34] hover:to-[#135144] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-all active:scale-[0.98] cursor-pointer border border-[#C5A059]/50"
                            >
                              <Sun className="w-3.5 h-3.5 text-amber-300" />
                              <span>معاينة أذكار الصباح (للقراءة فقط)</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 1b-evening: Dedicated Full Evening Azkar Controls */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('azkar_massa')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-black text-gray-900 truncate">
                            أذكار المساء المباركة (التحكم الكامل في الموعد والصوت)
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                              reminderSettings.eveningAzkar.enabled
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-gray-100 text-gray-500'
                            }`}
                          >
                            {reminderSettings.eveningAzkar.enabled
                              ? reminderSettings.eveningAzkar.startTime || '21:00'
                              : 'معطّل'}
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform shrink-0 ${
                            expandedGroup === 'azkar_massa'
                              ? 'rotate-180 text-[#104B40]'
                              : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'azkar_massa' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-2.5">
                          <div className="moazen-widget rounded-2xl p-3 border border-[#D6C18D] shadow-2xs space-y-2.5">
                            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                              <div className="flex items-center gap-2">
                                <Moon className="w-4 h-4 text-[#104B40]" />
                                <div>
                                  <h5 className="text-xs font-black text-gray-900">أذكار المساء المباركة</h5>
                                  <span className="text-[10px] text-gray-500 font-sans">
                                    تصل مرة واحدة يومياً في موعدها المحدد دون إنترنت
                                  </span>
                                </div>
                              </div>
                              <input
                                type="checkbox"
                                aria-label="تفعيل تذكير أذكار المساء"
                                checked={reminderSettings.eveningAzkar.enabled}
                                onChange={(e) =>
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    eveningAzkar: {
                                      ...prev.eveningAzkar,
                                      enabled: e.target.checked,
                                    },
                                  }))
                                }
                                className="w-5 h-5 accent-[#104B40] rounded cursor-pointer"
                              />
                            </div>
                            {reminderSettings.eveningAzkar.enabled && (
                              <div className="space-y-2.5">
                                <TimeSliderPicker
                                  label="موعد أذكار المساء"
                                  sublabel="حرك المنزلق لضبط الساعة والدقيقة بدقة (الافتراضي 21:00)"
                                  value={reminderSettings.eveningAzkar.startTime || '21:00'}
                                  onChange={(newTime) =>
                                    handleUpdateReminder((prev) => ({
                                      ...prev,
                                      eveningAzkar: {
                                        ...prev.eveningAzkar,
                                        startTime: newTime,
                                      },
                                    }))
                                  }
                                />

                                <select
                                  value={reminderSettings.eveningAzkar.audioFile || 'azkar_massa_1'}
                                  onChange={(e) => {
                                    soundService.stopAudio();
                                    handleUpdateReminder((prev) => ({
                                      ...prev,
                                      eveningAzkar: {
                                        ...prev.eveningAzkar,
                                        audioFile: e.target.value,
                                      },
                                    }));
                                  }}
                                  className="w-full bg-white border border-[#D6C18D] rounded-xl px-2 py-1.5 text-[11px] font-bold text-[#172A28]"
                                >
                                  {EVENING_AZKAR_AUDIO_OPTIONS.map((opt) => (
                                    <option key={opt.id} value={opt.id}>
                                      {opt.title}
                                    </option>
                                  ))}
                                </select>

                                {(() => {
                                  const eveningOpt =
                                    EVENING_AZKAR_AUDIO_OPTIONS.find(
                                      (o) => o.id === reminderSettings.eveningAzkar.audioFile
                                    ) || EVENING_AZKAR_AUDIO_OPTIONS[0];
                                  return (
                                    <AudioPreviewControls
                                      compact
                                      trackId={eveningOpt.id}
                                      trackLabel={eveningOpt.title}
                                      filePath={eveningOpt.filePath}
                                      onPlay={() =>
                                        soundService.playTrack(
                                          eveningOpt.filePath,
                                          eveningOpt.id,
                                          'azkar_evening',
                                          undefined,
                                          undefined,
                                          reminderSettings.eveningAzkar.volumePercent ?? 100
                                        )
                                      }
                                    />
                                  );
                                })()}

                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10.5px] font-bold text-gray-700">
                                    مستوى صوت المساء: {reminderSettings.eveningAzkar.volumePercent ?? 100}%
                                  </span>
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    step={5}
                                    disabled={Boolean(reminderSettings.eveningAzkar.notificationOnly)}
                                    value={reminderSettings.eveningAzkar.volumePercent ?? 100}
                                    onChange={(e) =>
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        eveningAzkar: {
                                          ...prev.eveningAzkar,
                                          volumePercent: Number(e.target.value),
                                        },
                                      }))
                                    }
                                    className="w-36 accent-[#104B40] cursor-pointer disabled:opacity-45"
                                  />
                                </div>

                                <label className="flex items-center justify-between gap-2 cursor-pointer">
                                  <span className="text-[10.5px] font-bold text-gray-700">
                                    إشعار صامت فقط لأذكار المساء (بدون صوت)
                                  </span>
                                  <input
                                    type="checkbox"
                                    checked={Boolean(reminderSettings.eveningAzkar.notificationOnly)}
                                    onChange={(e) =>
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        eveningAzkar: {
                                          ...prev.eveningAzkar,
                                          notificationOnly: e.target.checked,
                                          autoPlaySound: !e.target.checked,
                                        },
                                      }))
                                    }
                                    className="w-4 h-4 accent-[#104B40] cursor-pointer"
                                  />
                                </label>
                              </div>
                            )}

                            {reminderSettings.morningAzkar.enabled &&
                              reminderSettings.eveningAzkar.enabled &&
                              areAzkarTimesColliding(
                                reminderSettings.morningAzkar.startTime,
                                reminderSettings.eveningAzkar.startTime
                              ) && (
                                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold flex items-center gap-2">
                                  <AlertTriangle className="w-4 h-4 shrink-0" />
                                  <span>
                                    تنبيه: وقت أذكار المساء مطابق لوقت أذكار الصباح؛ يُنصح بالمباعدة بينهما لتفادي تداخل الصوتين.
                                  </span>
                                </div>
                              )}

                            <button
                              type="button"
                              onClick={() => setAzkarPreviewCategory('masaa')}
                              className="w-full py-2.5 px-3 rounded-xl bg-[#FAF6EA] hover:bg-[#F3ECD6] text-[#104B40] text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-all active:scale-[0.98] cursor-pointer border border-[#C5A059]/65"
                            >
                              <Moon className="w-3.5 h-3.5 text-[#9A7732]" />
                              <span>معاينة أذكار المساء (للقراءة فقط)</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 1b: Friday Sunnah Controls (3 Independent Reminders) */}
                    {(() => {
                      const groomingCfg = reminderSettings.fridayGrooming || {
                        enabled: true,
                        time: '10:30',
                        audioFile: 'friday_dosari_jumuah',
                        volumePercent: 90,
                        notificationOnly: false,
                      };
                      const kahfReadCfg = reminderSettings.fridayKahfRead || {
                        enabled: true,
                        time: '11:00',
                      };
                      const kahfCfg = reminderSettings.fridayKahf || {
                        enabled: true,
                        time: '10:00',
                        audioFile: 'kahf_1_3_friday',
                        volumePercent: 90,
                        notificationOnly: false,
                      };
                      const groomingOpt =
                        FRIDAY_GROOMING_AUDIO_OPTIONS.find(
                          (o) => o.id === groomingCfg.audioFile
                        ) || FRIDAY_GROOMING_AUDIO_OPTIONS[0];
                      const kahfOpt =
                        FRIDAY_KAHF_AUDIO_OPTIONS.find((o) => o.id === kahfCfg.audioFile) ||
                        FRIDAY_KAHF_AUDIO_OPTIONS[0];

                      return (
                        <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                          <button
                            type="button"
                            onClick={() => toggleGroup('azkar_friday_kahf')}
                            className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#F3E8CE]/40"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-xs font-black text-gray-900 truncate">
                                تنبيهات يوم الجمعة (التطيب والاستحمام، وقراءة الكهف، والآيات ١–٣)
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                                  kahfCfg.enabled !== false ||
                                  groomingCfg.enabled !== false ||
                                  kahfReadCfg.enabled !== false
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-gray-100 text-gray-500'
                                }`}
                              >
                                {kahfCfg.enabled !== false ||
                                groomingCfg.enabled !== false ||
                                kahfReadCfg.enabled !== false
                                  ? 'مفعّل'
                                  : 'معطّل'}
                              </span>
                            </div>
                            <ChevronDown
                              className={`w-4 h-4 text-gray-500 transition-transform ${
                                expandedGroup === 'azkar_friday_kahf' ? 'rotate-180 text-[#104B40]' : ''
                              }`}
                            />
                          </button>
                          {expandedGroup === 'azkar_friday_kahf' && (
                            <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-3">
                              {/* 1. Friday Grooming & Bathing */}
                              <div className="moazen-widget rounded-2xl p-3 border border-[#D6C18D] shadow-2xs space-y-2.5">
                                <div className="flex items-center justify-between pb-2 border-b border-[#D6C18D]/40">
                                  <div>
                                    <h5 className="text-xs font-black text-[#104B40]">
                                      ١. التذكير بالتطيب والاستحمام (يوم الجمعة)
                                    </h5>
                                    <span className="text-[10px] text-[#4B5B58] font-sans">
                                      تلاوة وموعظة للشيخ ياسر الدوسري
                                    </span>
                                  </div>
                                  <input
                                    type="checkbox"
                                    checked={groomingCfg.enabled !== false}
                                    onChange={(e) =>
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        fridayGrooming: {
                                          enabled: e.target.checked,
                                          time: prev.fridayGrooming?.time || '10:30',
                                          audioFile:
                                            prev.fridayGrooming?.audioFile || 'friday_dosari_jumuah',
                                          volumePercent: prev.fridayGrooming?.volumePercent ?? 90,
                                          notificationOnly: Boolean(
                                            prev.fridayGrooming?.notificationOnly
                                          ),
                                        },
                                      }))
                                    }
                                    className="w-5 h-5 accent-[#104B40] rounded cursor-pointer"
                                  />
                                </div>
                                {groomingCfg.enabled !== false && (
                                  <div className="space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[10.5px] font-bold text-[#374B47]">
                                        الساعة كل جمعة:
                                      </span>
                                      <input
                                        type="time"
                                        dir="ltr"
                                        value={groomingCfg.time || '10:30'}
                                        onChange={(e) =>
                                          handleUpdateReminder((prev) => ({
                                            ...prev,
                                            fridayGrooming: {
                                              enabled: prev.fridayGrooming?.enabled !== false,
                                              time: e.target.value || '10:30',
                                              audioFile:
                                                prev.fridayGrooming?.audioFile ||
                                                'friday_dosari_jumuah',
                                              volumePercent: prev.fridayGrooming?.volumePercent ?? 90,
                                              notificationOnly: Boolean(
                                                prev.fridayGrooming?.notificationOnly
                                              ),
                                            },
                                          }))
                                        }
                                        className="bg-white border border-[#D6C18D] rounded-lg px-2 py-1 text-xs font-black text-[#104B40]"
                                      />
                                    </div>
                                    <AudioPreviewControls
                                      compact
                                      trackId={groomingOpt.id}
                                      trackLabel={groomingOpt.title}
                                      filePath={groomingOpt.filePath || FRIDAY_DOSARI_AUDIO_PATH}
                                      onPlay={() =>
                                        soundService.playFridayGrooming(
                                          groomingOpt.id,
                                          undefined,
                                          undefined,
                                          groomingCfg.volumePercent ?? 90
                                        )
                                      }
                                    />
                                  </div>
                                )}
                              </div>

                              {/* 2. Reading Surah Al-Kahf Notification */}
                              <div className="moazen-widget rounded-2xl p-3 border border-[#D6C18D] shadow-2xs space-y-2">
                                <div className="flex items-center justify-between">
                                  <div>
                                    <h5 className="text-xs font-black text-[#104B40]">
                                      ٢. التذكير بقراءة سورة الكهف يوم الجمعة
                                    </h5>
                                    <span className="text-[10px] text-[#4B5B58] font-sans">
                                      تنبيه نصي مستقل لقراءة سورة الكهف كاملة
                                    </span>
                                  </div>
                                  <input
                                    type="checkbox"
                                    checked={kahfReadCfg.enabled !== false}
                                    onChange={(e) =>
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        fridayKahfRead: {
                                          enabled: e.target.checked,
                                          time: prev.fridayKahfRead?.time || '11:00',
                                        },
                                      }))
                                    }
                                    className="w-5 h-5 accent-[#104B40] rounded cursor-pointer"
                                  />
                                </div>
                                {kahfReadCfg.enabled !== false && (
                                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#D6C18D]/40">
                                    <span className="text-[10.5px] font-bold text-[#374B47]">
                                      الساعة كل جمعة:
                                    </span>
                                    <input
                                      type="time"
                                      dir="ltr"
                                      value={kahfReadCfg.time || '11:00'}
                                      onChange={(e) =>
                                        handleUpdateReminder((prev) => ({
                                          ...prev,
                                          fridayKahfRead: {
                                            enabled: prev.fridayKahfRead?.enabled !== false,
                                            time: e.target.value || '11:00',
                                          },
                                        }))
                                      }
                                      className="bg-white border border-[#D6C18D] rounded-lg px-2 py-1 text-xs font-black text-[#104B40]"
                                    />
                                  </div>
                                )}
                              </div>

                              {/* 3. Friday Kahf 1-3 Audio */}
                              <div className="moazen-widget rounded-2xl p-3 border border-[#D6C18D] shadow-2xs space-y-2.5">
                                <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                                  <div>
                                    <h5 className="text-xs font-black text-gray-900">
                                      ٣. سورة الكهف – الآيات ١ إلى ٣ (إشعار صوتي)
                                    </h5>
                                    <span className="text-[10px] text-gray-500 font-sans">
                                      يعمل تلقائياً كل يوم جمعة في الموعد المختار دون إنترنت
                                    </span>
                                  </div>
                                  <input
                                    type="checkbox"
                                    checked={kahfCfg.enabled !== false}
                                    onChange={(e) =>
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        fridayKahf: {
                                          enabled: e.target.checked,
                                          time: prev.fridayKahf?.time || '10:00',
                                          audioFile: prev.fridayKahf?.audioFile || 'kahf_1_3_friday',
                                          volumePercent: prev.fridayKahf?.volumePercent ?? 90,
                                          notificationOnly: Boolean(prev.fridayKahf?.notificationOnly),
                                        },
                                      }))
                                    }
                                    className="w-5 h-5 accent-[#104B40] rounded cursor-pointer"
                                  />
                                </div>

                                {kahfCfg.enabled !== false && (
                                  <div className="space-y-2.5">
                                    <TimeSliderPicker
                                      label="موعد تذكير سورة الكهف كل جمعة"
                                      sublabel="حرك المنزلق لاختيار الساعة والدقيقة (الافتراضي 10:00 صباحاً)"
                                      value={kahfCfg.time || '10:00'}
                                      onChange={(newTime) =>
                                        handleUpdateReminder((prev) => ({
                                          ...prev,
                                          fridayKahf: {
                                            enabled: prev.fridayKahf?.enabled !== false,
                                            time: newTime,
                                            audioFile: prev.fridayKahf?.audioFile || 'kahf_1_3_friday',
                                            volumePercent: prev.fridayKahf?.volumePercent ?? 90,
                                            notificationOnly: Boolean(prev.fridayKahf?.notificationOnly),
                                          },
                                        }))
                                      }
                                    />

                                    <select
                                      value={kahfCfg.audioFile || 'kahf_1_3_friday'}
                                      onChange={(e) => {
                                        soundService.stopAudio();
                                        handleUpdateReminder((prev) => ({
                                          ...prev,
                                          fridayKahf: {
                                            enabled: prev.fridayKahf?.enabled !== false,
                                            time: prev.fridayKahf?.time || '10:00',
                                            audioFile: e.target.value,
                                            volumePercent: prev.fridayKahf?.volumePercent ?? 90,
                                            notificationOnly: Boolean(prev.fridayKahf?.notificationOnly),
                                          },
                                        }));
                                      }}
                                      className="w-full bg-white border border-[#D6C18D] rounded-xl px-2 py-1.5 text-[11px] font-bold text-[#172A28]"
                                    >
                                      {FRIDAY_KAHF_AUDIO_OPTIONS.map((opt) => (
                                        <option key={opt.id} value={opt.id}>
                                          {opt.title}
                                        </option>
                                      ))}
                                    </select>

                                    <AudioPreviewControls
                                      compact
                                      trackId={kahfOpt.id}
                                      trackLabel={kahfOpt.title}
                                      filePath={kahfOpt.filePath}
                                      onPlay={() =>
                                        soundService.playFridayKahf(
                                          kahfOpt.id,
                                          undefined,
                                          undefined,
                                          kahfCfg.volumePercent ?? 90
                                        )
                                      }
                                    />

                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[10.5px] font-bold text-gray-700">
                                        مستوى الصوت: {kahfCfg.volumePercent ?? 90}%
                                      </span>
                                      <input
                                        type="range"
                                        min={0}
                                        max={100}
                                        step={5}
                                        disabled={Boolean(kahfCfg.notificationOnly)}
                                        value={kahfCfg.volumePercent ?? 90}
                                        onChange={(e) =>
                                          handleUpdateReminder((prev) => ({
                                            ...prev,
                                            fridayKahf: {
                                              enabled: prev.fridayKahf?.enabled !== false,
                                              time: prev.fridayKahf?.time || '10:00',
                                              audioFile: prev.fridayKahf?.audioFile || 'kahf_1_3_friday',
                                              volumePercent: Number(e.target.value),
                                              notificationOnly: Boolean(prev.fridayKahf?.notificationOnly),
                                            },
                                          }))
                                        }
                                        className="w-36 accent-[#104B40] cursor-pointer disabled:opacity-45"
                                      />
                                    </div>

                                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                                      <span className="text-[10.5px] font-bold text-gray-700">
                                        إشعار صامت فقط يوم الجمعة (بدون صوت)
                                      </span>
                                      <input
                                        type="checkbox"
                                        checked={Boolean(kahfCfg.notificationOnly)}
                                        onChange={(e) =>
                                          handleUpdateReminder((prev) => ({
                                            ...prev,
                                            fridayKahf: {
                                              enabled: prev.fridayKahf?.enabled !== false,
                                              time: prev.fridayKahf?.time || '10:00',
                                              audioFile: prev.fridayKahf?.audioFile || 'kahf_1_3_friday',
                                              volumePercent: prev.fridayKahf?.volumePercent ?? 90,
                                              notificationOnly: e.target.checked,
                                            },
                                          }))
                                        }
                                        className="w-4 h-4 accent-[#104B40] cursor-pointer"
                                      />
                                    </label>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Group 1c: Daily 9:00 PM Surah Al-Mulk Reminder */}
                    {(() => {
                      const mulkCfg = reminderSettings.surahMulk || {
                        enabled: true,
                        time: '21:00',
                        audioFile: 'surah_mulk_9pm',
                        volumePercent: 90,
                        notificationOnly: false,
                      };
                      const mulkOpt =
                        SURAH_MULK_AUDIO_OPTIONS.find((o) => o.id === mulkCfg.audioFile) ||
                        SURAH_MULK_AUDIO_OPTIONS[0];
                      return (
                        <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                          <button
                            type="button"
                            onClick={() => toggleGroup('azkar_surah_mulk')}
                            className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-[#F3E8CE]/40"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-xs font-black text-gray-900 truncate">
                                تذكير قراءة سورة الملك يومياً (الساعة ٩:٠٠ مساءً)
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                                  mulkCfg.enabled !== false
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-gray-100 text-gray-500'
                                }`}
                              >
                                {mulkCfg.enabled !== false ? `يومياً ${mulkCfg.time || '21:00'}` : 'معطّل'}
                              </span>
                            </div>
                            <ChevronDown
                              className={`w-4 h-4 text-gray-500 transition-transform ${
                                expandedGroup === 'azkar_surah_mulk' ? 'rotate-180 text-[#104B40]' : ''
                              }`}
                            />
                          </button>
                          {expandedGroup === 'azkar_surah_mulk' && (
                            <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-3">
                              <div className="moazen-widget rounded-2xl p-3 border border-[#D6C18D] shadow-2xs space-y-2.5">
                                <div className="flex items-center justify-between pb-2 border-b border-[#D6C18D]/40">
                                  <div>
                                    <h5 className="text-xs font-black text-[#104B40]">
                                      إشعار سورة الملك المسائي
                                    </h5>
                                    <span className="text-[10px] text-[#4B5B58] font-sans">
                                      يعمل يومياً في الساعة 9:00 مساءً دون إنترنت
                                    </span>
                                  </div>
                                  <input
                                    type="checkbox"
                                    checked={mulkCfg.enabled !== false}
                                    onChange={(e) =>
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        surahMulk: {
                                          enabled: e.target.checked,
                                          time: prev.surahMulk?.time || '21:00',
                                          audioFile: prev.surahMulk?.audioFile || 'surah_mulk_9pm',
                                          volumePercent: prev.surahMulk?.volumePercent ?? 90,
                                          notificationOnly: Boolean(prev.surahMulk?.notificationOnly),
                                        },
                                      }))
                                    }
                                    className="w-5 h-5 accent-[#104B40] rounded cursor-pointer"
                                  />
                                </div>

                                {mulkCfg.enabled !== false && (
                                  <div className="space-y-2.5">
                                    <TimeSliderPicker
                                      label="موعد تذكير سورة الملك يومياً"
                                      sublabel="الافتراضي 9:00 مساءً (21:00)"
                                      value={mulkCfg.time || '21:00'}
                                      onChange={(newTime) =>
                                        handleUpdateReminder((prev) => ({
                                          ...prev,
                                          surahMulk: {
                                            enabled: prev.surahMulk?.enabled !== false,
                                            time: newTime,
                                            audioFile: prev.surahMulk?.audioFile || 'surah_mulk_9pm',
                                            volumePercent: prev.surahMulk?.volumePercent ?? 90,
                                            notificationOnly: Boolean(prev.surahMulk?.notificationOnly),
                                          },
                                        }))
                                      }
                                    />

                                    <AudioPreviewControls
                                      compact
                                      trackId={mulkOpt.id}
                                      trackLabel={mulkOpt.title}
                                      filePath={mulkOpt.filePath || SURAH_MULK_AUDIO_PATH}
                                      onPlay={() =>
                                        soundService.playSurahMulk(
                                          mulkOpt.id,
                                          undefined,
                                          undefined,
                                          mulkCfg.volumePercent ?? 90
                                        )
                                      }
                                    />

                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[10.5px] font-bold text-gray-700">
                                        مستوى الصوت: {mulkCfg.volumePercent ?? 90}%
                                      </span>
                                      <input
                                        type="range"
                                        min={0}
                                        max={100}
                                        step={5}
                                        disabled={Boolean(mulkCfg.notificationOnly)}
                                        value={mulkCfg.volumePercent ?? 90}
                                        onChange={(e) =>
                                          handleUpdateReminder((prev) => ({
                                            ...prev,
                                            surahMulk: {
                                              enabled: prev.surahMulk?.enabled !== false,
                                              time: prev.surahMulk?.time || '21:00',
                                              audioFile: prev.surahMulk?.audioFile || 'surah_mulk_9pm',
                                              volumePercent: Number(e.target.value),
                                              notificationOnly: Boolean(prev.surahMulk?.notificationOnly),
                                            },
                                          }))
                                        }
                                        className="w-36 accent-[#104B40] cursor-pointer disabled:opacity-45"
                                      />
                                    </div>

                                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                                      <span className="text-[10.5px] font-bold text-gray-700">
                                        إشعار صامت فقط (بدون صوت)
                                      </span>
                                      <input
                                        type="checkbox"
                                        checked={Boolean(mulkCfg.notificationOnly)}
                                        onChange={(e) =>
                                          handleUpdateReminder((prev) => ({
                                            ...prev,
                                            surahMulk: {
                                              enabled: prev.surahMulk?.enabled !== false,
                                              time: prev.surahMulk?.time || '21:00',
                                              audioFile: prev.surahMulk?.audioFile || 'surah_mulk_9pm',
                                              volumePercent: prev.surahMulk?.volumePercent ?? 90,
                                              notificationOnly: e.target.checked,
                                            },
                                          }))
                                        }
                                        className="w-4 h-4 accent-[#104B40] cursor-pointer"
                                      />
                                    </label>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Group 2: Salawat on the Prophet ﷺ (Fixed and Comprehensive) */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('azkar_salawat')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-black text-gray-900 truncate">
                            تذكير الصلاة على النبي ﷺ (تكرار دوري أو موعد يومي)
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              reminderSettings.salawat.enabled
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-gray-100 text-gray-500'
                            }`}
                          >
                            {reminderSettings.salawat.enabled
                              ? reminderSettings.salawat.repeatType === 'once'
                                ? `يومياً ${reminderSettings.salawat.startTime || '08:00'}`
                                : `كل ${reminderSettings.salawat.repeatInterval} ${
                                    reminderSettings.salawat.repeatUnit === 'hours'
                                      ? 'ساعة'
                                      : 'دقيقة'
                                  }`
                              : 'معطّل'}
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'azkar_salawat' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'azkar_salawat' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-3.5">
                          {/* 1. Master Toggle */}
                          <div className="moazen-widget flex items-center justify-between pb-2 border-b border-gray-200/80 p-2.5 rounded-xl border">
                            <div>
                              <span className="text-xs font-bold text-gray-900 block">
                                تفعيل التذكير الصوتي بالصلاة على النبي ﷺ
                              </span>
                              <span className="text-[10px] text-gray-500 font-sans block">
                                يعمل في الخلفية بصوت هادئ وإشعار قياسي دون إيقاظ شاشة الهاتف
                              </span>
                            </div>
                            <input
                              type="checkbox"
                              checked={reminderSettings.salawat.enabled}
                              onChange={(e) =>
                                handleUpdateReminder((prev) => ({
                                  ...prev,
                                  salawat: { ...prev.salawat, enabled: e.target.checked },
                                }))
                              }
                              className="w-5 h-5 accent-[#104B40] rounded cursor-pointer"
                            />
                          </div>

                          {/* 2. Mode Selector: Once Daily vs Periodic Repeating */}
                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-gray-700 block">
                              نمط التذكير:
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    salawat: { ...prev.salawat, repeatType: 'repeat' },
                                  }))
                                }
                                className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 cursor-pointer transition-all ${
                                  reminderSettings.salawat.repeatType !== 'once'
                                    ? 'bg-emerald-50/80 border-[#104B40] text-[#104B40] ring-1 ring-[#104B40]'
                                    : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                                }`}
                              >
                                <span>تكرار دوري مستمر</span>
                                <span className="text-[10px] font-normal opacity-80">
                                  كل فترة زمنية (دقيقة / ساعة)
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    salawat: { ...prev.salawat, repeatType: 'once' },
                                  }))
                                }
                                className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 cursor-pointer transition-all ${
                                  reminderSettings.salawat.repeatType === 'once'
                                    ? 'bg-emerald-50/80 border-[#104B40] text-[#104B40] ring-1 ring-[#104B40]'
                                    : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                                }`}
                              >
                                <span>موعد يومي محدد</span>
                                <span className="text-[10px] font-normal opacity-80">
                                  مرة واحدة يومياً في ساعة ثابتة
                                </span>
                              </button>
                            </div>
                          </div>

                          {/* 3. Time Pickers based on chosen mode */}
                          {reminderSettings.salawat.repeatType === 'once' ? (
                            /* Mode: Once Daily Fixed Time */
                            <TimeSliderPicker
                              label="موعد التنبيه اليومي الثابت بالصلاة على النبي ﷺ"
                              sublabel="حرك المنزلق لاختيار الساعة والدقيقة (تنبيه هادئ بالخلفية)"
                              value={reminderSettings.salawat.startTime || '08:00'}
                              onChange={(newTime) =>
                                handleUpdateReminder((prev) => ({
                                  ...prev,
                                  salawat: {
                                    ...prev.salawat,
                                    startTime: newTime,
                                  },
                                }))
                              }
                            />
                          ) : (
                            /* Mode: Periodic Repeating */
                            <div className="space-y-3">
                              {/* Interval config */}
                              <div className="moazen-widget p-3 rounded-xl border border-gray-200 flex items-center justify-between text-xs">
                                <div>
                                  <span className="font-bold text-gray-900 block">
                                    تكرار التذكير كل:
                                  </span>
                                  <span className="text-[10px] text-gray-500 block">
                                    حدد الفارق الزمني بين كل تذكير
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    value={salawatIntervalInput}
                                    onChange={(e) => {
                                      const digits = e.target.value.replace(/[^0-9]/g, '').slice(0, 3);
                                      setSalawatIntervalInput(digits);
                                      if (digits !== '') {
                                        const parsed = parseInt(digits, 10);
                                        if (parsed >= 1) {
                                          const clamped = Math.min(240, parsed);
                                          handleUpdateReminder((prev) => ({
                                            ...prev,
                                            salawat: {
                                              ...prev.salawat,
                                              repeatInterval: clamped,
                                            },
                                          }));
                                        }
                                      }
                                    }}
                                    onBlur={() => {
                                      const parsed = parseInt(salawatIntervalInput, 10);
                                      const clamped = isNaN(parsed) || parsed < 1 ? 15 : Math.min(240, parsed);
                                      setSalawatIntervalInput(String(clamped));
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        salawat: {
                                          ...prev.salawat,
                                          repeatInterval: clamped,
                                        },
                                      }));
                                    }}
                                    className="w-16 bg-white/85 border border-[#C5A059]/45 rounded-lg px-2 py-1.5 text-xs font-bold text-center font-mono text-[#104B40]"
                                  />
                                  <select
                                    value={reminderSettings.salawat.repeatUnit || 'minutes'}
                                    onChange={(e) =>
                                      handleUpdateReminder((prev) => ({
                                        ...prev,
                                        salawat: {
                                          ...prev.salawat,
                                          repeatUnit: e.target.value as RepeatUnit,
                                        },
                                      }))
                                    }
                                    className="bg-gray-50 border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-bold"
                                  >
                                    <option value="minutes">دقيقة</option>
                                    <option value="hours">ساعة</option>
                                  </select>
                                </div>
                              </div>

                              {/* Continuous 24-Hour Salawat Window */}
                              {(() => {
                                const previewWin = computeSalawatWindowForDate(
                                  new Date(),
                                  reminderSettings.salawat,
                                  draftUser.city,
                                  draftUser
                                );
                                return (
                                  <div className="space-y-3">
                                    <div className="moazen-widget p-3 rounded-xl border border-[#D6C18D] space-y-1.5">
                                      <span className="text-xs font-bold text-[#104B40] block">
                                        جدولة متواصلة على مدار 24 ساعة
                                      </span>
                                      <span className="text-[10px] text-gray-600 block">
                                        يعمل تذكير الصلاة على النبي ﷺ طوال اليوم (00:00 - 23:59) دون إيقاف تلقائي بعد الفجر أو غيره، مع احترام أولوية الأذان والأذكار
                                      </span>
                                      <p className="text-[10.5px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1">
                                        {`النطاق النشط يومياً: من ${previewWin.startTimeStr} حتى ${previewWin.endTimeStr}`}
                                      </p>
                                    </div>

                                    <TimeSliderPicker
                                      label="يبدأ التذكير الدوري من الساعة"
                                      sublabel="بداية نافذة التذكيرات اليومية (الافتراضي 00:00)"
                                      value={reminderSettings.salawat.startTime || '00:00'}
                                      onChange={(newTime) =>
                                        handleUpdateReminder((prev) => ({
                                          ...prev,
                                          salawat: {
                                            ...prev.salawat,
                                            autoAfterFajrIqama: false,
                                            startTime: newTime,
                                          },
                                        }))
                                      }
                                    />

                                    <TimeSliderPicker
                                      label="ينتهي التذكير الدوري عند الساعة"
                                      sublabel="نهاية نافذة التذكيرات اليومية (الافتراضي 23:59)"
                                      value={reminderSettings.salawat.endTime || '23:59'}
                                      onChange={(newTime) =>
                                        handleUpdateReminder((prev) => ({
                                          ...prev,
                                          salawat: {
                                            ...prev.salawat,
                                            autoAfterFajrIqama: false,
                                            endTime: newTime,
                                          },
                                        }))
                                      }
                                    />
                                  </div>
                                );
                              })()}
                            </div>
                          )}

                          {/* Independent Salawat Volume Slider */}
                          <div className="moazen-widget rounded-2xl p-3 border border-[#D6C18D] shadow-2xs space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <Volume2 className="w-4 h-4 text-[#104B40]" />
                                <div>
                                  <h5 className="text-xs font-black text-gray-900">
                                    مستوى صوت الصلاة على النبي ﷺ (مستقل)
                                  </h5>
                                  <span className="text-[10px] text-gray-500 block">
                                    مستقل تماماً عن صوت الأذان والأذكار
                                  </span>
                                </div>
                              </div>
                              <span className="text-xs font-black font-mono text-[#104B40] bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg">
                                {reminderSettings.salawat.volumePercent ?? 85}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={5}
                              disabled={Boolean(reminderSettings.salawat.notificationOnly)}
                              value={reminderSettings.salawat.volumePercent ?? 85}
                              onChange={(e) => {
                                const vol = Number(e.target.value);
                                handleUpdateReminder((prev) => ({
                                  ...prev,
                                  salawat: { ...prev.salawat, volumePercent: vol },
                                }));
                              }}
                              className="w-full accent-[#104B40] cursor-pointer disabled:opacity-45"
                            />
                            <label className="flex items-center justify-between gap-2 pt-1 cursor-pointer">
                              <span className="text-[10.5px] font-bold text-gray-700">
                                إشعار صامت فقط دون تشغيل الصوت
                              </span>
                              <input
                                type="checkbox"
                                checked={Boolean(reminderSettings.salawat.notificationOnly)}
                                onChange={(e) =>
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    salawat: {
                                      ...prev.salawat,
                                      notificationOnly: e.target.checked,
                                      autoPlaySound: !e.target.checked,
                                    },
                                  }))
                                }
                                className="w-4 h-4 accent-[#104B40] cursor-pointer"
                              />
                            </label>
                          </div>

                          {/* 4. Audio Selection (Fixed ID/Path match & Clean cards) */}
                          <div className="space-y-1.5 pt-1">
                            <label className="text-[11px] font-bold text-gray-700 block">
                              صيغة التسجيل الصوتي للصلاة على النبي ﷺ:
                            </label>
                            {SALAWAT_AUDIO_OPTIONS.map((opt) => {
                              const isSelected =
                                reminderSettings.salawat.audioFile === opt.id ||
                                reminderSettings.salawat.audioFile === opt.filePath;
                              return (
                                <div
                                  key={opt.id}
                                  onClick={() =>
                                    handleUpdateReminder((prev) => ({
                                      ...prev,
                                      salawat: { ...prev.salawat, audioFile: opt.id },
                                    }))
                                  }
                                  className={`p-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-all ${
                                    isSelected
                                      ? 'bg-emerald-50/80 border-[#104B40] font-bold text-[#104B40] ring-1 ring-[#104B40]'
                                      : 'bg-white border-gray-200 hover:bg-gray-50 text-gray-800'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div
                                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                        isSelected
                                          ? 'border-[#104B40] bg-[#104B40]'
                                          : 'border-gray-300 bg-white'
                                      }`}
                                    >
                                      {isSelected && (
                                        <div className="w-1.5 h-1.5 rounded-full bg-white" />
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <span className="block font-black text-gray-900 truncate">
                                        {opt.title}
                                      </span>
                                      <span className="text-[10px] text-gray-500 block truncate font-sans">
                                        {opt.description}
                                      </span>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleAuditionReminderAudio(opt.id, opt.filePath, 'salawat');
                                    }}
                                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                                      playingReminderTrack === opt.id
                                        ? 'bg-rose-100 text-rose-700'
                                        : 'bg-gray-100 hover:bg-gray-200 text-gray-800'
                                    }`}
                                  >
                                    {playingReminderTrack === opt.id ? (
                                      <>
                                        <Square className="w-3.5 h-3.5 text-rose-600 fill-current" />
                                        <span className="text-[10px]">إيقاف</span>
                                      </>
                                    ) : (
                                      <>
                                        <Play className="w-3.5 h-3.5 text-[#104B40] fill-current" />
                                        <span className="text-[10px]">استماع</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 3: Qiyam al-Layl */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('azkar_qiyam')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <span className="text-xs font-black text-gray-900">
                          قيام الليل وحساب أثلاث الليل الشرعية
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'azkar_qiyam' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'azkar_qiyam' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-2.5">
                          {/* Grid & Live 3-Period Night Calculation (Maghrib -> Next Fajr) */}
                          <div className="moazen-widget grid grid-cols-3 gap-1.5 text-center p-2.5 rounded-xl border border-gray-200 bg-white">
                            <div>
                              <span className="text-[9px] font-bold text-gray-500 block">
                                الثلث الأول
                              </span>
                              <span className="text-xs font-black text-indigo-800 font-sans block mt-0.5">
                                {nightThirds.firstThirdEndFormatted}
                              </span>
                            </div>
                            <div>
                              <span className="text-[9px] font-bold text-gray-500 block">
                                منتصف الليل
                              </span>
                              <span className="text-xs font-black text-[#104B40] font-sans block mt-0.5">
                                {nightThirds.midnightFormatted}
                              </span>
                            </div>
                            <div>
                              <span className="text-[9px] font-black text-amber-800 block">
                                الثلث الأخير
                              </span>
                              <span className="text-xs font-black text-amber-700 font-sans block mt-0.5">
                                {nightThirds.lastThirdStartFormatted}
                              </span>
                            </div>
                          </div>

                          {/* 3 Independent Qiyam al-Layl Periods */}
                          {(() => {
                            const qCfg = reminderSettings.qiyam;
                            const nightSched = computeThreePeriodNightSchedule(
                              draftUser.city,
                              new Date(),
                              draftUser.calculationMethod,
                              draftUser.asrJuristicMethod || 'standard',
                              draftUser.manualPrayerAdjustments || {},
                              dstMode,
                              draftUser.highLatitudeRule || 'angle_based'
                            );
                            const qAudioChoices = dedupeAudioOptionsById([
                              ...QIYAM_AUDIO_OPTIONS.map((o) => ({
                                id: o.id,
                                label: o.title,
                                filePath: o.filePath,
                              })),
                              {
                                id: 'dua_after_azan',
                                label: 'الدعاء الخاشع القصير',
                                filePath: DUA_AFTER_AZAN_AUDIO_FILE,
                              },
                              ...getCombinedAzanVoices(true).map((a) => ({
                                id: a.id,
                                label: `أذان: ${a.name}`,
                                filePath: a.filePath,
                              })),
                            ]);

                            const formatRemaining = (targetDate: Date): string => {
                              let targetMs = targetDate.getTime();
                              if (targetMs <= liveNowMs) {
                                targetMs += 24 * 60 * 60 * 1000;
                              }
                              const totalMins = Math.max(0, Math.round((targetMs - liveNowMs) / 60000));
                              const hrs = Math.floor(totalMins / 60);
                              const mins = totalMins % 60;
                              return hrs > 0 ? `متبقي ${hrs} س و ${mins} د` : `متبقي ${mins} د`;
                            };

                            const periods = [
                              {
                                id: 'firstThird',
                                title: 'الثلث الأول من الليل',
                                baseDate: nightSched.firstThirdTime,
                                formattedBase: nightThirds.firstThirdEndFormatted,
                                enabled: qCfg?.firstThirdEnabled !== false,
                                audio: qCfg?.firstThirdAudio || 'qiyam_first_third',
                                volume: qCfg?.firstThirdVolumePercent ?? 85,
                                leadMinutes: qCfg?.firstThirdLeadMinutes ?? 0,
                                notificationOnly: Boolean(qCfg?.firstThirdNotificationOnly),
                                previewKey: 'qiyam_first_third',
                              },
                              {
                                id: 'midnight',
                                title: 'منتصف الليل الشرعي',
                                baseDate: nightSched.midnightTime,
                                formattedBase: nightThirds.midnightFormatted,
                                enabled: Boolean(qCfg?.midnightEnabled),
                                audio: qCfg?.midnightAudio || 'qiyam_first_third',
                                volume: qCfg?.midnightVolumePercent ?? 85,
                                leadMinutes: qCfg?.midnightLeadMinutes ?? 0,
                                notificationOnly: Boolean(qCfg?.midnightNotificationOnly),
                                previewKey: 'qiyam_midnight',
                              },
                              {
                                id: 'lastThird',
                                title: 'الثلث الأخير من الليل والأسحار',
                                baseDate: nightSched.lastThirdTime,
                                formattedBase: nightThirds.lastThirdStartFormatted,
                                enabled: qCfg?.lastThirdEnabled !== false,
                                audio: qCfg?.lastThirdAudio || 'qiyam_last_third',
                                volume: qCfg?.lastThirdVolumePercent ?? 90,
                                leadMinutes: qCfg?.lastThirdLeadMinutes ?? 0,
                                notificationOnly: Boolean(qCfg?.lastThirdNotificationOnly),
                                previewKey: 'qiyam_last_third',
                              },
                            ] as const;

                            return (
                              <div className="space-y-2.5">
                                {periods.map((period) => {
                                  const effectiveTrigger = applyLeadMinutesBefore(
                                    period.baseDate,
                                    period.leadMinutes
                                  );
                                  const effectiveTimeStr = effectiveTrigger.toLocaleTimeString(
                                    currentLang === 'ar' ? 'ar-EG' : 'en-US',
                                    { hour: '2-digit', minute: '2-digit' }
                                  );
                                  const selectedChoice =
                                    qAudioChoices.find((c) => c.id === period.audio) || qAudioChoices[0];
                                  return (
                                    <div
                                      key={period.id}
                                      className={`moazen-widget p-3 rounded-2xl border space-y-2 text-xs ${
                                        period.enabled
                                          ? 'border-[#C5A059] bg-white shadow-2xs'
                                          : 'border-gray-200 bg-gray-50/60 opacity-85'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <div>
                                          <span className="font-black text-[#104B40] block">
                                            {period.title}
                                          </span>
                                          <span className="text-[10px] text-gray-600 block">
                                            الموعد المحسوب: {period.formattedBase}
                                            {period.leadMinutes > 0
                                              ? ` • التنبيه ${effectiveTimeStr} (قبلها بـ ${period.leadMinutes} د)`
                                              : ''}
                                            {' • '}
                                            <span className="font-bold text-[#9A7732]">
                                              {formatRemaining(effectiveTrigger)}
                                            </span>
                                          </span>
                                        </div>
                                        <input
                                          type="checkbox"
                                          checked={period.enabled}
                                          onChange={(e) => {
                                            const checked = e.target.checked;
                                            handleUpdateReminder((prev) => ({
                                              ...prev,
                                              qiyam: {
                                                ...prev.qiyam,
                                                ...(period.id === 'firstThird'
                                                  ? { firstThirdEnabled: checked }
                                                  : period.id === 'midnight'
                                                  ? { midnightEnabled: checked }
                                                  : { lastThirdEnabled: checked }),
                                              },
                                            }));
                                          }}
                                          className="w-5 h-5 accent-[#104B40] cursor-pointer shrink-0"
                                        />
                                      </div>

                                      {period.enabled && (
                                        <div className="space-y-2 pt-2 border-t border-gray-100">
                                          <div className="flex items-center gap-2">
                                            <select
                                              value={period.audio}
                                              onChange={(e) => {
                                                const val = e.target.value;
                                                handleUpdateReminder((prev) => ({
                                                  ...prev,
                                                  qiyam: {
                                                    ...prev.qiyam,
                                                    ...(period.id === 'firstThird'
                                                      ? { firstThirdAudio: val }
                                                      : period.id === 'midnight'
                                                      ? { midnightAudio: val }
                                                      : { lastThirdAudio: val }),
                                                  },
                                                }));
                                              }}
                                              className="flex-1 bg-white border border-gray-200 rounded-xl px-2 py-1.5 text-[11px] font-bold text-[#172A28]"
                                            >
                                              {qAudioChoices.map((ch) => (
                                                <option key={ch.id} value={ch.id}>
                                                  {ch.label}
                                                </option>
                                              ))}
                                            </select>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                if (playingReminderTrack === period.previewKey) {
                                                  soundService.stopAudio();
                                                  setPlayingReminderTrack(null);
                                                } else {
                                                  handleAuditionReminderAudio(
                                                    period.previewKey,
                                                    selectedChoice.filePath,
                                                    'qiyam'
                                                  );
                                                }
                                              }}
                                              className="px-2.5 py-1.5 rounded-xl bg-[#104B40] text-white text-[11px] font-bold cursor-pointer shrink-0"
                                            >
                                              {playingReminderTrack === period.previewKey ? 'إيقاف' : 'معاينة'}
                                            </button>
                                          </div>

                                          <div className="grid grid-cols-2 gap-2 items-center">
                                            <div>
                                              <span className="text-[10px] font-bold text-gray-600 block mb-0.5">
                                                التنبيه قبل الموعد:
                                              </span>
                                              <select
                                                value={period.leadMinutes}
                                                onChange={(e) => {
                                                  const mins = Number(e.target.value) || 0;
                                                  handleUpdateReminder((prev) => ({
                                                    ...prev,
                                                    qiyam: {
                                                      ...prev.qiyam,
                                                      ...(period.id === 'firstThird'
                                                        ? { firstThirdLeadMinutes: mins }
                                                        : period.id === 'midnight'
                                                        ? { midnightLeadMinutes: mins }
                                                        : { lastThirdLeadMinutes: mins }),
                                                    },
                                                  }));
                                                }}
                                                className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 text-[11px] font-bold text-[#104B40]"
                                              >
                                                <option value={0}>في الموعد تماماً</option>
                                                <option value={5}>قبل بـ 5 دقائق</option>
                                                <option value={10}>قبل بـ 10 دقائق</option>
                                                <option value={15}>قبل بـ 15 دقيقة</option>
                                                <option value={30}>قبل بـ 30 دقيقة</option>
                                                <option value={45}>قبل بـ 45 دقيقة</option>
                                                <option value={60}>قبل بـ 60 دقيقة</option>
                                              </select>
                                            </div>
                                            <div>
                                              <span className="text-[10px] font-bold text-gray-600 block mb-0.5">
                                                مستوى الصوت: {period.volume}%
                                              </span>
                                              <input
                                                type="range"
                                                min={0}
                                                max={100}
                                                step={5}
                                                disabled={period.notificationOnly}
                                                value={period.volume}
                                                onChange={(e) => {
                                                  const vol = Number(e.target.value);
                                                  handleUpdateReminder((prev) => ({
                                                    ...prev,
                                                    qiyam: {
                                                      ...prev.qiyam,
                                                      ...(period.id === 'firstThird'
                                                        ? { firstThirdVolumePercent: vol }
                                                        : period.id === 'midnight'
                                                        ? { midnightVolumePercent: vol }
                                                        : { lastThirdVolumePercent: vol }),
                                                    },
                                                  }));
                                                }}
                                                className="w-full accent-[#104B40] cursor-pointer disabled:opacity-45"
                                              />
                                            </div>
                                          </div>

                                          <label className="flex items-center justify-between gap-2 cursor-pointer">
                                            <span className="text-[10.5px] font-bold text-gray-700">
                                              إشعار فقط لهذه الفترة (بدون صوت)
                                            </span>
                                            <input
                                              type="checkbox"
                                              checked={period.notificationOnly}
                                              onChange={(e) => {
                                                const notifOnly = e.target.checked;
                                                handleUpdateReminder((prev) => ({
                                                  ...prev,
                                                  qiyam: {
                                                    ...prev.qiyam,
                                                    ...(period.id === 'firstThird'
                                                      ? { firstThirdNotificationOnly: notifOnly }
                                                      : period.id === 'midnight'
                                                      ? { midnightNotificationOnly: notifOnly }
                                                      : { lastThirdNotificationOnly: notifOnly }),
                                                  },
                                                }));
                                              }}
                                              className="w-4 h-4 accent-[#104B40] cursor-pointer"
                                            />
                                          </label>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            );
                          })()}

                          {/* Custom Scheduled Qiyam al-Layl Notification Time + Pre-written Quran/Hadith Text */}
                          <div className="moazen-widget rounded-2xl border border-[#C5A059] p-3 space-y-3 bg-[#FFFDF8]">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="w-7 h-7 rounded-xl bg-[#104B40] text-[#F5D77F] flex items-center justify-center shrink-0">
                                  <Moon className="w-3.5 h-3.5" />
                                </div>
                                <div className="min-w-0">
                                  <span className="text-xs font-black text-[#104B40] block">
                                    تنبيه وقت مخصص لقيام الليل
                                  </span>
                                  <span className="text-[10px] text-[#4B5B58] block truncate">
                                    اختر ساعة الإشعار ونص التذكير القرآني أو النبوي
                                  </span>
                                </div>
                              </div>
                              <input
                                type="checkbox"
                                aria-label="تفعيل تنبيه قيام الليل المخصص"
                                checked={extSetup.qiyamNightAlertEnabled}
                                onChange={(e) => {
                                  const enabled = e.target.checked;
                                  handleUpdateQiyamExtended(
                                    (prev) => ({
                                      ...prev,
                                      qiyamNightAlertEnabled: enabled,
                                    }),
                                    enabled
                                      ? '✓ تم تفعيل تنبيه قيام الليل المخصص'
                                      : 'تم إيقاف تنبيه قيام الليل المخصص'
                                  );
                                }}
                                className="w-4 h-4 accent-[#104B40] cursor-pointer shrink-0"
                              />
                            </div>

                            {extSetup.qiyamNightAlertEnabled && (
                              <div className="space-y-3 pt-2 border-t border-[#D6C18D]/50">
                                {/* Specific Time Picker + Quick Night Snap Buttons */}
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <label
                                    htmlFor="settings-qiyam-time"
                                    className="text-xs font-bold text-[#172A28]"
                                  >
                                    وقت إشعار قيام الليل:
                                  </label>
                                  <input
                                    id="settings-qiyam-time"
                                    type="time"
                                    value={normalizeQiyamTime(extSetup.qiyamNightTime)}
                                    onChange={(e) => {
                                      const nextTime = normalizeQiyamTime(e.target.value);
                                      handleUpdateQiyamExtended((prev) => ({
                                        ...prev,
                                        qiyamNightTime: nextTime,
                                      }));
                                    }}
                                    className="bg-white border border-[#C5A059] rounded-xl px-3 py-1.5 text-xs font-black text-[#104B40] font-mono cursor-pointer"
                                  />
                                </div>

                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-[10px] font-bold text-[#4B5B58]">
                                    أوقات سريعة:
                                  </span>
                                  {[
                                    {
                                      label: `الثلث الأخير (${nightThirds.lastThirdStartFormatted})`,
                                      time24: formatTime24FromDate(nightThirds.lastThirdStart),
                                    },
                                    {
                                      label: `منتصف الليل (${nightThirds.midnightFormatted})`,
                                      time24: formatTime24FromDate(nightThirds.midnight),
                                    },
                                    { label: '02:30 ص', time24: '02:30' },
                                    { label: '03:15 ص', time24: '03:15' },
                                  ].map((slot) => {
                                    const active =
                                      normalizeQiyamTime(extSetup.qiyamNightTime) === slot.time24;
                                    return (
                                      <button
                                        key={slot.time24 + slot.label}
                                        type="button"
                                        onClick={() =>
                                          handleUpdateQiyamExtended((prev) => ({
                                            ...prev,
                                            qiyamNightTime: slot.time24,
                                          }))
                                        }
                                        className={`text-[10px] px-2 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                                          active
                                            ? 'bg-[#104B40] text-white'
                                            : 'bg-[#F6EEDC] text-[#104B40] border border-[#D6C18D] hover:bg-[#EDE2C8]'
                                        }`}
                                      >
                                        {slot.label}
                                      </button>
                                    );
                                  })}
                                </div>

                                {/* Pre-written Quranic & Hadith Reminder Selector */}
                                <div className="space-y-1.5">
                                  <span className="text-[11px] font-extrabold text-[#104B40] block">
                                    اختر نص التذكير (آية قرآنية أو حديث نبوي):
                                  </span>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                    {QIYAM_REMINDER_PRESETS.map((preset) => {
                                      const isSelected =
                                        extSetup.qiyamReminderPresetId === preset.id;
                                      return (
                                        <button
                                          key={preset.id}
                                          type="button"
                                          onClick={() =>
                                            handleUpdateQiyamExtended(
                                              (prev) => ({
                                                ...prev,
                                                qiyamReminderPresetId: preset.id,
                                                qiyamReminderText: preset.textAr,
                                              }),
                                              `✓ تم اختيار تذكير: ${preset.titleAr}`
                                            )
                                          }
                                          className={`text-right p-2 rounded-xl border transition-all cursor-pointer ${
                                            isSelected
                                              ? 'bg-[#104B40] text-white border-[#C5A059] shadow-xs'
                                              : 'bg-white text-[#172A28] border-[#D6C18D]/70 hover:border-[#C5A059]'
                                          }`}
                                        >
                                          <div className="flex items-center justify-between gap-1 mb-0.5">
                                            <span className="text-[10.5px] font-black truncate">
                                              {preset.titleAr}
                                            </span>
                                            <span
                                              className={`text-[8.5px] px-1.5 py-0.5 rounded-full font-bold shrink-0 ${
                                                isSelected
                                                  ? 'bg-[#C5A059] text-[#0E2B22]'
                                                  : preset.category === 'quran'
                                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                                  : 'bg-amber-50 text-amber-900 border border-amber-200'
                                              }`}
                                            >
                                              {preset.category === 'quran' ? 'قرآن' : 'حديث'}
                                            </span>
                                          </div>
                                          <p
                                            className={`text-[9.5px] line-clamp-2 leading-snug ${
                                              isSelected ? 'text-[#F5F0E1]' : 'text-[#4B5B58]'
                                            }`}
                                          >
                                            {preset.textAr}
                                          </p>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                {/* Live Preview & Custom Edit of Notification Text */}
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[10.5px] font-bold text-[#172A28]">
                                      نص الإشعار المجدول:
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const preset = getQiyamPresetById(
                                          extSetup.qiyamReminderPresetId
                                        );
                                        handleUpdateQiyamExtended(
                                          (prev) => ({
                                            ...prev,
                                            qiyamReminderText: preset.textAr,
                                          }),
                                          '✓ تم استعادة النص المعتمد'
                                        );
                                      }}
                                      className="text-[10px] font-bold text-[#9A7732] hover:underline cursor-pointer"
                                    >
                                      استعادة النص الأصلي
                                    </button>
                                  </div>
                                  <textarea
                                    rows={2}
                                    value={extSetup.qiyamReminderText || ''}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setExtSetup((prev) => ({
                                        ...prev,
                                        qiyamReminderText: val,
                                      }));
                                    }}
                                    className="w-full rounded-xl border border-[#D6C18D] bg-white p-2 text-[11px] font-medium text-[#172A28] leading-relaxed focus:outline-none focus:ring-1 focus:ring-[#104B40]"
                                    placeholder="اكتب أو اختر نص تذكير قيام الليل..."
                                  />
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[9.5px] text-[#4B5B58]">
                                      المصدر:{' '}
                                      {
                                        getQiyamPresetById(extSetup.qiyamReminderPresetId)
                                          .sourceAr
                                      }
                                    </span>
                                    <button
                                      type="button"
                                      onClick={handlePreviewQiyamNotification}
                                      className="px-3 py-1.5 rounded-xl bg-[#104B40] hover:bg-[#0B3D35] text-white text-[10.5px] font-bold cursor-pointer transition-colors shrink-0"
                                    >
                                      معاينة الإشعار الآن
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Ruqyah moved to RuqyahModal */}
                  </div>
                )}

                {/* 7. Ramadan & Fasting Subpage */}
                {activeWidgetId === 'ramadan_fasting' && (
                  <div className="space-y-2.5">
                    {/* Group 1: Iftar & Cannon */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('ramadan_iftar')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <span className="text-xs font-black text-gray-900">
                          موعد الإفطار وتنبيه مدفع الإفطار
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'ramadan_iftar' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'ramadan_iftar' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-2">
                          <div className="moazen-widget rounded-xl p-3 border border-gray-200 flex items-center justify-between">
                            <div>
                              <h5 className="text-xs font-bold text-gray-900">
                                تنبيه الإفطار (المغرب: {iftarTimeFormatted})
                              </h5>
                            </div>
                            <input
                              type="checkbox"
                              checked={reminderSettings.iftarReminder?.enabled ?? true}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                handleUpdateReminder((prev) => ({
                                  ...prev,
                                  iftarReminder: {
                                    ...(prev.iftarReminder || { enabled: true }),
                                    enabled: checked,
                                  },
                                }));
                              }}
                              className="w-4 h-4 accent-[#104B40]"
                            />
                          </div>

                          <div className="moazen-widget rounded-xl p-3 border border-gray-200 flex items-center justify-between">
                            <div>
                              <h5 className="text-xs font-bold text-gray-900">
                                صوت مدفع الإفطار (قبل المغرب بـ 16 ثانية)
                              </h5>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleAuditionReminderAudio(
                                    'iftar_cannon_1',
                                    '/audio/iftar_cannon.mp3',
                                    'cannon'
                                  )
                                }
                                className="p-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-bold text-[#104B40]"
                              >
                                {playingReminderTrack === 'iftar_cannon_1'
                                  ? 'إيقاف'
                                  : 'تجربة الصوت'}
                              </button>
                              <input
                                type="checkbox"
                                checked={reminderSettings.iftarCannon.enabled}
                                onChange={(e) =>
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    iftarCannon: { ...prev.iftarCannon, enabled: e.target.checked },
                                  }))
                                }
                                className="w-4 h-4 accent-[#104B40]"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group 2: Suhur & Musaharati */}
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('ramadan_suhur')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <span className="text-xs font-black text-gray-900">
                          موعد الإمساك وصوت المسحراتي
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'ramadan_suhur' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'ramadan_suhur' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-2">
                          <div className="moazen-widget rounded-xl p-3 border border-gray-200 flex items-center justify-between">
                            <div>
                              <h5 className="text-xs font-bold text-gray-900">
                                تنبيه الإمساك قبل الفجر ({imsakTimeFormatted})
                              </h5>
                            </div>
                            <select
                              value={imsakLeadMins}
                              onChange={(e) =>
                                handleUpdateReminder((prev) => ({
                                  ...prev,
                                  imsakReminder: {
                                    ...(prev.imsakReminder || {
                                      enabled: true,
                                      minutesBeforeFajr: 10,
                                    }),
                                    minutesBeforeFajr: Number(e.target.value) || 10,
                                  },
                                }))
                              }
                              className="bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 text-xs font-bold"
                            >
                              <option value={5}>5 دقائق</option>
                              <option value={10}>10 دقائق</option>
                              <option value={15}>15 دقيقة</option>
                              <option value={20}>20 دقيقة</option>
                            </select>
                          </div>

                          <div className="moazen-widget rounded-2xl p-3.5 border border-[#D6C18D] shadow-2xs space-y-3">
                            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                              <div>
                                <h5 className="text-xs font-black text-gray-900">صوت ونداء المسحراتي</h5>
                                <span className="text-[10px] text-gray-500 font-sans block">
                                  إيقاظ رمضاني عذب بالدف والتسبيح قبل الإمساك
                                </span>
                              </div>
                              <input
                                type="checkbox"
                                checked={reminderSettings.musaharati.enabled}
                                onChange={(e) =>
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    musaharati: { ...prev.musaharati, enabled: e.target.checked },
                                  }))
                                }
                                className="w-5 h-5 accent-[#104B40] rounded cursor-pointer"
                              />
                            </div>
                            {reminderSettings.musaharati.enabled && (
                              <TimeSliderPicker
                                label="موعد نداء المسحراتي"
                                sublabel="حرك المنزلق لضبط وقت إيقاظ السحور"
                                value={reminderSettings.musaharati.time || '03:30'}
                                onChange={(newTime) =>
                                  handleUpdateReminder((prev) => ({
                                    ...prev,
                                    musaharati: { ...prev.musaharati, time: newTime },
                                  }))
                                }
                              />
                            )}

                            {/* Musaharati Audio Preview & Explicit Save Selection */}
                            <div className="pt-2 border-t border-gray-100 space-y-2.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-black text-[#104B40]">
                                  معاينة واختيار نغمة المسحراتي:
                                </span>
                                <span className="text-[10px] text-[#4B5B58] font-sans">
                                  استمع قبل الاعتماد
                                </span>
                              </div>

                              <div className="space-y-2">
                                {MUSAHARATI_AUDIO_OPTIONS.map((opt) => {
                                  const isPendingSelected = pendingMusaharatiAudio === opt.id;
                                  const isCommitted = savedMusaharatiAudio === opt.id;
                                  const isThisPlaying =
                                    musaharatiPreviewId === opt.id && musaharatiPreviewState === 'playing';
                                  const isThisPaused =
                                    musaharatiPreviewId === opt.id && musaharatiPreviewState === 'paused';
                                  const durLabel = musaharatiDurations[opt.id];

                                  return (
                                    <div
                                      key={opt.id}
                                      onClick={() => {
                                        setPendingMusaharatiAudio(opt.id);
                                        setReminderSettings((prev) => ({
                                          ...prev,
                                          musaharati: { ...prev.musaharati, audioFile: opt.id },
                                        }));
                                      }}
                                      className={`p-3 rounded-xl border text-xs cursor-pointer transition-all space-y-2 ${
                                        isPendingSelected
                                          ? 'bg-emerald-50/85 border-[#104B40] ring-1 ring-[#104B40]'
                                          : 'bg-white/90 border-gray-200 hover:bg-gray-50'
                                      }`}
                                    >
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                          <div
                                            className={`w-4 h-4 mt-0.5 rounded-full border flex items-center justify-center shrink-0 ${
                                              isPendingSelected
                                                ? 'border-[#104B40] bg-[#104B40]'
                                                : 'border-gray-300 bg-white'
                                            }`}
                                          >
                                            {isPendingSelected && (
                                              <div className="w-1.5 h-1.5 rounded-full bg-white" />
                                            )}
                                          </div>
                                          <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                              <span className="font-black text-[#172A28]">
                                                {opt.title}
                                              </span>
                                              {isCommitted && (
                                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-[#104B40]">
                                                  المعتمد حالياً
                                                </span>
                                              )}
                                              {durLabel && durLabel !== '--:--' && (
                                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-[#FAF6EA] border border-[#C5A059]/45 text-[#9A7732]">
                                                  {durLabel}
                                                </span>
                                              )}
                                            </div>
                                            <span className="text-[10px] text-[#4B5B58] block mt-0.5 font-sans">
                                              {opt.description}
                                            </span>
                                          </div>
                                        </div>
                                      </div>

                                      {/* Play / Pause / Stop Controls */}
                                      <div
                                        className="flex items-center justify-end gap-1.5 pt-1"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <button
                                          type="button"
                                          onClick={() => handleMusaharatiPlayPause(opt.id, opt.filePath)}
                                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                                            isThisPlaying
                                              ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                              : isThisPaused
                                              ? 'bg-emerald-100 text-[#104B40] border border-emerald-300'
                                              : 'bg-gray-100 hover:bg-gray-200 text-[#104B40]'
                                          }`}
                                        >
                                          {isThisPlaying ? (
                                            <>
                                              <Pause className="w-3.5 h-3.5 fill-current" />
                                              <span>إيقاف مؤقت</span>
                                            </>
                                          ) : isThisPaused ? (
                                            <>
                                              <Play className="w-3.5 h-3.5 fill-current" />
                                              <span>متابعة</span>
                                            </>
                                          ) : (
                                            <>
                                              <Play className="w-3.5 h-3.5 fill-current" />
                                              <span>تشغيل</span>
                                            </>
                                          )}
                                        </button>

                                        {(isThisPlaying || isThisPaused) && (
                                          <button
                                            type="button"
                                            onClick={handleStopMusaharatiPreview}
                                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 bg-rose-100 hover:bg-rose-200 text-rose-700 cursor-pointer transition-colors"
                                          >
                                            <Square className="w-3 h-3 fill-current" />
                                            <span>إيقاف</span>
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>

                              <button
                                type="button"
                                onClick={handleSaveMusaharatiSelection}
                                className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                                  pendingMusaharatiAudio !== savedMusaharatiAudio
                                    ? 'bg-[#104B40] hover:bg-[#0D3D34] text-white shadow-sm'
                                    : 'bg-[#FAF6EA] hover:bg-[#F3ECD6] text-[#104B40] border border-[#C5A059]/60'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>
                                  {pendingMusaharatiAudio !== savedMusaharatiAudio
                                    ? 'حفظ واعتماد الصوت المختار للمسحراتي'
                                    : 'تم اعتماد هذا الصوت للمسحراتي ✓'}
                                </span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 8. Privacy Policy Subpage */}
                {activeWidgetId === 'privacy_policy' && (
                  <div className="space-y-2.5">
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('privacy_terms')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <span className="text-xs font-black text-gray-900">
                          سياسة الخصوصية وحماية بياناتك (العمل المحلي أولاً — Offline-First)
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'privacy_terms' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'privacy_terms' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-2">
                          <p className="text-xs text-gray-700 leading-relaxed font-semibold">
                            يعمل تطبيق رفيق المسلم بمنهجية العمل المحلي أولاً (Offline-First) بدون حسابات
                            تسجيل أو إعلانات أو شبكات تتبع أو بيع للبيانات، مع استخدام اتصال HTTPS آمن
                            فقط في الميزات الاختيارية التي يطلبها المستخدم:
                          </p>
                          <p className="text-[11px] text-gray-600 leading-relaxed">
                            • تُحسب مواقيت الصلاة واتجاه القبلة والأذكار والتسبيحات وتُحفظ إعداداتك محلياً داخل جهازك دون رفعها تلقائياً.
                            <br />• الموقع الجغرافي (GPS أو البحث عن مدينة): يُرسل فقط عند طلبك عبر HTTPS إلى OpenStreetMap Nominatim لتحديد اسم المدينة وإلى Open-Meteo عند تفعيل الطقس المحلي.
                            <br />• معلم القرآن «شيخي» والميكروفون والملفات: لا يُسجّل الصوت ولا تُرسل التلاوة أو ملف الدراسة للخادم إلا عند ضغطك على زر التسميع أو التحليل.
                            <br />• البث والتحميل عبر HTTPS: مكتبة الأذان السحابية (Archive.org) والتلاوات (mp3quran.net / everyayah.com) والخلفيات (Wikimedia / Pexels) تُحمّل فقط عند اختيارك تشغيلها أو تنزيلها.
                          </p>
                          <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs font-bold text-[#104B40] flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-[#104B40]" />
                            <span>خالٍ تماماً من الإعلانات وأدوات التتبع والحسابات الإلزامية</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 9. About App Subpage (حول التطبيق) */}
                {activeWidgetId === 'about_app' && (
                  <div className="space-y-2.5">
                    <div className="moazen-widget rounded-2xl p-4 border border-[#C5A059]/40 shadow-2xs space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-14 rounded-2xl bg-[#FAF1D4] border-2 border-[#C5A059]/65 overflow-hidden shrink-0">
                          <img
                            src="/assets/icons/rafeeq-icon-192.png"
                            alt="حول التطبيق"
                            className="w-full h-full object-cover object-center block"
                          />
                        </div>
                        <div>
                          <h4 className="text-sm font-black text-[#104B40]">
                            تطبيق رفيق المسلم
                          </h4>
                          <p
                            data-testid="about-version-trigger"
                            onClick={() => {
                              const nextCount = aboutVersionTapCount + 1;
                              if (nextCount >= 7) {
                                setAboutVersionTapCount(0);
                                setDevAudioDiagUnlocked(true);
                                try {
                                  localStorage.setItem('moazen_dev_audio_diag_unlocked', '1');
                                } catch {
                                  // ignore
                                }
                              } else {
                                setAboutVersionTapCount(nextCount);
                              }
                            }}
                            className="text-xs font-bold text-[#9A7732] mt-0.5 select-none cursor-default"
                          >
                            الإصدار 2.3.0 • مؤذنك الإسلامي .. رفيقك في طريق الإيمان
                          </p>
                        </div>
                      </div>
                      <p className="text-xs text-gray-600 leading-relaxed">
                        رفيق المسلم اليومي الشامل في كل مكان بالعالم؛ يجمع بين دقة مواقيت الصلاة الفلكية،
                        الأذان التلقائي، القرآن الكريم بالتفسير الميسر، معلم القرآن الذكي «شيخي» للتسميع
                        والحفظ، حصن المسلم، البوصلة، ومكتبة الخلفيات والأذكار الإسلامية بدون إعلانات.
                      </p>
                      {devAudioDiagUnlocked && (
                        <div className="pt-2 border-t border-[#D6C18D]/50">
                          <button
                            type="button"
                            data-testid="open-dev-audio-diagnostic-btn"
                            onClick={() => setAudioDiagnosticModalOpen(true)}
                            className="w-full py-2 px-3 rounded-xl bg-[#104B40] hover:bg-[#0D3D34] text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <Volume2 className="w-4 h-4 text-[#EBD6A0]" />
                            <span>سجل تتبع الصوتيات (للمطورين)</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('about_sources')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <span className="text-xs font-black text-gray-900">
                          المصادر العلمية والشرعية المعتمدة
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'about_sources' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'about_sources' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-1.5 text-xs text-gray-700">
                          <p>
                            • القرآن الكريم برواية حفص عن عاصم (مجمع الملك فهد لطباعة المصحف الشريف)
                          </p>
                          <p>• التفسير الميسر كاملاً (مجمع الملك فهد لطباعة المصحف الشريف)</p>
                          <p>• صحيح البخاري، صحيح مسلم، والأربعون النووية للإمام النووي</p>
                          <p>
                            • حصن المسلم من أذكار الكتاب والسنة للشيخ سعيد بن علي بن وهف القحطاني
                          </p>
                          <p>• الحسابات الفلكية لمواقيت الصلاة (أم القرى، الهيئة المصرية، رابطة العالم الإسلامي، ISNA)</p>
                        </div>
                      )}
                    </div>

                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('about_features')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <span className="text-xs font-black text-gray-900">
                          أبرز قدرات ومزايا التطبيق
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'about_features' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'about_features' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-1.5 text-xs text-gray-700">
                          <p>• قاعدة بيانات شاملة تضم أكثر من 205 دول ومئات المحافظات والمدن حول العالم</p>
                          <p>• تحديد موقع هجين (GPS + شبكة + عنوان تفصيلي) وحفظ آخر موقع موثوق</p>
                          <p>• إعدادات مستقلة لكل صلاة (تعديل الوقت بالدقائق، صوت المؤذن، التذكير قبل الأذان، والإقامة)</p>
                          <p>• نظام التسميع والحفظ الذكي «شيخي» مع لوحة إحصائيات متقدمة</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 10. Logout & Reset Subpage */}
                {activeWidgetId === 'about_reset' && (
                  <div className="space-y-2.5">
                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('reset_sources')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <span className="text-xs font-black text-gray-900">
                          المصادر العلمية والشرعية المعتمدة
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-500 transition-transform ${
                            expandedGroup === 'reset_sources' ? 'rotate-180 text-[#104B40]' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'reset_sources' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-1.5 text-xs text-gray-700">
                          <p>
                            • القرآن الكريم برواية حفص عن عاصم (مجمع الملك فهد لطباعة المصحف
                            الشريف)
                          </p>
                          <p>• التفسير الميسر كاملاً (مجمع الملك فهد لطباعة المصحف الشريف)</p>
                          <p>• صحيح البخاري، صحيح مسلم، والأربعون النووية للإمام النووي</p>
                          <p>
                            • حصن المسلم من أذكار الكتاب والسنة للشيخ سعيد بن علي بن وهف القحطاني
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="moazen-widget rounded-2xl border border-[#D6C18D] overflow-hidden shadow-2xs">
                      <button
                        type="button"
                        onClick={() => toggleGroup('reset_action')}
                        className="w-full p-3.5 flex items-center justify-between text-right cursor-pointer hover:bg-gray-50/70"
                      >
                        <span className="text-xs font-black text-rose-700">
                          تسجيل الخروج وإعادة ضبط التطبيق إلى حالته الأولى
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-rose-700 transition-transform ${
                            expandedGroup === 'reset_action' ? 'rotate-180 text-rose-700' : ''
                          }`}
                        />
                      </button>
                      {expandedGroup === 'reset_action' && (
                        <div className="p-3.5 bg-[#FAF4E4]/75 border-t border-[#D6C18D]/50 space-y-2">
                          <p className="text-xs text-gray-600">
                            سيؤدي هذا الإجراء إلى مسح التخصيصات والعودة إلى شاشة الإعداد الأولية
                            للتطبيق.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              soundService.stopAudio();
                              resetFirstRunPermissionsState();
                              resetAllFirstTimeOnboardingFlags();
                              reminderScheduler.setCompletedFirstTimeSetup(false);
                              if (onLogoutReset) onLogoutReset();
                              else onClose();
                            }}
                            className="w-full py-2.5 px-4 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <RotateCcw className="w-4 h-4" />
                            <span>تأكيد إعادة الضبط والخروج</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Save Feedback Banner if triggered */}
                {saveStatusBanner && (
                  <div
                    className={`p-3.5 rounded-2xl text-xs font-bold flex items-center gap-2 animate-fadeIn shadow-sm border ${
                      saveStatusBanner.type === 'success'
                        ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                        : 'bg-rose-50 text-rose-900 border-rose-300'
                    }`}
                  >
                    {saveStatusBanner.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
                    )}
                    <span>{saveStatusBanner.message}</span>
                  </div>
                )}

                {/* Explicit "حفظ التعديلات" (Save Changes) Action Button */}
                <div className="pt-2">
                  <button
                    type="button"
                    disabled={isSavingSettings}
                    onClick={() => handleSaveCurrentSection(activeWidgetId)}
                    className="moazen-widget w-full py-3.5 px-4 rounded-2xl text-[#104B40] font-black text-xs sm:text-sm shadow-md hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 border border-[#D6C18D] hover:border-[#C5A059] disabled:opacity-60"
                  >
                    <Save className="w-4 h-4 text-[#9A7732]" />
                    <span>
                      {isSavingSettings
                        ? 'جاري الحفظ...'
                        : t.saveChangesInSectionLabel(currentActiveWidget?.title || t.settingsTitle)}
                    </span>
                  </button>
                </div>

                {/* Back to Overview button at bottom of subpage */}
                <button
                  type="button"
                  onClick={() => requestSettingsNavigation({ type: 'subpage_back' })}
                  className="moazen-widget w-full py-3 text-[#104B40] rounded-2xl text-xs font-black flex items-center justify-center gap-2 cursor-pointer shadow-sm transition-all border border-[#D6C18D] hover:border-[#C5A059] active:scale-[0.98]"
                >
                  {isRtl ? (
                    <ChevronRight className="w-4 h-4 text-[#104B40]" />
                  ) : (
                    <ChevronLeft className="w-4 h-4 text-[#104B40]" />
                  )}
                  <span>{t.backToAllSettingsLabel}</span>
                </button>
              </div>
            )}
          </div>
            </div>
          </div>
        </div>
      </div>

      {/* Read-Only Morning / Evening Azkar Preview Modal (zero counter/reminder side-effects) */}
      {azkarPreviewCategory && (
        <div
          className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fadeIn"
          dir="rtl"
          onClick={() => setAzkarPreviewCategory(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[86dvh] bg-[#FAF6EA] rounded-3xl border-2 border-[#C5A059]/75 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-4 py-3.5 bg-gradient-to-r from-[#0B4D36] via-[#104B40] to-[#0B4D36] text-white flex items-center justify-between shrink-0 border-b border-[#C5A059]/50">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-white/15 border border-[#C5A059]/60 flex items-center justify-center shrink-0">
                  {azkarPreviewCategory === 'sabah' ? (
                    <Sun className="w-4 h-4 text-amber-300" />
                  ) : (
                    <Moon className="w-4 h-4 text-amber-200" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black truncate">
                    {azkarPreviewCategory === 'sabah'
                      ? 'معاينة أذكار الصباح المباركة'
                      : 'معاينة أذكار المساء المباركة'}
                  </h3>
                  <span className="text-[10px] text-amber-100/90 block font-sans">
                    وضع القراءة والمعاينة فقط • {previewAzkarItems.length} ذكراً
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAzkarPreviewCategory(null)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                title="إغلاق المعاينة"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            {/* Read-Only Notice */}
            <div className="px-4 py-2 bg-[#F3ECD6] border-b border-[#C5A059]/35 text-[11px] font-bold text-[#104B40] flex items-center gap-1.5 shrink-0">
              <Eye className="w-3.5 h-3.5 text-[#9A7732] shrink-0" />
              <span>هذه المعاينة للعرض والقراءة فقط ولا تؤثر على عدّاد الأذكار أو أوقات التذكير.</span>
            </div>

            {/* Azkar Cards List */}
            <div className="flex-1 overflow-y-auto smooth-scroll-container p-3 sm:p-4 space-y-3 bg-gradient-to-b from-[#FAF6EA] to-[#EFE8CE]/70">
              {previewAzkarItems.map((item, idx) => (
                <div
                  key={item.id}
                  className="moazen-widget rounded-2xl p-4 border border-[#C5A059]/45 shadow-xs space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#C5A059]/25">
                    <span className="text-[11px] font-black text-[#104B40]">
                      ذكر رقم {idx + 1}
                    </span>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#104B40] text-amber-100 border border-[#C5A059]/40">
                      التكرار: {item.count} {item.count === 1 ? 'مرة' : item.count <= 10 ? 'مرات' : 'مرة'}
                    </span>
                  </div>

                  <p className="text-lg sm:text-xl font-quran leading-loose font-bold text-[#172A28] select-text">
                    {item.text}
                  </p>

                  {item.fadl && (
                    <div className="p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200/70 text-[11px] sm:text-xs text-[#104B40] leading-relaxed font-semibold">
                      <span className="font-black text-[#0B4D36]">الفضل: </span>
                      {item.fadl}
                    </div>
                  )}

                  {item.source && (
                    <div className="text-[10px] text-[#4B5B58] font-sans">
                      المصدر: {item.source}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Footer Close */}
            <div className="p-3 bg-[#FAF6EA] border-t border-[#C5A059]/35 shrink-0">
              <button
                type="button"
                onClick={() => setAzkarPreviewCategory(null)}
                className="w-full py-2.5 rounded-xl bg-[#104B40] hover:bg-[#0D3D34] text-white text-xs font-bold cursor-pointer transition-colors"
              >
                إغلاق المعاينة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Standalone Full Permissions Management Page */}
      <PermissionsModal
        isOpen={permissionsModalOpen}
        onClose={() => setPermissionsModalOpen(false)}
        onUpdateCity={(city) => applyLocationToApp(city, 'الأذونات')}
      />

      {/* Developer-Only Audio Log Tracer Diagnostics */}
      <AudioDiagnosticModal
        isOpen={audioDiagnosticModalOpen}
        onClose={() => setAudioDiagnosticModalOpen(false)}
        onDisableDevMode={() => {
          setDevAudioDiagUnlocked(false);
          setAboutVersionTapCount(0);
          try {
            localStorage.removeItem('moazen_dev_audio_diag_unlocked');
          } catch {
            // ignore
          }
        }}
      />

      {/* Unsaved Changes Confirmation Dialog */}
      {showUnsavedDialog && (
        <div
          className="fixed inset-0 z-[95] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => {
            if (!isSavingSettings) {
              setShowUnsavedDialog(false);
              setPendingExitAction(null);
            }
          }}
        >
          <div
            className="moazen-widget rounded-3xl max-w-sm w-full p-5 shadow-2xl border-2 border-[#C5A059] space-y-4 text-right"
            dir="auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-[#9A7732] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-sm font-black font-cairo text-[#104B40]">
                  You have unsaved changes
                </h3>
                <p className="text-xs text-[#4B5B58] leading-relaxed font-semibold">
                  Would you like to save your changes before leaving this page?
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isSavingSettings}
                onClick={async () => {
                  const target = pendingExitAction || { type: 'close' as const };
                  const ok = await commitAllPendingSettings(activeWidgetId || 'general');
                  setShowUnsavedDialog(false);
                  if (ok) {
                    setPendingExitAction(null);
                    executeExitAction(target);
                  } else {
                    setPendingExitAction(null);
                  }
                }}
                className="flex-1 bg-[#104B40] hover:bg-[#0B3D35] disabled:opacity-50 text-white font-black text-xs py-2.5 rounded-xl transition-colors cursor-pointer"
              >
                {isSavingSettings ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                disabled={isSavingSettings}
                onClick={() => {
                  const target = pendingExitAction || { type: 'close' as const };
                  setDraftUser(baselineSnapshot.user);
                  setReminderSettings(baselineSnapshot.reminders);
                  setExtSetup(baselineSnapshot.extSetup);
                  setSmartWidgetEnabled(baselineSnapshot.smartWidgetEnabled);
                  setCurrentLang(baselineSnapshot.lang);
                  setDstMode(baselineSnapshot.dstMode);
                  setProfileNameInput(baselineSnapshot.profileName);
                  setSalawatIntervalInput(baselineSnapshot.salawatIntervalInput);
                  setPendingMusaharatiAudio(baselineSnapshot.musaharatiAudio);
                  setManualLatInput(String(baselineSnapshot.user.city?.latitude ?? 30.0444));
                  setManualLngInput(String(baselineSnapshot.user.city?.longitude ?? 31.2357));
                  setManualCityNameInput(baselineSnapshot.user.city?.name || '');
                  setSaveStatusBanner(null);
                  setShowUnsavedDialog(false);
                  setPendingExitAction(null);
                  executeExitAction(target);
                }}
                className="flex-1 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-black text-xs py-2.5 rounded-xl transition-colors cursor-pointer"
              >
                Discard
              </button>
              <button
                type="button"
                disabled={isSavingSettings}
                onClick={() => {
                  setShowUnsavedDialog(false);
                  setPendingExitAction(null);
                }}
                className="px-3 bg-[#FFFDF7] hover:bg-[#F5EFE0] disabled:opacity-50 text-[#4B5B58] font-bold text-xs py-2.5 rounded-xl border border-gray-300 transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
