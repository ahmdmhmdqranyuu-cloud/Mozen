import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ArrowRight,
  Clock,
  Volume2,
  Square,
  Play,
  RotateCcw,
  Save,
  Minus,
  Plus,
  Check,
  AlertCircle,
} from 'lucide-react';
import {
  PrayerAlertMode,
  PrayerConfig,
  PrayerKey,
  UserProfile,
} from '../../types';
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
  IQAMA_VOICES,
  getCombinedAzanVoices,
  soundService,
} from '../../utils/audioPlayer';
import { dedupeAudioOptionsById, normalizeAzanVoiceId } from '../../utils/audioRegistry';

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
  const [baselines, setBaselines] = useState<Record<PrayerKey, PrayerConfig>>(() =>
    buildPrayerConfigDraftsMap(user, OBLIGATORY_PRAYER_KEYS)
  );
  const [drafts, setDrafts] = useState<Record<PrayerKey, PrayerConfig>>(() =>
    buildPrayerConfigDraftsMap(user, OBLIGATORY_PRAYER_KEYS)
  );
  const [previewKey, setPreviewKey] = useState<string | null>(null);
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
      setSelectedPrayer(targetKey);
      setBaselines(freshMap);
      setDrafts(freshMap);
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

  const hasUnsavedChanges = useMemo(
    () => hasAnyPrayerDraftChanges(baselines, drafts, OBLIGATORY_PRAYER_KEYS),
    [baselines, drafts]
  );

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
    setSelectedPrayer(key);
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

  const handlePreviewToggle = (
    key: string,
    type: 'azan' | 'pre' | 'dua_after' | 'iqama',
    voiceId: string
  ) => {
    if (previewKey === key) {
      soundService.stopAudio();
      setPreviewKey(null);
      return;
    }
    setPreviewKey(key);
    const onDone = () => setPreviewKey(null);
    const volume = activeConfig.volumePercent ?? 100;

    if (type === 'azan') {
      const maxDuration = activeConfig.alertMode === 'short_tone' ? 12000 : undefined;
      soundService.playAzan(
        voiceId,
        selectedPrayer === 'fajr',
        onDone,
        onDone,
        volume,
        maxDuration
      );
    } else if (type === 'pre') {
      soundService.playPrePrayerAlert(onDone, onDone, voiceId, volume);
    } else if (type === 'dua_after') {
      soundService.playDuaAfterAzan(onDone, onDone, volume, voiceId);
    } else {
      soundService.playIqama(voiceId || 'iqama_1', onDone, onDone, volume);
    }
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
      await Promise.resolve(onCommitDrafts(baselines, drafts, mode, selectedPrayer));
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
        showToast('✓ تم حفظ التغييرات وتطبيق الإعدادات المعدلة على الصلوات الخمس');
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
        showToast(`✓ تم حفظ التغييرات لصلاة ${PRAYER_ARABIC_NAMES[selectedPrayer]} بنجاح`);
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
          <div className="relative z-10 px-3 pb-2.5">
            <div className="grid grid-cols-5 gap-1.5">
              {OBLIGATORY_PRAYER_KEYS.map((key) => {
                const isActive = key === selectedPrayer;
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

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#374B47]">
                      اختيار صوت التنبيه
                    </span>
                    <div className="flex items-center gap-2">
                      <select
                        disabled={!activeConfig.preAlertEnabled}
                        value={activeConfig.preAlertVoice || 'azan_alert'}
                        onChange={(e) =>
                          updateActiveDraft((prev) => ({
                            ...prev,
                            preAlertVoice: e.target.value,
                          }))
                        }
                        className="max-w-[175px] px-3 py-1.5 rounded-xl bg-[#FFFDF7] border border-[#C5A059]/80 text-xs font-extrabold text-[#104B40] focus:outline-none focus:border-[#104B40] cursor-pointer"
                      >
                        {PRE_ALERT_VOICE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          handlePreviewToggle(
                            'pre_preview',
                            'pre',
                            activeConfig.preAlertVoice || 'azan_alert'
                          )
                        }
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors shadow-xs cursor-pointer shrink-0 ${
                          previewKey === 'pre_preview'
                            ? 'bg-rose-600 text-white'
                            : 'bg-[#104B40] hover:bg-[#0B3D35] text-white'
                        }`}
                        aria-label="تجربة صوت التنبيه قبل الصلاة"
                        title="تجربة الصوت"
                      >
                        {previewKey === 'pre_preview' ? (
                          <Square className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current mr-[-1px]" />
                        )}
                      </button>
                    </div>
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
                      <div className="flex items-center gap-2">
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
                          className="flex-1 px-3 py-2 rounded-xl bg-[#FFFDF7] border border-[#C5A059]/80 text-xs font-extrabold text-[#104B40] focus:outline-none focus:border-[#104B40] cursor-pointer"
                        >
                          {optionsList.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            handlePreviewToggle('azan_preview', 'azan', resolvedValue)
                          }
                          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors shadow-xs cursor-pointer shrink-0 ${
                            previewKey === 'azan_preview'
                              ? 'bg-rose-600 text-white'
                              : 'bg-[#104B40] hover:bg-[#0B3D35] text-white'
                          }`}
                          aria-label="تجربة صوت الأذان الأساسي"
                          title="تجربة الصوت"
                        >
                          {previewKey === 'azan_preview' ? (
                            <Square className="w-3.5 h-3.5 fill-current" />
                          ) : (
                            <Play className="w-3.5 h-3.5 fill-current mr-[-1px]" />
                          )}
                        </button>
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
                className={`py-3 flex items-center justify-between gap-2 transition-opacity ${
                  activeConfig.duaAfterPrayerEnabled ? 'opacity-100' : 'opacity-50'
                }`}
              >
                <span className="text-xs font-bold text-[#374B47]">
                  اختيار صوت الدعاء
                </span>
                <div className="flex items-center gap-2">
                  <select
                    disabled={!activeConfig.duaAfterPrayerEnabled}
                    value={activeConfig.duaAfterVoice || 'dua_after_azan'}
                    onChange={(e) =>
                      updateActiveDraft((prev) => ({
                        ...prev,
                        duaAfterVoice: e.target.value,
                      }))
                    }
                    className="max-w-[175px] px-3 py-1.5 rounded-xl bg-[#FFFDF7] border border-[#C5A059]/80 text-xs font-extrabold text-[#104B40] focus:outline-none focus:border-[#104B40] cursor-pointer"
                  >
                    {DUA_AFTER_AZAN_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      handlePreviewToggle(
                        'dua_after_preview',
                        'dua_after',
                        activeConfig.duaAfterVoice || 'dua_after_azan'
                      )
                    }
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors shadow-xs cursor-pointer shrink-0 ${
                      previewKey === 'dua_after_preview'
                        ? 'bg-rose-600 text-white'
                        : 'bg-[#104B40] hover:bg-[#0B3D35] text-white'
                    }`}
                    aria-label="تجربة صوت الدعاء بعد الأذان"
                    title="تجربة الصوت"
                  >
                    {previewKey === 'dua_after_preview' ? (
                      <Square className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current mr-[-1px]" />
                    )}
                  </button>
                </div>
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

                <div className="py-3 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#374B47]">
                    اختيار صوت الإقامة
                  </span>
                  <div className="flex items-center gap-2">
                    <select
                      disabled={activeConfig.iqamaEnabled === false}
                      value={
                        activeConfig.iqamaVoice && activeConfig.iqamaVoice !== 'none'
                          ? activeConfig.iqamaVoice
                          : 'iqama_auto_default'
                      }
                      onChange={(e) =>
                        updateActiveDraft((prev) => ({
                          ...prev,
                          iqamaVoice: e.target.value,
                        }))
                      }
                      className="max-w-[175px] px-3 py-1.5 rounded-xl bg-[#FFFDF7] border border-[#C5A059]/80 text-xs font-extrabold text-[#104B40] focus:outline-none focus:border-[#104B40] cursor-pointer"
                    >
                      {IQAMA_VOICES.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        handlePreviewToggle(
                          'iqama_preview',
                          'iqama',
                          activeConfig.iqamaVoice && activeConfig.iqamaVoice !== 'none'
                            ? activeConfig.iqamaVoice
                            : 'iqama_auto_default'
                        )
                      }
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors shadow-xs cursor-pointer shrink-0 ${
                        previewKey === 'iqama_preview'
                          ? 'bg-rose-600 text-white'
                          : 'bg-[#104B40] hover:bg-[#0B3D35] text-white'
                      }`}
                      aria-label="تجربة صوت الإقامة"
                      title="تجربة الصوت"
                    >
                      {previewKey === 'iqama_preview' ? (
                        <Square className="w-3.5 h-3.5 fill-current" />
                      ) : (
                        <Play className="w-3.5 h-3.5 fill-current mr-[-1px]" />
                      )}
                    </button>
                  </div>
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

          {/* Unified Single Save Button at bottom of scrollable view */}
          <div className="pt-1 pb-2">
            <button
              type="button"
              onClick={() => {
                soundService.stopAudio();
                setPreviewKey(null);
                setShowSaveConfirm(true);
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
