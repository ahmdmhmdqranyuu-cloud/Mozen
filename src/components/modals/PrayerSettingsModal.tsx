import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ArrowRight,
  Clock,
  Volume2,
  RotateCcw,
  Save,
  Minus,
  Plus,
  Check,
  AlertCircle,
  Sun,
  Calendar,
  Moon,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import {
  PrayerAlertMode,
  PrayerConfig,
  PrayerKey,
  UserProfile,
} from '../../types';
import {
  ComprehensiveRemindersSettings,
  DEFAULT_REMINDERS_SETTINGS,
  DuhaAlertSettings,
  FridayGroomingSettings,
  FridayKahfReadSettings,
  FridayKahfSettings,
  SunriseAlertSettings,
  SurahMulkSettings,
} from '../../types/reminders';
import {
  OBLIGATORY_PRAYER_KEYS,
  PRAYER_ARABIC_NAMES,
  buildPrayerConfigDraftsMap,
  computeModifiedPrayerFields,
  hasAnyPrayerDraftChanges,
} from '../../utils/prayerSettings';
import { calculatePrayerTimes } from '../../utils/prayerTimes';
import {
  DUA_AFTER_AZAN_OPTIONS,
  DUHA_AUDIO_OPTIONS,
  FRIDAY_DOSARI_AUDIO_PATH,
  FRIDAY_GROOMING_AUDIO_OPTIONS,
  FRIDAY_KAHF_AUDIO_OPTIONS,
  IQAMA_VOICES,
  KAHF_FRIDAY_AUDIO_PATH,
  SUNRISE_AUDIO_OPTIONS,
  SUNRISE_SUNSET_AUDIO_PATH,
  SUNSET_AUDIO_OPTIONS,
  SURAH_MULK_AUDIO_OPTIONS,
  SURAH_MULK_AUDIO_PATH,
  DUHA_AUDIO_FILE,
  getCombinedAzanVoices,
  soundService,
} from '../../utils/audioPlayer';
import {
  NON_AZAN_LOCAL_TRACKS,
  dedupeAudioOptionsById,
  normalizeAzanVoiceId,
} from '../../utils/audioRegistry';
import { reminderScheduler } from '../../utils/reminderScheduler';
import { AudioPreviewControls } from '../common/AudioPreviewControls';

type ExtraAdvancedSection = 'sunrise' | 'duha' | 'friday' | 'surah_mulk';

interface AdvancedReminderDrafts {
  sunriseAlert: SunriseAlertSettings;
  sunsetAlert: SunriseAlertSettings;
  duhaAlert: DuhaAlertSettings;
  fridayGrooming: FridayGroomingSettings;
  fridayKahfRead: FridayKahfReadSettings;
  fridayKahf: FridayKahfSettings;
  surahMulk: SurahMulkSettings;
}

function buildAdvancedReminderDrafts(
  rem: ComprehensiveRemindersSettings
): AdvancedReminderDrafts {
  return {
    sunriseAlert: {
      ...DEFAULT_REMINDERS_SETTINGS.sunriseAlert!,
      ...(rem.sunriseAlert || {}),
    },
    sunsetAlert: {
      ...DEFAULT_REMINDERS_SETTINGS.sunsetAlert!,
      ...(rem.sunsetAlert || {}),
    },
    duhaAlert: {
      ...DEFAULT_REMINDERS_SETTINGS.duhaAlert!,
      ...(rem.duhaAlert || {}),
      fixedTime: rem.duhaAlert?.fixedTime || DEFAULT_REMINDERS_SETTINGS.duhaAlert!.fixedTime || '10:00',
    },
    fridayGrooming: {
      ...DEFAULT_REMINDERS_SETTINGS.fridayGrooming!,
      ...(rem.fridayGrooming || {}),
    },
    fridayKahfRead: {
      ...DEFAULT_REMINDERS_SETTINGS.fridayKahfRead!,
      ...(rem.fridayKahfRead || {}),
    },
    fridayKahf: {
      ...DEFAULT_REMINDERS_SETTINGS.fridayKahf!,
      ...(rem.fridayKahf || {}),
    },
    surahMulk: {
      ...DEFAULT_REMINDERS_SETTINGS.surahMulk!,
      ...(rem.surahMulk || {}),
    },
  };
}

