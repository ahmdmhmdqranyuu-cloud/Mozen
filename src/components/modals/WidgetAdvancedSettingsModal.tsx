import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Clock,
  Play,
  RotateCcw,
  Save,
  Square,
  Sun,
  Calendar,
  Volume2,
  AlertCircle,
  Check,
} from 'lucide-react';
import { UserProfile } from '../../types';
import {
  DEFAULT_REMINDERS_SETTINGS,
  DuhaAlertSettings,
  FridayKahfSettings,
  SunriseAlertSettings,
} from '../../types/reminders';
import { calculatePrayerTimes } from '../../utils/prayerTimes';
import {
  DUHA_AUDIO_OPTIONS,
  FRIDAY_KAHF_AUDIO_OPTIONS,
  SUNRISE_AUDIO_OPTIONS,
  soundService,
} from '../../utils/audioPlayer';
import { reminderScheduler } from '../../utils/reminderScheduler';

export type StandaloneWidgetKey = 'sunrise' | 'duha' | 'friday';

interface WidgetAdvancedSettingsModalProps {
  isOpen: boolean;
  widgetKey: StandaloneWidgetKey;
  user: UserProfile;
  onClose: () => void;
  onSaved?: (widgetKey: StandaloneWidgetKey) => void;
}

type WidgetDraft = SunriseAlertSettings | DuhaAlertSettings | FridayKahfSettings;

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