function formatHHmm12Ar(hhmm: string): string {
  const [hRaw, mRaw] = (hhmm || '10:00').split(':').map(Number);
  const h24 = Number.isFinite(hRaw) ? hRaw : 10;
  const m = Number.isFinite(mRaw) ? mRaw : 0;
  const suffix = h24 < 12 ? 'ص' : 'م';
  const h12 = h24 % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

export type PrayerSettingsCommitMode = 'all_modified_only' | 'current_only';

interface PrayerSettingsModalProps {
  isOpen: boolean;
  initialPrayerKey: PrayerKey;
  user: UserProfile;
  onClose: () => void;
  onCommitDrafts: (
    baselines: Partial<Record<PrayerKey, PrayerConfig>>,
    drafts: Partial<Record<PrayerKey, PrayerConfig>>,
    mode: PrayerSettingsCommitMode,
    activePrayerKey: PrayerKey
  ) => void | Promise<void>;
  onOpenAzanLibrary?: () => void;
  /** Optional legacy callbacks retained for backwards compatibility */
  onSaveConfig?: (config: PrayerConfig) => void;
  onApplyToAllPrayers?: (config: PrayerConfig) => void;
}

const PRE_ALERT_DURATION_OPTIONS = [5, 10, 15, 20, 30, 45, 60];

const PRE_ALERT_VOICE_OPTIONS = [
  { id: 'azan_alert', label: 'الأذان' },
  { id: 'pre_prayer_15m', label: 'تنبيه قبل الصلاة المخصص' },
  { id: 'salawat_1', label: 'الصلاة على النبي ﷺ (١)' },
  { id: 'salawat_2', label: 'الصلاة على النبي ﷺ (٢)' },
  { id: 'salawat_3', label: 'الصلاة على النبي ﷺ (٣)' },
  { id: 'asmaa_allah_al_husna', label: 'أسماء الله الحسنى' },
];

const ALERT_MODE_OPTIONS: { id: PrayerAlertMode; label: string }[] = [
  { id: 'full_azan', label: 'الأذان الكامل' },
  { id: 'short_tone', label: 'الأذان القصير / تنبيه صوتي' },
  { id: 'vibrate_only', label: 'اهتزاز وإشعار فقط' },
  { id: 'silent', label: 'إشعار صامت بدون صوت' },
];

const IQAMA_PRESET_MINUTES = [5, 7, 10, 15, 20, 25, 30, 45];

function resolveObligatoryKey(key: PrayerKey | null | undefined): PrayerKey {
  if (key && OBLIGATORY_PRAYER_KEYS.includes(key)) {
    return key;
  }
  return 'fajr';
}

function formatArabicTime12(timestamp?: Date, fallbackTime?: string): string {
  if (!timestamp || Number.isNaN(timestamp.getTime())) {
    return fallbackTime || '--:--';
  }
  const h24 = timestamp.getHours();
  const m = timestamp.getMinutes();
  const suffix = h24 < 12 ? 'ص' : 'م';
  const h12 = h24 % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

interface TealToggleProps {
  checked: boolean;
  onChange: () => void;
  ariaLabel: string;
}

const TealToggle: React.FC<TealToggleProps> = ({ checked, onChange, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={onChange}
    className={`relative w-[50px] h-[27px] rounded-full p-0.5 transition-colors duration-200 cursor-pointer shrink-0 border ${
      checked
        ? 'bg-[#1F7A6D] border-[#104B40] shadow-inner'
        : 'bg-[#D7D2C3] border-[#C5B99B]'
    }`}
  >
    <span
      className={`block w-[21px] h-[21px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
        checked ? '-translate-x-[23px]' : 'translate-x-0'
      }`}
    />
  </button>
);

export const PrayerSettingsModal: React.FC<PrayerSettingsModalProps> = ({
  isOpen,
  initialPrayerKey,
  user,
  onClose,
  onCommitDrafts,
  onOpenAzanLibrary,
}) => {
  const [selectedPrayer, setSelectedPrayer] = useState<PrayerKey>(() =>
    resolveObligatoryKey(initialPrayerKey)
  );
  const [activeExtraSection, setActiveExtraSection] =
    useState<ExtraAdvancedSection | null>(null);
  const [baselines, setBaselines] = useState<Record<PrayerKey, PrayerConfig>>(() =>
    buildPrayerConfigDraftsMap(user, OBLIGATORY_PRAYER_KEYS)
  );
  const [drafts, setDrafts] = useState<Record<PrayerKey, PrayerConfig>>(() =>
    buildPrayerConfigDraftsMap(user, OBLIGATORY_PRAYER_KEYS)
  );
  const [remBaseline, setRemBaseline] = useState<AdvancedReminderDrafts>(() =>
    buildAdvancedReminderDrafts(reminderScheduler.getSettings())
  );
  const [remDraft, setRemDraft] = useState<AdvancedReminderDrafts>(() =>
    buildAdvancedReminderDrafts(reminderScheduler.getSettings())
  );
  const [, setPreviewKey] = useState<string | null>(null);
  const [, setLibraryRev] = useState(0);
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveErrorMsg, setSaveErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => setLibraryRev((r) => r + 1);
    window.addEventListener('azanLibraryUpdated', refresh);
    return () => window.removeEventListener('azanLibraryUpdated', refresh);
  }, []);

  const wasOpenRef = React.useRef(false);
  const userRef = React.useRef(user);
  userRef.current = user;

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      const targetKey = resolveObligatoryKey(initialPrayerKey);
      const freshMap = buildPrayerConfigDraftsMap(userRef.current, OBLIGATORY_PRAYER_KEYS);
      const freshRem = buildAdvancedReminderDrafts(reminderScheduler.getSettings());
      setSelectedPrayer(targetKey);
      setActiveExtraSection(null);
      setBaselines(freshMap);
      setDrafts(freshMap);
      setRemBaseline(freshRem);
      setRemDraft(freshRem);
      setShowSaveConfirm(false);
      setShowDiscardConfirm(false);
      setSaveErrorMsg(null);
      setIsSaving(false);
    } else if (!isOpen) {
      wasOpenRef.current = false;
      soundService.stopAudio();
      setPreviewKey(null);
    }
    return () => {
      soundService.stopAudio();
      setPreviewKey(null);
    };
  }, [isOpen, initialPrayerKey]);

  const hasPrayerChanges = useMemo(
    () => hasAnyPrayerDraftChanges(baselines, drafts, OBLIGATORY_PRAYER_KEYS),
    [baselines, drafts]
  );

  const hasReminderChanges = useMemo(
    () => JSON.stringify(remBaseline) !== JSON.stringify(remDraft),
    [remBaseline, remDraft]
  );

  const hasUnsavedChanges = hasPrayerChanges || hasReminderChanges;

  const handleAttemptClose = useCallback(() => {
    soundService.stopAudio();
    setPreviewKey(null);
    if (hasUnsavedChanges) {
      setShowDiscardConfirm(true);
      return;
    }
    onClose();
  }, [hasUnsavedChanges, onClose]);

  // Handle system / hardware back event inside this screen
  useEffect(() => {
    if (!isOpen) return;
    const onBack = (e: Event) => {
      if (showSaveConfirm) {
        e.preventDefault();
        if (!isSaving) setShowSaveConfirm(false);
      } else if (showDiscardConfirm) {
        e.preventDefault();
        if (!isSaving) setShowDiscardConfirm(false);
      } else if (hasUnsavedChanges) {
        e.preventDefault();
        setShowDiscardConfirm(true);
      }
    };
    window.addEventListener('moazenBackRequested', onBack);
    return () => window.removeEventListener('moazenBackRequested', onBack);
  }, [isOpen, showSaveConfirm, showDiscardConfirm, hasUnsavedChanges, isSaving]);

  const activeConfig = drafts[selectedPrayer] || baselines[selectedPrayer];

  const updateActiveDraft = useCallback(
    (updater: (prev: PrayerConfig) => PrayerConfig) => {
      setDrafts((prevMap) => {
        const current = prevMap[selectedPrayer];
        if (!current) return prevMap;
        return {
          ...prevMap,
          [selectedPrayer]: updater(current),
        };
      });
    },
    [selectedPrayer]
  );

  const handleSelectPrayerTab = (key: PrayerKey) => {
    soundService.stopAudio();
    setPreviewKey(null);
    setActiveExtraSection(null);
    setSelectedPrayer(key);
  };

  const handleSelectExtraTab = (section: ExtraAdvancedSection) => {
    soundService.stopAudio();
    setPreviewKey(null);
    setActiveExtraSection(section);
  };

  // Non-cumulative time calculation comparing offset=0 vs offset=draft.offsetMinutes
  const { astroTimeStr, adjustedTimeStr } = useMemo(() => {
    if (!activeConfig) {
      return { astroTimeStr: '--:--', adjustedTimeStr: '--:--' };
    }
    const now = new Date();
    const zeroAdj = {
      ...(user.manualPrayerAdjustments || {}),
      [selectedPrayer]: 0,
    };
    const baseTimes = calculatePrayerTimes(
      user.city,
      now,
      user.calculationMethod,
      user.asrJuristicMethod || 'standard',
      zeroAdj,
      user.dstMode,
      user.highLatitudeRule || 'angle_based'
    );
    const modifiedAdj = {
      ...(user.manualPrayerAdjustments || {}),
      [selectedPrayer]: activeConfig.offsetMinutes,
    };
    const modifiedTimes = calculatePrayerTimes(
      user.city,
      now,
      user.calculationMethod,
      user.asrJuristicMethod || 'standard',
      modifiedAdj,
      user.dstMode,
      user.highLatitudeRule || 'angle_based'
    );
    const baseItem = baseTimes.find((p) => p.key === selectedPrayer);
    const modifiedItem = modifiedTimes.find((p) => p.key === selectedPrayer);
    return {
      astroTimeStr: formatArabicTime12(baseItem?.timestamp, baseItem?.time),
      adjustedTimeStr: formatArabicTime12(modifiedItem?.timestamp, modifiedItem?.time),
    };
  }, [user, selectedPrayer, activeConfig?.offsetMinutes]);

  if (!isOpen || !activeConfig) return null;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2800);
  };

  const validateDrafts = (): string | null => {
    for (const k of OBLIGATORY_PRAYER_KEYS) {
      const cfg = drafts[k];
      if (!cfg) continue;
      if (!Number.isFinite(cfg.offsetMinutes) || cfg.offsetMinutes < -60 || cfg.offsetMinutes > 60) {
        return 'قيمة تعديل وقت الصلاة يجب أن تكون بين -60 و +60 دقيقة.';
      }
      if (!Number.isFinite(cfg.volumePercent) || cfg.volumePercent < 0 || cfg.volumePercent > 100) {
        return 'نسبة مستوى الصوت يجب أن تكون بين 0% و 100%.';
      }
      const iqamaMinutes = cfg.iqamaMinutes ?? 15;
      if (
        cfg.iqamaEnabled !== false &&
        (!Number.isFinite(iqamaMinutes) || iqamaMinutes < 1 || iqamaMinutes > 60)
      ) {
        return 'مدة الإقامة يجب أن تكون بين 1 و 60 دقيقة.';
      }
    }
    return null;
  };

  const commitAdvancedReminders = useCallback(() => {
    reminderScheduler.updateSettings((prev) => ({
      ...prev,
      sunriseAlert: remDraft.sunriseAlert,
      sunsetAlert: remDraft.sunsetAlert,
      duhaAlert: remDraft.duhaAlert,
      fridayGrooming: remDraft.fridayGrooming,
      fridayKahfRead: remDraft.fridayKahfRead,
      fridayKahf: remDraft.fridayKahf,
      surahMulk: remDraft.surahMulk,
    }));
    reminderScheduler.rescheduleAll();
    setRemBaseline(remDraft);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('reminderSettingsUpdated'));
    }
  }, [remDraft]);

  const handleCommit = async (
    mode: PrayerSettingsCommitMode,
    options?: { closeAfterSuccess?: boolean }
  ): Promise<boolean> => {
    soundService.stopAudio();
    setPreviewKey(null);
    setSaveErrorMsg(null);

    const validationError = validateDrafts();
    if (validationError) {
      setSaveErrorMsg(validationError);
      setShowSaveConfirm(false);
      setShowDiscardConfirm(false);
      return false;
    }

    setIsSaving(true);
    try {
      if (hasPrayerChanges || activeExtraSection === null) {
        await Promise.resolve(onCommitDrafts(baselines, drafts, mode, selectedPrayer));
      }
      if (hasReminderChanges) {
        commitAdvancedReminders();
      }
      setShowSaveConfirm(false);
      setShowDiscardConfirm(false);

      // Sync local baselines cleanly so dirty dots clear immediately after saving
      if (mode === 'all_modified_only') {
        const modifiedPatch: Partial<PrayerConfig> = {};
        const orderedKeys = [
          ...OBLIGATORY_PRAYER_KEYS.filter((k) => k !== selectedPrayer),
          selectedPrayer,
        ];
        orderedKeys.forEach((k) => {
          const changed = computeModifiedPrayerFields(baselines[k], drafts[k]);
          changed.forEach((field) => {
            (modifiedPatch as Record<string, unknown>)[field] = drafts[k][field];
          });
        });
        const committedMap = { ...baselines };
        OBLIGATORY_PRAYER_KEYS.forEach((k) => {
          committedMap[k] = {
            ...baselines[k],
            ...modifiedPatch,
            prayerKey: k,
            arabicName: PRAYER_ARABIC_NAMES[k],
          };
        });
        setBaselines(committedMap);
        setDrafts(committedMap);
        showToast('✓ تم حفظ التغييرات وتطبيق الإعدادات المعدلة بنجاح');
      } else {
        const committedMap = { ...baselines };
        OBLIGATORY_PRAYER_KEYS.forEach((k) => {
          const changed = computeModifiedPrayerFields(baselines[k], drafts[k]);
          if (changed.length > 0 || k === selectedPrayer) {
            committedMap[k] = { ...drafts[k] };
          }
        });
        setBaselines(committedMap);
        setDrafts(committedMap);
        showToast(
          activeExtraSection !== null
            ? '✓ تم حفظ إعدادات التنبيه وتحديث الجدولة بنجاح'
            : `✓ تم حفظ التغييرات لصلاة ${PRAYER_ARABIC_NAMES[selectedPrayer]} بنجاح`
        );
      }

      if (options?.closeAfterSuccess) {
        onClose();
      }
      return true;
    } catch (err) {
      console.error('Failed to commit prayer settings:', err);
      setSaveErrorMsg('تعذر حفظ التغييرات. يرجى التحقق وإعادة المحاولة.');
      setShowSaveConfirm(false);
      setShowDiscardConfirm(false);
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const offsetNum = activeConfig.offsetMinutes || 0;
  const offsetBadgeText =
    offsetNum > 0
      ? `+${offsetNum} دقيقة`
      : offsetNum < 0
      ? `${offsetNum} دقيقة`
      : '0 دقيقة';
  const offsetSliderPercent = ((offsetNum + 60) / 120) * 100;
  const iqamaMinutesValue = Math.max(
    1,
    Math.min(60, activeConfig.iqamaMinutes ?? (selectedPrayer === 'maghrib' ? 7 : 15))
  );
  const volumeValue = Math.max(0, Math.min(100, activeConfig.volumePercent ?? 100));

  return (
    <div
      className="fixed inset-0 flex flex-col overflow-hidden select-none muslim-plus-canvas animate-fadeIn"
      dir="rtl"
    >
      <div className="w-full h-full max-w-2xl mx-auto flex flex-col relative">
        {/* Top Mosque Silhouette Header Banner (Reference Design) */}
        <header className="relative overflow-hidden shrink-0 border-b border-[#C5A059]/60 bg-gradient-to-b from-[#165E51] via-[#1F7A6D]/75 to-[#FBF6E8]">
          {/* Subtle Mosque & Minarets Skyline Silhouette Artwork */}
          <svg
            aria-hidden="true"
            viewBox="0 0 800 160"
            preserveAspectRatio="xMidYMax slice"
            className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-full opacity-35"
          >
            <defs>
              <linearGradient id="skyWash" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#104B40" stopOpacity="0.6" />
                <stop offset="55%" stopColor="#2A8C7D" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#FBF6E8" stopOpacity="0.95" />
              </linearGradient>
            </defs>
            <rect width="800" height="160" fill="url(#skyWash)" />
            {/* Center Grand Dome & Minarets */}
            <path
              d="M0 160 L0 128 L42 128 L42 108 Q55 92 68 108 L68 128 L108 128 L108 70 L114 48 L120 70 L120 128 L165 128 L165 104 Q190 76 215 104 L215 128 L272 128 L272 58 L279 26 L286 58 L286 112 L338 112 C344 58 456 58 462 112 L514 112 L514 58 L521 26 L528 58 L528 128 L585 128 L585 104 Q610 76 635 104 L635 128 L680 128 L680 70 L686 48 L692 70 L692 128 L732 128 L732 108 Q745 92 758 108 L758 128 L800 128 L800 160 Z"
              fill="#104B40"
              fillOpacity="0.45"
            />
            <circle cx="400" cy="40" r="3.5" fill="#C5A059" fillOpacity="0.7" />
            <rect x="398.5" y="42" width="3" height="26" fill="#104B40" fillOpacity="0.5" />
          </svg>

          {/* Header Bar Controls (LTR layout matches visual placement: back-arrow left, title center, mosque badge right) */}
          <div
            dir="ltr"
            className="relative z-10 flex items-center justify-between gap-2 px-3.5 pt-[calc(env(safe-area-inset-top,0px)+10px)] pb-3"
          >
            {/* Back Arrow Circle */}
            <button
              type="button"
              onClick={handleAttemptClose}
              className="w-10 h-10 rounded-full bg-[#104B40] hover:bg-[#0B3D35] text-white border border-[#D6C18D]/80 shadow-md flex items-center justify-center transition-transform active:scale-95 cursor-pointer shrink-0"
              aria-label="رجوع"
              title="رجوع"
            >
              <ArrowRight className="w-5 h-5 rotate-180" />
            </button>

            {/* Centered Gold-Framed Pill Title */}
            <div className="px-4 sm:px-6 py-1.5 rounded-full bg-gradient-to-b from-[#FFFDF7] to-[#F3E7C9] border-2 border-[#C5A059] shadow-[0_3px_10px_rgba(16,75,64,0.18)] flex items-center justify-center min-w-0">
              <h1 className="text-[14px] sm:text-base font-black font-cairo text-[#104B40] truncate">
                إعدادات الصلاة المتقدمة
              </h1>
            </div>

            {/* Right Mosque Medallion Badge */}
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-full bg-[#FFFDF7] border-2 border-[#C5A059] shadow-md flex items-center justify-center shrink-0 text-[#104B40]"
            >
              <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current">
                <path d="M12 2.5l.8 1.9c.2.5-.1 1-.6 1.1V6c2.5.8 4.3 2.9 4.7 5.5H7.1c.4-2.6 2.2-4.7 4.7-5.5v-.5c-.5-.1-.8-.6-.6-1.1L12 2.5zM5 8.5l.7 2V19H4v-8.5l1-2zm14 0l1 2V19h-1.7v-8.5l.7-2zM7 12.5h10V19h-3.2v-2.8a1.8 1.8 0 0 0-3.6 0V19H7v-6.5z" />
              </svg>
            </div>
          </div>

          {/* 5 Obligatory Prayer Tabs Bar */}
          <div className="relative z-10 px-3 pb-1.5 space-y-1.5">
            <div className="grid grid-cols-5 gap-1.5">
              {OBLIGATORY_PRAYER_KEYS.map((key) => {
                const isActive = activeExtraSection === null && key === selectedPrayer;
                const isDirty =
                  computeModifiedPrayerFields(baselines[key], drafts[key]).length > 0;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectPrayerTab(key)}
                    className={`relative py-2 px-1 rounded-xl text-xs sm:text-[13px] font-black font-cairo transition-all cursor-pointer flex items-center justify-center gap-1 border ${
                      isActive
                        ? 'bg-[#104B40] text-white border-[#C5A059] shadow-md scale-[1.02]'
                        : 'bg-[#FAF5E7] text-[#172A28] border-[#D6C18D]/85 hover:bg-[#F3E9D2]'
                    }`}
                  >
                    <span>{PRAYER_ARABIC_NAMES[key]}</span>
                    {isDirty && (
                      <span
                        title="تعديلات غير محفوظة"
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isActive ? 'bg-[#E8C568]' : 'bg-[#C5A059]'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Extra Advanced Sections Bar: Sunrise, Duha, Friday, Surah Al-Mulk */}
            <div className="grid grid-cols-4 gap-1.5 pb-1">
              {(
                [
                  { id: 'sunrise' as const, label: 'الشروق', dirty: JSON.stringify(remBaseline.sunriseAlert) !== JSON.stringify(remDraft.sunriseAlert) || JSON.stringify(remBaseline.sunsetAlert) !== JSON.stringify(remDraft.sunsetAlert) },
                  { id: 'duha' as const, label: 'صلاة الضحى', dirty: JSON.stringify(remBaseline.duhaAlert) !== JSON.stringify(remDraft.duhaAlert) },
                  { id: 'friday' as const, label: 'الجمعة', dirty: JSON.stringify(remBaseline.fridayGrooming) !== JSON.stringify(remDraft.fridayGrooming) || JSON.stringify(remBaseline.fridayKahfRead) !== JSON.stringify(remDraft.fridayKahfRead) || JSON.stringify(remBaseline.fridayKahf) !== JSON.stringify(remDraft.fridayKahf) },
                  { id: 'surah_mulk' as const, label: 'سورة الملك', dirty: JSON.stringify(remBaseline.surahMulk) !== JSON.stringify(remDraft.surahMulk) },
                ]
              ).map((tab) => {
                const isActive = activeExtraSection === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSelectExtraTab(tab.id)}
                    className={`relative py-1.5 px-1 rounded-xl text-[11px] sm:text-xs font-black font-cairo transition-all cursor-pointer flex items-center justify-center gap-1 border ${
                      isActive
                        ? 'bg-[#104B40] text-white border-[#C5A059] shadow-sm'
                        : 'bg-[#FFFDF7]/90 text-[#104B40] border-[#D6C18D]/85 hover:bg-[#F3E9D2]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.dirty && (
                      <span
                        title="تعديلات غير محفوظة"
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isActive ? 'bg-[#E8C568]' : 'bg-[#C5A059]'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </header>

        {/* Live Feedback Toast & Save Error Banner */}
        {toastMsg && (
          <div className="mx-3 mt-2 rounded-xl bg-[#104B40] text-[#FCEBBE] border border-[#C5A059] text-xs font-bold py-2 px-3 text-center shadow-md shrink-0 flex items-center justify-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-[#E8C568]" />
            <span>{toastMsg}</span>
          </div>
        )}
        {saveErrorMsg && (
          <div
            role="alert"
            className="mx-3 mt-2 rounded-xl bg-rose-50 text-rose-800 border border-rose-300 text-xs font-bold py-2 px-3 text-center shadow-md shrink-0 flex items-center justify-center gap-1.5"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{saveErrorMsg}</span>
          </div>
        )}

        {/* Scrollable Content Area (Padding bottom clears BottomNav z-[60]) */}
        <div className="flex-1 overflow-y-auto smooth-scroll-container px-3 pt-3 pb-[92px] space-y-3.5">
          {activeExtraSection === null && (
          <>
          {/* SECTION 1: إعدادات الأذان */}
          <section className="moazen-widget rounded-2xl overflow-hidden border border-[#C5A059]/85 shadow-md">
            <div className="bg-gradient-to-l from-[#104B40] to-[#1A6356] px-4 py-2.5 flex items-center justify-between text-white border-b border-[#C5A059]/60">
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-[#E8C568]" />
                <h2 className="text-sm font-black font-cairo">إعدادات الأذان</h2>
              </div>
              <span className="text-[11px] font-bold text-[#F3E3B3] bg-[#0B3B32]/65 px-2.5 py-0.5 rounded-full border border-[#C5A059]/45">
                صلاة {PRAYER_ARABIC_NAMES[selectedPrayer]}
              </span>
            </div>

            <div className="divide-y divide-[#E5D7B6] px-3.5 py-1">
              {/* 1. تفعيل الأذان في وقت الصلاة */}
              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-xs sm:text-[13px] font-extrabold text-[#172A28]">
                  تفعيل الأذان في وقت الصلاة
                </span>
                <TealToggle
                  checked={activeConfig.soundEnabled}
                  ariaLabel="تفعيل الأذان في وقت الصلاة"
                  onChange={() =>
                    updateActiveDraft((prev) => ({
                      ...prev,
                      soundEnabled: !prev.soundEnabled,
                    }))
                  }
                />
              </div>

              {/* 2. مستوى صوت الأذان */}
              <div className="py-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-[13px] font-extrabold text-[#172A28]">
                    مستوى صوت الأذان
                  </span>
                  <span
                    dir="ltr"
                    className="px-2.5 py-0.5 rounded-lg bg-[#E9F2EE] border border-[#1F7A6D]/35 text-[11px] font-black text-[#104B40] tabular-nums"
                  >
                    {volumeValue}%
                  </span>
                </div>
                <div className="flex items-center gap-2.5" dir="ltr">
                  <span className="text-[10px] font-bold text-[#4B5B58] tabular-nums">0%</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={volumeValue}
                    onChange={(e) =>
                      updateActiveDraft((prev) => ({
                        ...prev,
                        volumePercent: Number(e.target.value),
                      }))
                    }
                    className="flex-1 h-1.5 rounded-lg appearance-none cursor-pointer accent-[#1F7A6D] bg-[#DFD2B2]"
                    aria-label="مستوى صوت الأذان"
                  />
                  <span className="text-[10px] font-bold text-[#4B5B58] tabular-nums">100%</span>
                </div>
              </div>

              {/* 3. تعديل وقت الصلاة (-60 .. +60 + إعادة ضبط + مقارنة) */}
              <div className="py-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-[13px] font-extrabold text-[#172A28]">
                    تعديل وقت الصلاة
                  </span>
                  <span
                    dir="rtl"
                    className="px-3 py-1 rounded-xl bg-[#E7F2EC] border border-[#1F7A6D]/30 text-xs font-black text-[#104B40] tabular-nums"
                  >
                    {offsetBadgeText}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateActiveDraft((prev) => ({
                        ...prev,
                        offsetMinutes: 0,
                      }))
                    }
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#F4EAD2] hover:bg-[#EADBB6] border border-[#C5A059]/70 text-[11px] font-extrabold text-[#104B40] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>إعادة ضبط</span>
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5" dir="ltr">
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveDraft((prev) => ({
                            ...prev,
                            offsetMinutes: Math.max(-60, (prev.offsetMinutes || 0) - 1),
                          }))
                        }
                        className="w-6 h-6 rounded-lg bg-[#F5ECD5] border border-[#C5A059]/60 text-[#104B40] flex items-center justify-center hover:bg-[#EADBB6] cursor-pointer shrink-0"
                        aria-label="إنقاص دقيقة"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <input
                        type="range"
                        min={-60}
                        max={60}
                        step={1}
                        value={offsetNum}
                        onChange={(e) =>
                          updateActiveDraft((prev) => ({
                            ...prev,
                            offsetMinutes: Number(e.target.value),
                          }))
                        }
                        style={{
                          background: `linear-gradient(to right, #1F7A6D 0%, #1F7A6D ${offsetSliderPercent}%, #DFD2B2 ${offsetSliderPercent}%, #DFD2B2 100%)`,
                        }}
                        className="flex-1 h-1.5 rounded-lg appearance-none cursor-pointer accent-[#104B40]"
                        aria-label="تعديل وقت الصلاة بالدقائق"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveDraft((prev) => ({
                            ...prev,
                            offsetMinutes: Math.min(60, (prev.offsetMinutes || 0) + 1),
                          }))
                        }
                        className="w-6 h-6 rounded-lg bg-[#F5ECD5] border border-[#C5A059]/60 text-[#104B40] flex items-center justify-center hover:bg-[#EADBB6] cursor-pointer shrink-0"
                        aria-label="زيادة دقيقة"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-bold text-[#4B5B58] mt-1 px-7">
                      <span>+60 دقيقة</span>
                      <span>-60 دقيقة</span>
                    </div>
                  </div>
                </div>

                {/* Comparison Banner */}
                <div className="rounded-xl bg-[#F2E6C7] border border-[#C5A059]/60 py-2 px-3 flex items-center justify-center gap-2 text-[11px] sm:text-xs font-extrabold text-[#172A28]">
                  <Clock className="w-3.5 h-3.5 text-[#104B40] shrink-0" />
                  <span className="tabular-nums">
                    الوقت الأصلي: {astroTimeStr}{' '}
                    <span className="text-[#9A7732] mx-1">←</span> بعد التعديل:{' '}
                    <span className="text-[#104B40] font-black">{adjustedTimeStr}</span>
                  </span>
                </div>
              </div>

              {/* 4. تذكير صوتي قبل الصلاة + المدة + الصوت */}
              <div className="py-3 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs sm:text-[13px] font-extrabold text-[#172A28]">
                    تذكير صوتي قبل الصلاة
                  </span>
                  <TealToggle
                    checked={activeConfig.preAlertEnabled}
                    ariaLabel="تذكير صوتي قبل الصلاة"
                    onChange={() =>
                      updateActiveDraft((prev) => ({
                        ...prev,
                        preAlertEnabled: !prev.preAlertEnabled,
                      }))
                    }
                  />
                </div>

                <div
                  className={`space-y-2.5 transition-opacity ${
                    activeConfig.preAlertEnabled ? 'opacity-100' : 'opacity-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#374B47]">
                      مدة التذكير قبل الصلاة
                    </span>
                    <select
                      disabled={!activeConfig.preAlertEnabled}
                      value={activeConfig.preAlertMinutes}
                      onChange={(e) =>
                        updateActiveDraft((prev) => ({
                          ...prev,
                          preAlertMinutes: Number(e.target.value),
                        }))
                      }
                      className="min-w-[140px] px-3 py-1.5 rounded-xl bg-[#FFFDF7] border border-[#C5A059]/80 text-xs font-extrabold text-[#104B40] focus:outline-none focus:border-[#104B40] cursor-pointer"
                    >
                      {PRE_ALERT_DURATION_OPTIONS.map((mins) => (
                        <option key={mins} value={mins}>
                          {mins} دقائق
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#374B47]">
                        اختيار صوت التنبيه
                      </span>
                      <select
                        disabled={!activeConfig.preAlertEnabled}
                        value={activeConfig.preAlertVoice || 'azan_alert'}
                        onChange={(e) => {
                          soundService.stopAudio();
                          updateActiveDraft((prev) => ({
                            ...prev,
                            preAlertVoice: e.target.value,
                          }));
                        }}
                        className="max-w-[185px] px-3 py-1.5 rounded-xl bg-[#FFFDF7] border border-[#C5A059]/80 text-xs font-extrabold text-[#104B40] focus:outline-none focus:border-[#104B40] cursor-pointer"
                      >
                        {PRE_ALERT_VOICE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    {(() => {
                      const vId = activeConfig.preAlertVoice || 'azan_alert';
                      const vLabel =
                        PRE_ALERT_VOICE_OPTIONS.find((o) => o.id === vId)?.label || vId;
                      const vPath =
                        vId === 'azan_alert' ? '/audio/abdulbasit.mp3' : `/audio/${vId}.mp3`;
                      return (
                        <AudioPreviewControls
                          compact
                          trackId={vId}
                          trackLabel={vLabel}
                          filePath={vPath}
                          onPlay={() =>
                            soundService.playPrePrayerAlert(
                              undefined,
                              undefined,
                              vId,
                              activeConfig.volumePercent ?? 100
                            )
                          }
                        />
                      );
                    })()}
                  </div>
                </div>
              </div>

              {/* 5. وضع الصامت أثناء وقت الصلاة + صوت الأذان الأساسي + طريقة التنبيه */}
              <div className="py-3 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs sm:text-[13px] font-extrabold text-[#172A28]">
                    وضع الصامت أثناء وقت الصلاة
                  </span>
                  <TealToggle
                    checked={activeConfig.silentDuringPrayer}
                    ariaLabel="وضع الصامت أثناء وقت الصلاة"
                    onChange={() =>
                      updateActiveDraft((prev) => ({
                        ...prev,
                        silentDuringPrayer: !prev.silentDuringPrayer,
                      }))
                    }
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#374B47]">
                      اختيار صوت الأذان الأساسي
                    </span>
                    {onOpenAzanLibrary && (
                      <button
                        type="button"
                        onClick={onOpenAzanLibrary}
                        className="text-[11px] font-bold text-[#104B40] bg-[#104B40]/10 hover:bg-[#104B40]/15 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                      >
                        + تحميل من مكتبة الأذانات
                      </button>
                    )}
                  </div>
                  {(() => {
                    const availableVoices = getCombinedAzanVoices(selectedPrayer === 'fajr');
                    const optionsList = dedupeAudioOptionsById([
                      ...availableVoices.map((v) => ({ id: v.id, label: v.name })),
                      { id: 'salawat_1', label: 'تنبيه الصلاة على النبي ﷺ' },
                    ]);
                    const resolvedValue = optionsList.some((o) => o.id === activeConfig.azanVoice)
                      ? activeConfig.azanVoice
                      : normalizeAzanVoiceId(activeConfig.azanVoice, selectedPrayer === 'fajr');
                    return (
                      <div className="space-y-2">
                        <select
                          value={resolvedValue}
                          onChange={(e) => {
                            const nextVoice = e.target.value;
                            soundService.stopAudio();
                            setPreviewKey(null);
                            updateActiveDraft((prev) => ({
                              ...prev,
                              azanVoice: nextVoice,
                            }));
                            const optLabel = optionsList.find((o) => o.id === nextVoice)?.label || nextVoice;
                            showToast(`تم اختيار: ${optLabel}`);
                          }}
                          className="w-full px-3 py-2 rounded-xl bg-[#FFFDF7] border border-[#C5A059]/80 text-xs font-extrabold text-[#104B40] focus:outline-none focus:border-[#104B40] cursor-pointer"
                        >
                          {optionsList.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        {(() => {
                          const foundAzan = availableVoices.find((v) => v.id === resolvedValue);
                          const foundNonAzan = NON_AZAN_LOCAL_TRACKS.find((t) => t.id === resolvedValue);
                          const label =
                            optionsList.find((o) => o.id === resolvedValue)?.label || resolvedValue;
                          const filePath = foundAzan?.filePath || foundNonAzan?.filePath;
                          const maxDuration =
                            activeConfig.alertMode === 'short_tone' ? 12000 : undefined;
                          return (
                            <AudioPreviewControls
                              compact
                              trackId={resolvedValue}
                              trackLabel={label}
                              filePath={filePath}
                              onPlay={() =>
                                soundService.playAzan(
                                  resolvedValue,
                                  selectedPrayer === 'fajr',
                                  undefined,
                                  undefined,
                                  activeConfig.volumePercent ?? 100,
                                  maxDuration
                                )
                              }
                            />
                          );
                        })()}
                      </div>
                    );
                  })()}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#374B47]">
                    طريقة التنبيه وقت الأذان
                  </span>
                  <select
                    value={activeConfig.alertMode}
                    onChange={(e) =>
                      updateActiveDraft((prev) => ({
                        ...prev,
                        alertMode: e.target.value as PrayerAlertMode,
                      }))
                    }
                    className="min-w-[170px] px-3 py-1.5 rounded-xl bg-[#FFFDF7] border border-[#C5A059]/80 text-xs font-extrabold text-[#104B40] focus:outline-none focus:border-[#104B40] cursor-pointer"
                  >
                    {ALERT_MODE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 2: إعدادات ما بعد الأذان */}
          <section className="moazen-widget rounded-2xl overflow-hidden border border-[#C5A059]/85 shadow-md">
            <div className="bg-gradient-to-l from-[#104B40] to-[#1A6356] px-4 py-2.5 flex items-center gap-2 text-white border-b border-[#C5A059]/60">
              {/* Supplication hands icon */}
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-[#E8C568]" strokeWidth="2">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M7 11v4a5 5 0 0 0 5 5 5 5 0 0 0 5-5v-4M9 7v4m6-4v4m-3-6v6"
                />
              </svg>
              <h2 className="text-sm font-black font-cairo">إعدادات ما بعد الأذان</h2>
            </div>

            <div className="divide-y divide-[#E5D7B6] px-3.5 py-1">
              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-xs sm:text-[13px] font-extrabold text-[#172A28]">
                  تفعيل الدعاء بعد الأذان
                </span>
                <TealToggle
                  checked={activeConfig.duaAfterPrayerEnabled}
                  ariaLabel="تفعيل الدعاء بعد الأذان"
                  onChange={() =>
                    updateActiveDraft((prev) => ({
                      ...prev,
                      duaAfterPrayerEnabled: !prev.duaAfterPrayerEnabled,
                    }))
                  }
                />
              </div>

              <div
                className={`py-3 space-y-2 transition-opacity ${
                  activeConfig.duaAfterPrayerEnabled ? 'opacity-100' : 'opacity-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#374B47]">
                    اختيار صوت الدعاء
                  </span>
                  <select
                    disabled={!activeConfig.duaAfterPrayerEnabled}
                    value={activeConfig.duaAfterVoice || 'dua_after_azan'}
                    onChange={(e) => {
                      soundService.stopAudio();
                      updateActiveDraft((prev) => ({
                        ...prev,
                        duaAfterVoice: e.target.value,
                      }));
                    }}
                    className="max-w-[185px] px-3 py-1.5 rounded-xl bg-[#FFFDF7] border border-[#C5A059]/80 text-xs font-extrabold text-[#104B40] focus:outline-none focus:border-[#104B40] cursor-pointer"
                  >
                    {DUA_AFTER_AZAN_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.title}
                      </option>
                    ))}
                  </select>
                </div>
                {(() => {
                  const vId = activeConfig.duaAfterVoice || 'dua_after_azan';
                  const opt =
                    DUA_AFTER_AZAN_OPTIONS.find((o) => o.id === vId) ||
                    DUA_AFTER_AZAN_OPTIONS[0];
                  return (
                    <AudioPreviewControls
                      compact
                      trackId={opt.id}
                      trackLabel={opt.title}
                      filePath={opt.filePath}
                      onPlay={() =>
                        soundService.playDuaAfterAzan(
                          undefined,
                          undefined,
                          activeConfig.volumePercent ?? 100,
                          opt.id
                        )
                      }
                    />
                  );
                })()}
              </div>
            </div>
          </section>

          {/* SECTION 3: إعدادات الإقامة */}
          <section className="moazen-widget rounded-2xl overflow-hidden border border-[#C5A059]/85 shadow-md">
            <div className="bg-gradient-to-l from-[#104B40] to-[#1A6356] px-4 py-2.5 flex items-center gap-2 text-white border-b border-[#C5A059]/60">
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-[#E8C568]">
                <path d="M12 2.5l.8 1.9c.2.5-.1 1-.6 1.1V6c2.5.8 4.3 2.9 4.7 5.5H7.1c.4-2.6 2.2-4.7 4.7-5.5v-.5c-.5-.1-.8-.6-.6-1.1L12 2.5zM5 8.5l.7 2V19H4v-8.5l1-2zm14 0l1 2V19h-1.7v-8.5l.7-2zM7 12.5h10V19h-3.2v-2.8a1.8 1.8 0 0 0-3.6 0V19H7v-6.5z" />
              </svg>
              <h2 className="text-sm font-black font-cairo">إعدادات الإقامة</h2>
            </div>

            <div className="divide-y divide-[#E5D7B6] px-3.5 py-1">
              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-xs sm:text-[13px] font-extrabold text-[#172A28]">
                  تفعيل تنبيه الإقامة
                </span>
                <TealToggle
                  checked={activeConfig.iqamaEnabled !== false}
                  ariaLabel="تفعيل تنبيه الإقامة"
                  onChange={() =>
                    updateActiveDraft((prev) => ({
                      ...prev,
                      iqamaEnabled: prev.iqamaEnabled === false,
                    }))
                  }
                />
              </div>

              <div
                className={`space-y-0 divide-y divide-[#E5D7B6] transition-opacity ${
                  activeConfig.iqamaEnabled !== false ? 'opacity-100' : 'opacity-50'
                }`}
              >
                <div className="py-3 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#374B47]">
                    الفارق بين الأذان والإقامة
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={activeConfig.iqamaEnabled === false}
                      onClick={() =>
                        updateActiveDraft((prev) => ({
                          ...prev,
                          iqamaMinutes: Math.max(1, iqamaMinutesValue - 1),
                        }))
                      }
                      className="w-7 h-7 rounded-lg bg-[#F5ECD5] border border-[#C5A059]/75 text-[#104B40] flex items-center justify-center hover:bg-[#EADBB6] cursor-pointer"
                      aria-label="إنقاص دقيقة إقامة"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>

                    <select
                      disabled={activeConfig.iqamaEnabled === false}
                      value={
                        IQAMA_PRESET_MINUTES.includes(iqamaMinutesValue)
                          ? iqamaMinutesValue
                          : 'custom'
                      }
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isNaN(val)) {
                          updateActiveDraft((prev) => ({
                            ...prev,
                            iqamaMinutes: val,
                          }));
                        }
                      }}
                      className="min-w-[105px] px-2.5 py-1.5 rounded-xl bg-[#E7F2EC] border border-[#1F7A6D]/35 text-xs font-black text-[#104B40] text-center focus:outline-none cursor-pointer"
                    >
                      {!IQAMA_PRESET_MINUTES.includes(iqamaMinutesValue) && (
                        <option value="custom">{iqamaMinutesValue} دقيقة</option>
                      )}
                      {IQAMA_PRESET_MINUTES.map((mins) => (
                        <option key={mins} value={mins}>
                          {mins} دقيقة
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={activeConfig.iqamaEnabled === false}
                      onClick={() =>
                        updateActiveDraft((prev) => ({
                          ...prev,
                          iqamaMinutes: Math.min(60, iqamaMinutesValue + 1),
                        }))
                      }
                      className="w-7 h-7 rounded-lg bg-[#F5ECD5] border border-[#C5A059]/75 text-[#104B40] flex items-center justify-center hover:bg-[#EADBB6] cursor-pointer"
                      aria-label="زيادة دقيقة إقامة"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="py-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#374B47]">
                      اختيار صوت الإقامة
                    </span>
                    <select
                      disabled={activeConfig.iqamaEnabled === false}
                      value={
                        activeConfig.iqamaVoice && activeConfig.iqamaVoice !== 'none'
                          ? activeConfig.iqamaVoice
                          : 'iqama_auto_default'
                      }
                      onChange={(e) => {
                        soundService.stopAudio();
                        updateActiveDraft((prev) => ({
                          ...prev,
                          iqamaVoice: e.target.value,
                        }));
                      }}
                      className="max-w-[185px] px-3 py-1.5 rounded-xl bg-[#FFFDF7] border border-[#C5A059]/80 text-xs font-extrabold text-[#104B40] focus:outline-none focus:border-[#104B40] cursor-pointer"
                    >
                      {IQAMA_VOICES.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  {(() => {
                    const vId =
                      activeConfig.iqamaVoice && activeConfig.iqamaVoice !== 'none'
                        ? activeConfig.iqamaVoice
                        : 'iqama_auto_default';
                    const opt = IQAMA_VOICES.find((v) => v.id === vId) || IQAMA_VOICES[0];
                    return (
                      <AudioPreviewControls
                        compact
                        trackId={opt.id}
                        trackLabel={opt.name}
                        filePath={opt.filePath}
                        onPlay={() =>
                          soundService.playIqama(
                            opt.id,
                            undefined,
                            undefined,
                            activeConfig.volumePercent ?? 100
                          )
                        }
                      />
                    );
                  })()}
                </div>
              </div>

              {/* Preserved Did-You-Pray reminder */}
              <div className="py-3 flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-extrabold text-[#172A28] block">
                    تذكير متابعة الصلاة «هل صليت؟»
                  </span>
                  <span className="text-[10.5px] text-[#4B5B58] font-medium">
                    تنبيه لطيف بعد الإقامة بـ 5 دقائق
                  </span>
                </div>
                <TealToggle
                  checked={activeConfig.didYouPrayEnabled !== false}
                  ariaLabel="تذكير متابعة الصلاة"
                  onChange={() =>
                    updateActiveDraft((prev) => ({
                      ...prev,
                      didYouPrayEnabled: prev.didYouPrayEnabled === false,
                    }))
                  }
                />
              </div>
            </div>
          </section>
          </>
          )}

          {/* EXTRA SECTION: الشروق (Sunrise + Sunset) */}
          {activeExtraSection === 'sunrise' && (
            <div className="space-y-3.5">
              {/* Sunrise Alert Card */}
              <section className="moazen-widget rounded-2xl overflow-hidden border border-[#C5A059]/85 shadow-md">
                <div className="bg-gradient-to-l from-[#104B40] to-[#1A6356] px-4 py-2.5 flex items-center justify-between text-white border-b border-[#C5A059]/60">
                  <div className="flex items-center gap-2">
                    <Sun className="w-4 h-4 text-[#E8C568]" />
                    <h2 className="text-sm font-black font-cairo">إشعار الشروق</h2>
                  </div>
                  <span className="text-[11px] font-bold text-[#F3E3B3] bg-[#0B3B32]/65 px-2.5 py-0.5 rounded-full border border-[#C5A059]/45">
                    «وسبح بحمد ربك قبل طلوع الشمس»
                  </span>
                </div>
                <div className="p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="text-xs sm:text-[13px] font-extrabold text-[#172A28] block">
                        تشغيل إشعار وقت الشروق
                      </span>
                      <span className="text-[10.5px] text-[#4B5B58]">
                        يعمل تلقائياً عند الشروق مع إمكانية الإيقاف والتشغيل في أي وقت
                      </span>
                    </div>
                    <TealToggle
                      checked={remDraft.sunriseAlert.enabled !== false}
                      ariaLabel="تشغيل إشعار الشروق"
                      onChange={() =>
                        setRemDraft((prev) => ({
                          ...prev,
                          sunriseAlert: {
                            ...prev.sunriseAlert,
                            enabled: !(prev.sunriseAlert.enabled !== false),
                          },
                        }))
                      }
                    />
                  </div>

                  {remDraft.sunriseAlert.enabled !== false && (
                    <div className="space-y-2.5 pt-2.5 border-t border-[#E5D7B6]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#374B47]">توقيت الإشعار نسبة للشروق</span>
                        <select
                          value={remDraft.sunriseAlert.offsetMinutes ?? 0}
                          onChange={(e) =>
                            setRemDraft((prev) => ({
                              ...prev,
                              sunriseAlert: {
                                ...prev.sunriseAlert,
                                offsetMinutes: Number(e.target.value) || 0,
                              },
                            }))
                          }
                          className="px-3 py-1.5 rounded-xl bg-[#FFFDF7] border border-[#C5A059]/80 text-xs font-extrabold text-[#104B40]"
                        >
                          <option value={-30}>قبل الشروق بـ 30 دقيقة</option>
                          <option value={-15}>قبل الشروق بـ 15 دقيقة</option>
                          <option value={-10}>قبل الشروق بـ 10 دقائق</option>
                          <option value={-5}>قبل الشروق بـ 5 دقائق</option>
                          <option value={0}>عند الشروق تماماً</option>
                          <option value={5}>بعد الشروق بـ 5 دقائق</option>
                          <option value={10}>بعد الشروق بـ 10 دقائق</option>
                          <option value={15}>بعد الشروق بـ 15 دقيقة</option>
                        </select>
                      </div>

                      <select
                        value={remDraft.sunriseAlert.audioFile || 'sunrise_sunset_tasbih'}
                        onChange={(e) => {
                          soundService.stopAudio();
                          setRemDraft((prev) => ({
                            ...prev,
                            sunriseAlert: {
                              ...prev.sunriseAlert,
                              audioFile: e.target.value,
                            },
                          }));
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-[#FFFDF7] border border-[#C5A059]/80 text-xs font-extrabold text-[#104B40]"
                      >
                        {SUNRISE_AUDIO_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.title}
                          </option>
                        ))}
                      </select>

                      {(() => {
                        const opt =
                          SUNRISE_AUDIO_OPTIONS.find(
                            (o) => o.id === remDraft.sunriseAlert.audioFile
                          ) || SUNRISE_AUDIO_OPTIONS[0];
                        return (
                          <AudioPreviewControls
                            trackId={opt.id}
                            trackLabel={opt.title}
                            filePath={opt.filePath || SUNRISE_SUNSET_AUDIO_PATH}
                            onPlay={() =>
                              soundService.playSunriseAlert(
                                opt.id,
                                undefined,
                                undefined,
                                remDraft.sunriseAlert.volumePercent ?? 85
                              )
                            }
                          />
                        );
                      })()}

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#374B47]">
                          مستوى الصوت: {remDraft.sunriseAlert.volumePercent ?? 85}%
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          disabled={Boolean(remDraft.sunriseAlert.notificationOnly)}
                          value={remDraft.sunriseAlert.volumePercent ?? 85}
                          onChange={(e) =>
                            setRemDraft((prev) => ({
                              ...prev,
                              sunriseAlert: {
                                ...prev.sunriseAlert,
                                volumePercent: Number(e.target.value),
                              },
                            }))
                          }
                          className="w-40 accent-[#1F7A6D] cursor-pointer disabled:opacity-45"
                        />
                      </div>

                      <label className="flex items-center justify-between gap-2 cursor-pointer">
                        <span className="text-xs font-bold text-[#172A28]">
                          إشعار صامت فقط (بدون صوت)
                        </span>
                        <input
                          type="checkbox"
                          checked={Boolean(remDraft.sunriseAlert.notificationOnly)}
                          onChange={(e) =>
                            setRemDraft((prev) => ({
                              ...prev,
                              sunriseAlert: {
                                ...prev.sunriseAlert,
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
              </section>

              {/* Sunset Tasbih Reminder Card */}
              <section className="moazen-widget rounded-2xl overflow-hidden border border-[#C5A059]/85 shadow-md">
                <div className="bg-gradient-to-l from-[#104B40] to-[#1A6356] px-4 py-2.5 flex items-center justify-between text-white border-b border-[#C5A059]/60">
                  <div className="flex items-center gap-2">
                    <Sun className="w-4 h-4 text-[#E8C568]" />
                    <h2 className="text-sm font-black font-cairo">تذكير تسبيح ما قبل الغروب</h2>
                  </div>
                </div>
                <div className="p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="text-xs sm:text-[13px] font-extrabold text-[#172A28] block">
                        تشغيل إشعار الغروب
                      </span>
                      <span className="text-[10.5px] text-[#4B5B58]">
                        «وسبح بحمد ربك قبل طلوع الشمس وقبل غروبها»
                      </span>
                    </div>
                    <TealToggle
                      checked={remDraft.sunsetAlert.enabled !== false}
                      ariaLabel="تشغيل إشعار الغروب"
                      onChange={() =>
                        setRemDraft((prev) => ({
                          ...prev,
                          sunsetAlert: {
                            ...prev.sunsetAlert,
                            enabled: !(prev.sunsetAlert.enabled !== false),
                          },
                        }))
                      }
                    />
                  </div>

                  {remDraft.sunsetAlert.enabled !== false && (
                    <div className="space-y-2.5 pt-2.5 border-t border-[#E5D7B6]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#374B47]">توقيت الإشعار نسبة للغروب</span>
                        <select
                          value={remDraft.sunsetAlert.offsetMinutes ?? 0}
                          onChange={(e) =>
                            setRemDraft((prev) => ({
                              ...prev,
                              sunsetAlert: {
                                ...prev.sunsetAlert,
                                offsetMinutes: Number(e.target.value) || 0,
                              },
                            }))
                          }
                          className="px-3 py-1.5 rounded-xl bg-[#FFFDF7] border border-[#C5A059]/80 text-xs font-extrabold text-[#104B40]"
                        >
                          <option value={-30}>قبل الغروب بـ 30 دقيقة</option>
                          <option value={-15}>قبل الغروب بـ 15 دقيقة</option>
                          <option value={-10}>قبل الغروب بـ 10 دقائق</option>
                          <option value={-5}>قبل الغروب بـ 5 دقائق</option>
                          <option value={0}>عند الغروب تماماً</option>
                          <option value={5}>بعد الغروب بـ 5 دقائق</option>
                        </select>
                      </div>

                      {(() => {
                        const opt =
                          SUNSET_AUDIO_OPTIONS.find(
                            (o) => o.id === remDraft.sunsetAlert.audioFile
                          ) || SUNSET_AUDIO_OPTIONS[0];
                        return (
                          <AudioPreviewControls
                            trackId={opt.id}
                            trackLabel={opt.title}
                            filePath={opt.filePath || SUNRISE_SUNSET_AUDIO_PATH}
                            onPlay={() =>
                              soundService.playSunsetAlert(
                                opt.id,
                                undefined,
                                undefined,
                                remDraft.sunsetAlert.volumePercent ?? 85
                              )
                            }
                          />
                        );
                      })()}

                      <label className="flex items-center justify-between gap-2 cursor-pointer">
                        <span className="text-xs font-bold text-[#172A28]">
                          إشعار صامت فقط عند الغروب (بدون صوت)
                        </span>
                        <input
                          type="checkbox"
                          checked={Boolean(remDraft.sunsetAlert.notificationOnly)}
                          onChange={(e) =>
                            setRemDraft((prev) => ({
                              ...prev,
                              sunsetAlert: {
                                ...prev.sunsetAlert,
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
              </section>
            </div>
          )}

          {/* EXTRA SECTION: صلاة الضحى (Fixed 10:00 AM Local Globally) */}
          {activeExtraSection === 'duha' && (
            <section className="moazen-widget rounded-2xl overflow-hidden border border-[#C5A059]/85 shadow-md">
              <div className="bg-gradient-to-l from-[#104B40] to-[#1A6356] px-4 py-2.5 flex items-center justify-between text-white border-b border-[#C5A059]/60">
                <div className="flex items-center gap-2">
                  <Sun className="w-4 h-4 text-[#E8C568]" />
                  <h2 className="text-sm font-black font-cairo">صلاة الضحى</h2>
                </div>
                <span className="text-[11px] font-bold text-[#F3E3B3] bg-[#0B3B32]/65 px-2.5 py-0.5 rounded-full border border-[#C5A059]/45">
                  يومياً {formatHHmm12Ar(remDraft.duhaAlert.fixedTime || '10:00')}
                </span>
              </div>
              <div className="p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="text-xs sm:text-[13px] font-extrabold text-[#172A28] block">
                      تفعيل إشعار صلاة الضحى اليومي
                    </span>
                    <span className="text-[10.5px] text-[#4B5B58]">
                      موعد ثابت الساعة 10:00 صباحاً بالتوقيت المحلي لموقع المستخدم في كل دول العالم
                    </span>
                  </div>
                  <TealToggle
                    checked={remDraft.duhaAlert.enabled !== false}
                    ariaLabel="تفعيل إشعار صلاة الضحى"
                    onChange={() =>
                      setRemDraft((prev) => ({
                        ...prev,
                        duhaAlert: {
                          ...prev.duhaAlert,
                          enabled: !(prev.duhaAlert.enabled !== false),
                        },
                      }))
                    }
                  />
                </div>

                <div className="rounded-xl bg-[#F2E6C7] border border-[#C5A059]/65 p-3 text-xs font-bold text-[#172A28] leading-relaxed">
                  يُرسل إشعار صلاة الضحى تلقائياً في تمام الساعة <strong>10:00 صباحاً</strong> حسب التوقيت المحلي لموقعك في جميع دول العالم، وهو <strong>مستقل تماماً</strong> عن وقت الضحى الفلكي الظاهر في ودجت مواقيت الصلاة.
                </div>

                {remDraft.duhaAlert.enabled !== false && (
                  <div className="space-y-2.5 pt-1 border-t border-[#E5D7B6]">
                    <select
                      value={remDraft.duhaAlert.audioFile || 'duha_surah'}
                      onChange={(e) => {
                        soundService.stopAudio();
                        setRemDraft((prev) => ({
                          ...prev,
                          duhaAlert: {
                            ...prev.duhaAlert,
                            audioFile: e.target.value,
                          },
                        }));
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-[#FFFDF7] border border-[#C5A059]/80 text-xs font-extrabold text-[#104B40]"
                    >
                      {DUHA_AUDIO_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.title}
                        </option>
                      ))}
                    </select>

                    {(() => {
                      const opt =
                        DUHA_AUDIO_OPTIONS.find((o) => o.id === remDraft.duhaAlert.audioFile) ||
                        DUHA_AUDIO_OPTIONS[0];
                      return (
                        <AudioPreviewControls
                          trackId={opt.id}
                          trackLabel={opt.title}
                          filePath={opt.filePath || DUHA_AUDIO_FILE}
                          onPlay={() =>
                            soundService.playDuha(
                              undefined,
                              undefined,
                              remDraft.duhaAlert.volumePercent ?? 90,
                              opt.id
                            )
                          }
                        />
                      );
                    })()}

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#374B47]">
                        مستوى الصوت: {remDraft.duhaAlert.volumePercent ?? 90}%
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        disabled={Boolean(remDraft.duhaAlert.notificationOnly)}
                        value={remDraft.duhaAlert.volumePercent ?? 90}
                        onChange={(e) =>
                          setRemDraft((prev) => ({
                            ...prev,
                            duhaAlert: {
                              ...prev.duhaAlert,
                              volumePercent: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-40 accent-[#1F7A6D] cursor-pointer disabled:opacity-45"
                      />
                    </div>

                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span className="text-xs font-bold text-[#172A28]">
                        إشعار صامت فقط لصلاة الضحى (بدون صوت)
                      </span>
                      <input
                        type="checkbox"
                        checked={Boolean(remDraft.duhaAlert.notificationOnly)}
                        onChange={(e) =>
                          setRemDraft((prev) => ({
                            ...prev,
                            duhaAlert: {
                              ...prev.duhaAlert,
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
            </section>
          )}

          {/* EXTRA SECTION: الجمعة (3 Independent Friday Controls) */}
          {activeExtraSection === 'friday' && (
            <div className="space-y-3.5">
              {/* 1. Grooming & Bathing */}
              <section className="moazen-widget rounded-2xl overflow-hidden border border-[#C5A059]/85 shadow-md">
                <div className="bg-gradient-to-l from-[#104B40] to-[#1A6356] px-4 py-2.5 flex items-center justify-between text-white border-b border-[#C5A059]/60">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#E8C568]" />
                    <h2 className="text-sm font-black font-cairo">التذكير بالتطيب والاستحمام يوم الجمعة</h2>
                  </div>
                </div>
                <div className="p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="text-xs sm:text-[13px] font-extrabold text-[#172A28] block">
                        تفعيل التذكير بالتطيب والاستحمام
                      </span>
                      <span className="text-[10.5px] text-[#4B5B58]">
                        مقطع صوتي للشيخ ياسر الدوسري لتذكير سنن الجمعة
                      </span>
                    </div>
                    <TealToggle
                      checked={remDraft.fridayGrooming.enabled !== false}
                      ariaLabel="تفعيل التذكير بالتطيب والاستحمام"
                      onChange={() =>
                        setRemDraft((prev) => ({
                          ...prev,
                          fridayGrooming: {
                            ...prev.fridayGrooming,
                            enabled: !(prev.fridayGrooming.enabled !== false),
                          },
                        }))
                      }
                    />
                  </div>

                  {remDraft.fridayGrooming.enabled !== false && (
                    <div className="space-y-2.5 pt-2.5 border-t border-[#E5D7B6]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#374B47]">موعد الإشعار كل جمعة</span>
                        <input
                          type="time"
                          dir="ltr"
                          value={remDraft.fridayGrooming.time || '10:30'}
                          onChange={(e) =>
                            setRemDraft((prev) => ({
                              ...prev,
                              fridayGrooming: {
                                ...prev.fridayGrooming,
                                time: e.target.value || '10:30',
                              },
                            }))
                          }
                          className="px-3 py-1.5 rounded-xl bg-[#FFFDF7] border border-[#C5A059]/80 text-xs font-black text-[#104B40]"
                        />
                      </div>

                      {(() => {
                        const opt =
                          FRIDAY_GROOMING_AUDIO_OPTIONS.find(
                            (o) => o.id === remDraft.fridayGrooming.audioFile
                          ) || FRIDAY_GROOMING_AUDIO_OPTIONS[0];
                        return (
                          <AudioPreviewControls
                            trackId={opt.id}
                            trackLabel={opt.title}
                            filePath={opt.filePath || FRIDAY_DOSARI_AUDIO_PATH}
                            onPlay={() =>
                              soundService.playFridayGrooming(
                                opt.id,
                                undefined,
                                undefined,
                                remDraft.fridayGrooming.volumePercent ?? 90
                              )
                            }
                          />
                        );
                      })()}

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#374B47]">
                          مستوى الصوت: {remDraft.fridayGrooming.volumePercent ?? 90}%
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          disabled={Boolean(remDraft.fridayGrooming.notificationOnly)}
                          value={remDraft.fridayGrooming.volumePercent ?? 90}
                          onChange={(e) =>
                            setRemDraft((prev) => ({
                              ...prev,
                              fridayGrooming: {
                                ...prev.fridayGrooming,
                                volumePercent: Number(e.target.value),
                              },
                            }))
                          }
                          className="w-40 accent-[#1F7A6D] cursor-pointer disabled:opacity-45"
                        />
                      </div>

                      <label className="flex items-center justify-between gap-2 cursor-pointer">
                        <span className="text-xs font-bold text-[#172A28]">
                          إشعار صامت فقط (بدون صوت)
                        </span>
                        <input
                          type="checkbox"
                          checked={Boolean(remDraft.fridayGrooming.notificationOnly)}
                          onChange={(e) =>
                            setRemDraft((prev) => ({
                              ...prev,
                              fridayGrooming: {
                                ...prev.fridayGrooming,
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
              </section>

              {/* 2. Reading Surah Al-Kahf Notification */}
              <section className="moazen-widget rounded-2xl overflow-hidden border border-[#C5A059]/85 shadow-md">
                <div className="bg-gradient-to-l from-[#104B40] to-[#1A6356] px-4 py-2.5 flex items-center justify-between text-white border-b border-[#C5A059]/60">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[#E8C568]" />
                    <h2 className="text-sm font-black font-cairo">التذكير بقراءة سورة الكهف يوم الجمعة</h2>
                  </div>
                </div>
                <div className="p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="text-xs sm:text-[13px] font-extrabold text-[#172A28] block">
                        تفعيل تذكير قراءة سورة الكهف
                      </span>
                      <span className="text-[10.5px] text-[#4B5B58]">
                        تنبيه مستقل للتذكير بفضل قراءة سورة الكهف يوم الجمعة
                      </span>
                    </div>
                    <TealToggle
                      checked={remDraft.fridayKahfRead.enabled !== false}
                      ariaLabel="تفعيل تذكير قراءة سورة الكهف"
                      onChange={() =>
                        setRemDraft((prev) => ({
                          ...prev,
                          fridayKahfRead: {
                            ...prev.fridayKahfRead,
                            enabled: !(prev.fridayKahfRead.enabled !== false),
                          },
                        }))
                      }
                    />
                  </div>
                  {remDraft.fridayKahfRead.enabled !== false && (
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5D7B6]">
                      <span className="text-xs font-bold text-[#374B47]">ساعة الإشعار كل جمعة</span>
                      <input
                        type="time"
                        dir="ltr"
                        value={remDraft.fridayKahfRead.time || '11:00'}
                        onChange={(e) =>
                          setRemDraft((prev) => ({
                            ...prev,
                            fridayKahfRead: {
                              ...prev.fridayKahfRead,
                              time: e.target.value || '11:00',
                            },
                          }))
                        }
                        className="px-3 py-1.5 rounded-xl bg-[#FFFDF7] border border-[#C5A059]/80 text-xs font-black text-[#104B40]"
                      />
                    </div>
                  )}
                </div>
              </section>

              {/* 3. Kahf 1-3 Audio Notification */}
              <section className="moazen-widget rounded-2xl overflow-hidden border border-[#C5A059]/85 shadow-md">
                <div className="bg-gradient-to-l from-[#104B40] to-[#1A6356] px-4 py-2.5 flex items-center justify-between text-white border-b border-[#C5A059]/60">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#E8C568]" />
                    <h2 className="text-sm font-black font-cairo">إشعار صوتي بأول ٣ آيات من سورة الكهف</h2>
                  </div>
                </div>
                <div className="p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="text-xs sm:text-[13px] font-extrabold text-[#172A28] block">
                        تفعيل الإشعار الصوتي لسورة الكهف (١–٣)
                      </span>
                      <span className="text-[10.5px] text-[#4B5B58]">
                        تحكم مستقل بالكامل عن تذكير القراءة والتطيب
                      </span>
                    </div>
                    <TealToggle
                      checked={remDraft.fridayKahf.enabled !== false}
                      ariaLabel="تفعيل الإشعار الصوتي لأول 3 آيات من سورة الكهف"
                      onChange={() =>
                        setRemDraft((prev) => ({
                          ...prev,
                          fridayKahf: {
                            ...prev.fridayKahf,
                            enabled: !(prev.fridayKahf.enabled !== false),
                          },
                        }))
                      }
                    />
                  </div>

                  {remDraft.fridayKahf.enabled !== false && (
                    <div className="space-y-2.5 pt-2.5 border-t border-[#E5D7B6]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#374B47]">ساعة الإشعار الصوتي</span>
                        <input
                          type="time"
                          dir="ltr"
                          value={remDraft.fridayKahf.time || '10:00'}
                          onChange={(e) =>
                            setRemDraft((prev) => ({
                              ...prev,
                              fridayKahf: {
                                ...prev.fridayKahf,
                                time: e.target.value || '10:00',
                              },
                            }))
                          }
                          className="px-3 py-1.5 rounded-xl bg-[#FFFDF7] border border-[#C5A059]/80 text-xs font-black text-[#104B40]"
                        />
                      </div>

                      <select
                        value={remDraft.fridayKahf.audioFile || 'kahf_1_3_friday'}
                        onChange={(e) => {
                          soundService.stopAudio();
                          setRemDraft((prev) => ({
                            ...prev,
                            fridayKahf: {
                              ...prev.fridayKahf,
                              audioFile: e.target.value,
                            },
                          }));
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-[#FFFDF7] border border-[#C5A059]/80 text-xs font-extrabold text-[#104B40]"
                      >
                        {FRIDAY_KAHF_AUDIO_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.title}
                          </option>
                        ))}
                      </select>

                      {(() => {
                        const opt =
                          FRIDAY_KAHF_AUDIO_OPTIONS.find(
                            (o) => o.id === remDraft.fridayKahf.audioFile
                          ) || FRIDAY_KAHF_AUDIO_OPTIONS[0];
                        return (
                          <AudioPreviewControls
                            trackId={opt.id}
                            trackLabel={opt.title}
                            filePath={opt.filePath || KAHF_FRIDAY_AUDIO_PATH}
                            onPlay={() =>
                              soundService.playFridayKahf(
                                opt.id,
                                undefined,
                                undefined,
                                remDraft.fridayKahf.volumePercent ?? 90
                              )
                            }
                          />
                        );
                      })()}

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#374B47]">
                          مستوى الصوت: {remDraft.fridayKahf.volumePercent ?? 90}%
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          disabled={Boolean(remDraft.fridayKahf.notificationOnly)}
                          value={remDraft.fridayKahf.volumePercent ?? 90}
                          onChange={(e) =>
                            setRemDraft((prev) => ({
                              ...prev,
                              fridayKahf: {
                                ...prev.fridayKahf,
                                volumePercent: Number(e.target.value),
                              },
                            }))
                          }
                          className="w-40 accent-[#1F7A6D] cursor-pointer disabled:opacity-45"
                        />
                      </div>

                      <label className="flex items-center justify-between gap-2 cursor-pointer">
                        <span className="text-xs font-bold text-[#172A28]">
                          إشعار صامت فقط (بدون صوت)
                        </span>
                        <input
                          type="checkbox"
                          checked={Boolean(remDraft.fridayKahf.notificationOnly)}
                          onChange={(e) =>
                            setRemDraft((prev) => ({
                              ...prev,
                              fridayKahf: {
                                ...prev.fridayKahf,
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
              </section>
            </div>
          )}

          {/* EXTRA SECTION: سورة الملك (9:00 PM Daily) */}
          {activeExtraSection === 'surah_mulk' && (
            <section className="moazen-widget rounded-2xl overflow-hidden border border-[#C5A059]/85 shadow-md">
              <div className="bg-gradient-to-l from-[#104B40] to-[#1A6356] px-4 py-2.5 flex items-center justify-between text-white border-b border-[#C5A059]/60">
                <div className="flex items-center gap-2">
                  <Moon className="w-4 h-4 text-[#E8C568]" />
                  <h2 className="text-sm font-black font-cairo">تذكير قراءة سورة الملك يومياً</h2>
                </div>
                <span className="text-[11px] font-bold text-[#F3E3B3] bg-[#0B3B32]/65 px-2.5 py-0.5 rounded-full border border-[#C5A059]/45">
                  يومياً {formatHHmm12Ar(remDraft.surahMulk.time || '21:00')}
                </span>
              </div>
              <div className="p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="text-xs sm:text-[13px] font-extrabold text-[#172A28] block">
                      تفعيل إشعار سورة الملك (الساعة 9:00 مساءً)
                    </span>
                    <span className="text-[10.5px] text-[#4B5B58]">
                      تذكير يومي بقراءة سورة الملك قبل النوم مع الملف الصوتي المدمج
                    </span>
                  </div>
                  <TealToggle
                    checked={remDraft.surahMulk.enabled !== false}
                    ariaLabel="تفعيل إشعار سورة الملك"
                    onChange={() =>
                      setRemDraft((prev) => ({
                        ...prev,
                        surahMulk: {
                          ...prev.surahMulk,
                          enabled: !(prev.surahMulk.enabled !== false),
                        },
                      }))
                    }
                  />
                </div>

                {remDraft.surahMulk.enabled !== false && (
                  <div className="space-y-2.5 pt-2.5 border-t border-[#E5D7B6]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#374B47]">موعد التذكير اليومي</span>
                      <input
                        type="time"
                        dir="ltr"
                        value={remDraft.surahMulk.time || '21:00'}
                        onChange={(e) =>
                          setRemDraft((prev) => ({
                            ...prev,
                            surahMulk: {
                              ...prev.surahMulk,
                              time: e.target.value || '21:00',
                            },
                          }))
                        }
                        className="px-3 py-1.5 rounded-xl bg-[#FFFDF7] border border-[#C5A059]/80 text-xs font-black text-[#104B40]"
                      />
                    </div>

                    {(() => {
                      const opt =
                        SURAH_MULK_AUDIO_OPTIONS.find(
                          (o) => o.id === remDraft.surahMulk.audioFile
                        ) || SURAH_MULK_AUDIO_OPTIONS[0];
                      return (
                        <AudioPreviewControls
                          trackId={opt.id}
                          trackLabel={opt.title}
                          filePath={opt.filePath || SURAH_MULK_AUDIO_PATH}
                          onPlay={() =>
                            soundService.playSurahMulk(
                              opt.id,
                              undefined,
                              undefined,
                              remDraft.surahMulk.volumePercent ?? 90
                            )
                          }
                        />
                      );
                    })()}

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#374B47]">
                        مستوى الصوت: {remDraft.surahMulk.volumePercent ?? 90}%
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        disabled={Boolean(remDraft.surahMulk.notificationOnly)}
                        value={remDraft.surahMulk.volumePercent ?? 90}
                        onChange={(e) =>
                          setRemDraft((prev) => ({
                            ...prev,
                            surahMulk: {
                              ...prev.surahMulk,
                              volumePercent: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-40 accent-[#1F7A6D] cursor-pointer disabled:opacity-45"
                      />
                    </div>

                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span className="text-xs font-bold text-[#172A28]">
                        إشعار صامت فقط (بدون صوت)
                      </span>
                      <input
                        type="checkbox"
                        checked={Boolean(remDraft.surahMulk.notificationOnly)}
                        onChange={(e) =>
                          setRemDraft((prev) => ({
                            ...prev,
                            surahMulk: {
                              ...prev.surahMulk,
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
            </section>
          )}

          {/* Unified Single Save Button at bottom of scrollable view */}
          <div className="pt-1 pb-2">
            <button
              type="button"
              onClick={() => {
                soundService.stopAudio();
                setPreviewKey(null);
                if (activeExtraSection !== null && !hasPrayerChanges) {
                  void handleCommit('current_only');
                } else {
                  setShowSaveConfirm(true);
                }
              }}
              className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-l from-[#104B40] via-[#155D4F] to-[#1F7A6D] hover:from-[#0C3C33] hover:to-[#176156] text-white font-black text-sm sm:text-base font-cairo border-2 border-[#C5A059] shadow-[0_8px_20px_rgba(16,75,64,0.28)] flex items-center justify-center gap-2 transition-transform active:scale-[0.99] cursor-pointer"
            >
              <Save className="w-4 h-4 text-[#F3D88B]" />
              <span>حفظ التغييرات</span>
            </button>
          </div>
        </div>

        {/* Save Generalization Confirmation Dialog */}
        {showSaveConfirm && (
          <div className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
            <div className="moazen-widget rounded-3xl max-w-sm w-full p-5 shadow-2xl border-2 border-[#C5A059] space-y-4 text-right">
              <div className="space-y-1.5">
                <h3 className="text-base font-black font-cairo text-[#104B40]">
                  تأكيد حفظ التغييرات
                </h3>
                <p className="text-xs sm:text-[13px] font-bold text-[#172A28] leading-relaxed">
                  هل تريد تطبيق الإعدادات المعدلة على جميع مواقيت الصلاة؟
                </p>
                <p className="text-[11px] text-[#4B5B58] leading-relaxed">
                  عند اختيار «نعم»، يتم تعميم الإعدادات التي قمت بتعديلها فقط على الصلوات الخمس مع الحفاظ على باقي إعدادات كل صلاة دون تغيير.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleCommit('all_modified_only')}
                  className="bg-[#104B40] hover:bg-[#0B3D35] disabled:opacity-50 text-white font-black text-xs py-2.5 rounded-xl border border-[#C5A059]/70 transition-colors cursor-pointer"
                >
                  نعم
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleCommit('current_only')}
                  className="bg-[#F2E6C7] hover:bg-[#E8D5A8] disabled:opacity-50 text-[#104B40] font-black text-xs py-2.5 rounded-xl border border-[#C5A059] transition-colors cursor-pointer"
                >
                  لا
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setShowSaveConfirm(false)}
                  className="bg-[#FFFDF7] hover:bg-[#F5EFE0] disabled:opacity-50 text-[#4B5B58] font-bold text-xs py-2.5 rounded-xl border border-gray-300 transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Unsaved Changes Confirmation Dialog on Leaving / Hardware Back */}
        {showDiscardConfirm && (
          <div
            className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
            onClick={() => {
              if (!isSaving) setShowDiscardConfirm(false);
            }}
          >
            <div
              className="moazen-widget rounded-3xl max-w-sm w-full p-5 shadow-2xl border-2 border-[#C5A059] space-y-4 text-right"
              dir="auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-[#9A7732] shrink-0 mt-0.5" />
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
                  disabled={isSaving}
                  onClick={() => void handleCommit('current_only', { closeAfterSuccess: true })}
                  className="flex-1 bg-[#104B40] hover:bg-[#0B3D35] disabled:opacity-50 text-white font-black text-xs py-2.5 rounded-xl transition-colors cursor-pointer"
                >
                  {isSaving ? 'Saving...' : 'Save'}
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => {
                    setDrafts(baselines);
                    setSaveErrorMsg(null);
                    setShowDiscardConfirm(false);
                    onClose();
                  }}
                  className="flex-1 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-black text-xs py-2.5 rounded-xl transition-colors cursor-pointer"
                >
                  Discard
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setShowDiscardConfirm(false)}
                  className="px-3 bg-[#FFFDF7] hover:bg-[#F5EFE0] disabled:opacity-50 text-[#4B5B58] font-bold text-xs py-2.5 rounded-xl border border-gray-300 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