function formatHHmmToArabic12(hhmm: string): string {
  const [hRaw, mRaw] = (hhmm || '10:00').split(':').map(Number);
  const h24 = Number.isFinite(hRaw) ? hRaw : 10;
  const m = Number.isFinite(mRaw) ? mRaw : 0;
  const suffix = h24 < 12 ? 'ص' : 'م';
  const h12 = h24 % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

function loadFreshWidgetState(widgetKey: StandaloneWidgetKey): WidgetDraft {
  const settings = reminderScheduler.getSettings();
  if (widgetKey === 'sunrise') {
    const def = DEFAULT_REMINDERS_SETTINGS.sunriseAlert!;
    const cur = settings.sunriseAlert;
    return {
      enabled: cur?.enabled ?? def.enabled,
      audioFile: cur?.audioFile || def.audioFile,
      volumePercent: cur?.volumePercent ?? def.volumePercent,
      notificationOnly: Boolean(cur?.notificationOnly),
      offsetMinutes: cur?.offsetMinutes ?? def.offsetMinutes ?? 0,
    };
  }
  if (widgetKey === 'duha') {
    const def = DEFAULT_REMINDERS_SETTINGS.duhaAlert!;
    const cur = settings.duhaAlert;
    return {
      enabled: cur?.enabled ?? def.enabled,
      minutesAfterSunrise: cur?.minutesAfterSunrise ?? def.minutesAfterSunrise,
      audioFile: cur?.audioFile || def.audioFile,
      volumePercent: cur?.volumePercent ?? def.volumePercent,
      notificationOnly: Boolean(cur?.notificationOnly),
    };
  }
  const def = DEFAULT_REMINDERS_SETTINGS.fridayKahf!;
  const cur = settings.fridayKahf;
  return {
    enabled: cur?.enabled ?? def.enabled,
    time: cur?.time || def.time,
    audioFile: cur?.audioFile || def.audioFile,
    volumePercent: cur?.volumePercent ?? def.volumePercent,
    notificationOnly: Boolean(cur?.notificationOnly),
  };
}

function getDefaultWidgetState(widgetKey: StandaloneWidgetKey): WidgetDraft {
  if (widgetKey === 'sunrise') {
    return { ...DEFAULT_REMINDERS_SETTINGS.sunriseAlert! };
  }
  if (widgetKey === 'duha') {
    return { ...DEFAULT_REMINDERS_SETTINGS.duhaAlert! };
  }
  return { ...DEFAULT_REMINDERS_SETTINGS.fridayKahf! };
}

const SUNRISE_OFFSET_OPTIONS = [-30, -20, -15, -10, -5, 0, 5, 10, 15, 20, 30];
const DUHA_DELAY_OPTIONS = [15, 20, 30, 45, 60, 90];
const FRIDAY_TIME_PRESETS = ['08:30', '09:30', '10:00', '11:00'];

const WIDGET_META: Record<
  StandaloneWidgetKey,
  { title: string; subtitle: string; soundTitle: string }
> = {
  sunrise: {
    title: 'إعدادات تنبيه الشروق',
    subtitle: 'ضبط موعد وصوت تذكير وقت شروق الشمس بشكل مستقل',
    soundTitle: 'صوت تنبيه الشروق (وسبّح بحمد ربك قبل طلوع الشمس)',
  },
  duha: {
    title: 'إعدادات صلاة الضحى',
    subtitle: 'حساب تلقائي بعد الشروق مع تحكم مستقل بالصوت والتوقيت',
    soundTitle: 'صوت تنبيه صلاة الضحى المباركة',
  },
  friday: {
    title: 'إعدادات ورد الجمعة – سورة الكهف',
    subtitle: 'تذكير أسبوعي مخصص ليوم الجمعة لقراءة سورة الكهف (١–٣)',
    soundTitle: 'تلاوة تنبيه سورة الكهف يوم الجمعة',
  },
};

export const WidgetAdvancedSettingsModal: React.FC<WidgetAdvancedSettingsModalProps> = ({
  isOpen,
  widgetKey,
  user,
  onClose,
  onSaved,
}) => {
  const [baseline, setBaseline] = useState<WidgetDraft>(() => loadFreshWidgetState(widgetKey));
  const [draft, setDraft] = useState<WidgetDraft>(() => loadFreshWidgetState(widgetKey));
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const wasOpenKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const openSignature = isOpen ? widgetKey : null;
    if (isOpen && wasOpenKeyRef.current !== openSignature) {
      wasOpenKeyRef.current = openSignature;
      const fresh = loadFreshWidgetState(widgetKey);
      setBaseline(fresh);
      setDraft(fresh);
      setShowDiscardConfirm(false);
      setToastMsg(null);
    } else if (!isOpen) {
      wasOpenKeyRef.current = null;
      soundService.stopAudio();
      setIsPreviewPlaying(false);
    }
    return () => {
      soundService.stopAudio();
      setIsPreviewPlaying(false);
    };
  }, [isOpen, widgetKey]);

  const hasUnsavedChanges = useMemo(
    () => JSON.stringify(baseline) !== JSON.stringify(draft),
    [baseline, draft]
  );

  const handleAttemptClose = useCallback(() => {
    soundService.stopAudio();
    setIsPreviewPlaying(false);
    if (hasUnsavedChanges) {
      setShowDiscardConfirm(true);
      return;
    }
    onClose();
  }, [hasUnsavedChanges, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const onBack = (e: Event) => {
      if (showDiscardConfirm) {
        e.preventDefault();
        setShowDiscardConfirm(false);
      } else if (hasUnsavedChanges) {
        e.preventDefault();
        setShowDiscardConfirm(true);
      }
    };
    window.addEventListener('moazenBackRequested', onBack);
    return () => window.removeEventListener('moazenBackRequested', onBack);
  }, [isOpen, showDiscardConfirm, hasUnsavedChanges]);

  const { primaryTimeStr, effectiveTimeStr, helperTimeNote } = useMemo(() => {
    const now = new Date();
    const times = calculatePrayerTimes(
      user.city,
      now,
      user.calculationMethod,
      user.asrJuristicMethod || 'standard',
      user.manualPrayerAdjustments || {},
      user.dstMode,
      user.highLatitudeRule || 'angle_based'
    );
    const sunriseItem = times.find((p) => p.key === 'sunrise');
    const sunriseDate = sunriseItem?.timestamp;

    if (widgetKey === 'sunrise') {
      const sDraft = draft as SunriseAlertSettings;
      const offsetMins = Math.max(-30, Math.min(30, sDraft.offsetMinutes ?? 0));
      const effectiveDate = sunriseDate
        ? new Date(sunriseDate.getTime() + offsetMins * 60000)
        : undefined;
      return {
        primaryTimeStr: formatArabicTime12(sunriseDate, sunriseItem?.time),
        effectiveTimeStr: formatArabicTime12(effectiveDate, sunriseItem?.time),
        helperTimeNote:
          offsetMins === 0
            ? 'عند حلول وقت الشروق تماماً'
            : offsetMins < 0
            ? `قبل الشروق بـ ${Math.abs(offsetMins)} دقيقة`
            : `بعد الشروق بـ ${offsetMins} دقيقة`,
      };
    }

    if (widgetKey === 'duha') {
      const dDraft = draft as DuhaAlertSettings;
      const delayMins = Math.max(10, Math.min(180, dDraft.minutesAfterSunrise ?? 20));
      const effectiveDate = sunriseDate
        ? new Date(sunriseDate.getTime() + delayMins * 60000)
        : undefined;
      return {
        primaryTimeStr: formatArabicTime12(sunriseDate, sunriseItem?.time),
        effectiveTimeStr: formatArabicTime12(effectiveDate),
        helperTimeNote: `بعد الشروق بـ ${delayMins} دقيقة تلقائياً`,
      };
    }

    const fDraft = draft as FridayKahfSettings;
    const isFridayToday = now.getDay() === 5;
    return {
      primaryTimeStr: isFridayToday ? 'اليوم الجمعة' : 'كل يوم جمعة',
      effectiveTimeStr: formatHHmmToArabic12(fDraft.time || '10:00'),
      helperTimeNote: 'يتكرر أسبوعياً كل يوم جمعة تلقائياً',
    };
  }, [user, widgetKey, draft]);

  const audioOptions = useMemo(() => {
    if (widgetKey === 'sunrise') return SUNRISE_AUDIO_OPTIONS;
    if (widgetKey === 'duha') return DUHA_AUDIO_OPTIONS;
    return FRIDAY_KAHF_AUDIO_OPTIONS;
  }, [widgetKey]);

  const handleTogglePreview = useCallback(() => {
    if (isPreviewPlaying) {
      soundService.stopAudio();
      setIsPreviewPlaying(false);
      return;
    }
    const vol = Math.max(0, Math.min(100, draft.volumePercent ?? 90));
    const done = () => setIsPreviewPlaying(false);
    setIsPreviewPlaying(true);
    let started = false;
    if (widgetKey === 'sunrise') {
      started = soundService.playSunriseAlert(draft.audioFile, done, done, vol);
    } else if (widgetKey === 'duha') {
      started = soundService.playDuha(done, done, vol, draft.audioFile);
    } else {
      started = soundService.playFridayKahf(draft.audioFile, done, done, vol);
    }
    if (!started) {
      setIsPreviewPlaying(false);
    }
  }, [isPreviewPlaying, draft.volumePercent, draft.audioFile, widgetKey]);

  const handleSave = useCallback(
    (closeAfter = false) => {
      soundService.stopAudio();
      setIsPreviewPlaying(false);

      if (widgetKey === 'sunrise') {
        const s = draft as SunriseAlertSettings;
        const clamped: SunriseAlertSettings = {
          enabled: s.enabled !== false,
          audioFile: s.audioFile || 'sunrise_sunset_tasbih',
          volumePercent: Math.max(0, Math.min(100, Number(s.volumePercent ?? 85))),
          notificationOnly: Boolean(s.notificationOnly),
          offsetMinutes: Math.max(-30, Math.min(30, Number(s.offsetMinutes ?? 0))),
        };
        reminderScheduler.updateSection('sunriseAlert', clamped);
        setBaseline(clamped);
        setDraft(clamped);
      } else if (widgetKey === 'duha') {
        const d = draft as DuhaAlertSettings;
        const clamped: DuhaAlertSettings = {
          enabled: d.enabled !== false,
          minutesAfterSunrise: Math.max(10, Math.min(120, Number(d.minutesAfterSunrise ?? 20))),
          audioFile: d.audioFile || 'duha_surah',
          volumePercent: Math.max(0, Math.min(100, Number(d.volumePercent ?? 90))),
          notificationOnly: Boolean(d.notificationOnly),
        };
        reminderScheduler.updateSection('duhaAlert', clamped);
        setBaseline(clamped);
        setDraft(clamped);
      } else {
        const f = draft as FridayKahfSettings;
        const clamped: FridayKahfSettings = {
          enabled: f.enabled !== false,
          time: /^\d{2}:\d{2}$/.test(f.time) ? f.time : '10:00',
          audioFile: f.audioFile || 'kahf_1_3_friday',
          volumePercent: Math.max(0, Math.min(100, Number(f.volumePercent ?? 90))),
          notificationOnly: Boolean(f.notificationOnly),
        };
        reminderScheduler.updateSection('fridayKahf', clamped);
        setBaseline(clamped);
        setDraft(clamped);
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('reminderSettingsUpdated'));
      }
      setShowDiscardConfirm(false);
      onSaved?.(widgetKey);
      if (closeAfter) {
        onClose();
      } else {
        setToastMsg('✓ تم حفظ الإعدادات وتحديث الجدولة بنجاح');
        window.setTimeout(() => setToastMsg(null), 2600);
      }
    },
    [widgetKey, draft, onSaved, onClose]
  );

  if (!isOpen) return null;

  const meta = WIDGET_META[widgetKey];

  return (
    <div
      className="fixed inset-0 bg-[#FAF4E4] z-58 flex flex-col animate-fadeIn select-none"
      dir="rtl"
    >
      {/* Header matching PrayerSettingsModal */}
      <div className="bg-gradient-to-b from-[#F4EBD2] to-[#FAF4E4] border-b border-[#D6C18D]/60 px-4 pt-[calc(0.75rem+env(safe-area-inset-top,0px))] pb-3 shrink-0 shadow-xs">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={handleAttemptClose}
              aria-label="رجوع"
              className="w-9 h-9 rounded-xl bg-white/80 hover:bg-white border border-[#D6C18D] text-[#104B40] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-[#104B40] font-cairo truncate">
                {meta.title}
              </h2>
              <p className="text-[10.5px] font-semibold text-[#5C6D6A] truncate">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleSave(false)}
            disabled={!hasUnsavedChanges}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0 transition-all ${
              hasUnsavedChanges
                ? 'bg-[#104B40] hover:bg-[#0c3a31] text-white shadow-sm'
                : 'bg-[#E9DFC6] text-[#8D8266] cursor-default'
            }`}
          >
            <Save className="w-3.5 h-3.5" />
            <span>حفظ</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4 pb-28">
        <div className="max-w-xl mx-auto space-y-3.5">
          {toastMsg && (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-300 px-3.5 py-2.5 text-xs font-black text-emerald-900 flex items-center gap-2 animate-fadeIn">
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{toastMsg}</span>
            </div>
          )}

          {/* Timing Summary Card */}
          <div className="moazen-widget rounded-2xl p-4 border border-[#D6C18D] bg-gradient-to-br from-[#FFFDF7] to-[#F3E8CE] shadow-xs">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#104B40] text-[#E6CA85] flex items-center justify-center shrink-0">
                  {widgetKey === 'friday' ? (
                    <Calendar className="w-5 h-5" />
                  ) : (
                    <Sun className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <span className="text-[11px] font-bold text-[#6E603B] block">
                    {widgetKey === 'friday' ? 'يوم التذكير الأسبوعي' : 'وقت الشروق الفلكي اليوم'}
                  </span>
                  <strong className="text-sm font-black text-[#104B40] font-sans">
                    {primaryTimeStr}
                  </strong>
                </div>
              </div>

              <div className="text-left">
                <span className="text-[10.5px] font-bold text-[#6E603B] block">
                  موعد التنبيه الفعلي
                </span>
                <strong className="text-base font-black text-[#104B40] font-sans tabular-nums">
                  {draft.enabled ? effectiveTimeStr : 'معطّل'}
                </strong>
              </div>
            </div>
            <p className="text-[11px] font-bold text-[#4B5B58] mt-2.5 pt-2 border-t border-[#D6C18D]/40">
              {helperTimeNote} • {user.city.name}
            </p>
          </div>

          {/* Enable / Disable Toggle */}
          <div className="moazen-widget rounded-2xl p-4 border border-[#D6C18D] bg-white/90 shadow-2xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Bell className="w-4 h-4 text-[#104B40] shrink-0" />
              <div>
                <h3 className="text-xs font-black text-[#172A28]">تفعيل التنبيه التلقائي</h3>
                <p className="text-[10.5px] font-semibold text-[#5C6D6A]">
                  جدولة تلقائية يومية أو أسبوعية في خلفية التطبيق دون التأثير على الصلوات الأخرى
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.enabled !== false}
              aria-label="تفعيل التنبيه"
              onClick={() =>
                setDraft((prev) => ({ ...prev, enabled: !(prev.enabled !== false) }))
              }
              className={`relative w-[50px] h-[27px] rounded-full p-0.5 transition-colors duration-200 cursor-pointer shrink-0 border ${
                draft.enabled !== false
                  ? 'bg-[#1F7A6D] border-[#104B40]'
                  : 'bg-[#D7D2C3] border-[#C5B99B]'
              }`}
            >
              <span
                className={`block w-[21px] h-[21px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  draft.enabled !== false ? '-translate-x-[23px]' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Widget-Specific Timing Controls */}
          {widgetKey === 'sunrise' && (
            <div className="moazen-widget rounded-2xl p-4 border border-[#D6C18D] bg-white/90 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#C5A059]" />
                  <h3 className="text-xs font-black text-[#104B40]">
                    ضبط توقيت تنبيه الشروق بالنسبة لوقت الشروق
                  </h3>
                </div>
                <span className="text-[11px] font-black text-[#104B40] bg-[#FAF4E4] border border-[#D6C18D] px-2 py-0.5 rounded-lg tabular-nums">
                  {((draft as SunriseAlertSettings).offsetMinutes ?? 0) === 0
                    ? '0 دقيقة'
                    : `${((draft as SunriseAlertSettings).offsetMinutes ?? 0) > 0 ? '+' : ''}${
                        (draft as SunriseAlertSettings).offsetMinutes ?? 0
                      } دقيقة`}
                </span>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                {SUNRISE_OFFSET_OPTIONS.map((mins) => {
                  const active = ((draft as SunriseAlertSettings).offsetMinutes ?? 0) === mins;
                  const label =
                    mins === 0
                      ? 'عند الشروق'
                      : mins < 0
                      ? `قبل ${Math.abs(mins)} د`
                      : `بعد ${mins} د`;
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...(prev as SunriseAlertSettings),
                          offsetMinutes: mins,
                        }))
                      }
                      className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#104B40] text-white border-[#104B40]'
                          : 'bg-[#FAF4E4]/70 text-[#172A28] border-[#D6C18D] hover:border-[#C5A059]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {widgetKey === 'duha' && (
            <div className="moazen-widget rounded-2xl p-4 border border-[#D6C18D] bg-white/90 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#C5A059]" />
                  <h3 className="text-xs font-black text-[#104B40]">
                    موعد صلاة الضحى بعد شروق الشمس
                  </h3>
                </div>
                <span className="text-[11px] font-black text-[#104B40] bg-[#FAF4E4] border border-[#D6C18D] px-2 py-0.5 rounded-lg">
                  +{(draft as DuhaAlertSettings).minutesAfterSunrise ?? 20} دقيقة
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {DUHA_DELAY_OPTIONS.map((mins) => {
                  const active = ((draft as DuhaAlertSettings).minutesAfterSunrise ?? 20) === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...(prev as DuhaAlertSettings),
                          minutesAfterSunrise: mins,
                        }))
                      }
                      className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#104B40] text-white border-[#104B40]'
                          : 'bg-[#FAF4E4]/70 text-[#172A28] border-[#D6C18D] hover:border-[#C5A059]'
                      }`}
                    >
                      {mins === 20 ? `${mins} د (السنة)` : `بعد ${mins} د`}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {widgetKey === 'friday' && (
            <div className="moazen-widget rounded-2xl p-4 border border-[#D6C18D] bg-white/90 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#C5A059]" />
                  <h3 className="text-xs font-black text-[#104B40]">
                    ساعة تذكير سورة الكهف كل جمعة
                  </h3>
                </div>
                <input
                  type="time"
                  dir="ltr"
                  aria-label="وقت تذكير يوم الجمعة"
                  value={(draft as FridayKahfSettings).time || '10:00'}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...(prev as FridayKahfSettings),
                      time: e.target.value || '10:00',
                    }))
                  }
                  className="bg-[#FAF4E4] border border-[#D6C18D] rounded-xl px-3 py-1.5 text-xs font-black text-[#104B40] focus:outline-none focus:border-[#104B40]"
                />
              </div>

              <div className="grid grid-cols-4 gap-2">
                {FRIDAY_TIME_PRESETS.map((preset) => {
                  const active = ((draft as FridayKahfSettings).time || '10:00') === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...(prev as FridayKahfSettings),
                          time: preset,
                        }))
                      }
                      className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#104B40] text-white border-[#104B40]'
                          : 'bg-[#FAF4E4]/70 text-[#172A28] border-[#D6C18D] hover:border-[#C5A059]'
                      }`}
                    >
                      {formatHHmmToArabic12(preset)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Audio Selection & Volume */}
          <div className="moazen-widget rounded-2xl p-4 border border-[#D6C18D] bg-white/90 shadow-2xs space-y-3">
            <div className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[#104B40]" />
              <h3 className="text-xs font-black text-[#104B40]">{meta.soundTitle}</h3>
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="اختر الصوت"
                value={draft.audioFile}
                onChange={(e) => {
                  soundService.stopAudio();
                  setIsPreviewPlaying(false);
                  setDraft((prev) => ({ ...prev, audioFile: e.target.value }));
                }}
                className="flex-1 bg-[#FAF4E4] border border-[#D6C18D] rounded-xl px-3 py-2 text-xs font-bold text-[#172A28] focus:outline-none"
              >
                {audioOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.title}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleTogglePreview}
                className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  isPreviewPlaying
                    ? 'bg-rose-600 text-white'
                    : 'bg-[#104B40] hover:bg-[#0c3a31] text-white'
                }`}
              >
                {isPreviewPlaying ? (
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

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-xs font-bold text-[#4B5B58]">
                مستوى الصوت: {draft.volumePercent ?? 90}%
              </span>
              <input
                type="range"
                aria-label="مستوى الصوت"
                min={0}
                max={100}
                step={5}
                disabled={Boolean(draft.notificationOnly)}
                value={draft.volumePercent ?? 90}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    volumePercent: Number(e.target.value),
                  }))
                }
                className="w-44 accent-[#104B40] cursor-pointer disabled:opacity-45"
              />
            </div>

            <label className="flex items-center justify-between gap-2 pt-2 border-t border-[#D6C18D]/40 cursor-pointer">
              <span className="text-xs font-bold text-[#172A28]">
                إشعار صامت فقط (عرض التنبيه دون تشغيل الصوت)
              </span>
              <input
                type="checkbox"
                checked={Boolean(draft.notificationOnly)}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    notificationOnly: e.target.checked,
                  }))
                }
                className="w-4 h-4 accent-[#104B40] cursor-pointer"
              />
            </label>
          </div>

          {/* Actions Row */}
          <div className="flex items-center justify-between gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                soundService.stopAudio();
                setIsPreviewPlaying(false);
                setDraft(getDefaultWidgetState(widgetKey));
              }}
              className="px-3.5 py-2.5 rounded-xl bg-white border border-[#D6C18D] text-[#5C6D6A] hover:text-[#104B40] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة الضبط للافتراضي</span>
            </button>

            <button
              type="button"
              onClick={() => handleSave(true)}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#104B40] hover:bg-[#0c3a31] text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Save className="w-4 h-4" />
              <span>حفظ التعديلات وإغلاق</span>
            </button>
          </div>
        </div>
      </div>

      {/* Unsaved Changes Confirmation */}
      {showDiscardConfirm && (
        <div className="fixed inset-0 z-70 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="moazen-widget w-full max-w-sm rounded-3xl p-5 border-2 border-[#C5A059] shadow-2xl space-y-4">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-black text-[#104B40]">تغييرات غير محفوظة</h3>
                <p className="text-xs text-[#4B5B58] font-medium mt-1">
                  لديك تعديلات لم يتم حفظها بعد. هل تريد حفظها قبل الخروج؟
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => handleSave(true)}
                className="w-full py-2.5 rounded-xl bg-[#104B40] text-white text-xs font-black cursor-pointer"
              >
                حفظ والخروج
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDiscardConfirm(false);
                  onClose();
                }}
                className="w-full py-2.5 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 text-xs font-bold cursor-pointer"
              >
                تجاهل التغييرات والخروج
              </button>
              <button
                type="button"
                onClick={() => setShowDiscardConfirm(false)}
                className="w-full py-2 rounded-xl bg-white border border-[#D6C18D] text-[#4B5B58] text-xs font-bold cursor-pointer"
              >
                إلغاء والبقاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
