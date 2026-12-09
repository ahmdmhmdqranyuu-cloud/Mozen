import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Clock,
  RotateCcw,
  Save,
  Sun,
  Calendar,
  Volume2,
  AlertCircle,
  Check,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { UserProfile } from '../../types';
import {
  DEFAULT_REMINDERS_SETTINGS,
  DuhaAlertSettings,
  FridayGroomingSettings,
  FridayKahfReadSettings,
  FridayKahfSettings,
  SunriseAlertSettings,
} from '../../types/reminders';
import { calculatePrayerTimes } from '../../utils/prayerTimes';
import {
  DUHA_AUDIO_OPTIONS,
  FRIDAY_DOSARI_AUDIO_PATH,
  FRIDAY_GROOMING_AUDIO_OPTIONS,
  FRIDAY_KAHF_AUDIO_OPTIONS,
  KAHF_FRIDAY_AUDIO_PATH,
  SUNRISE_AUDIO_OPTIONS,
  SUNRISE_SUNSET_AUDIO_PATH,
  DUHA_AUDIO_FILE,
  soundService,
} from '../../utils/audioPlayer';
import { reminderScheduler } from '../../utils/reminderScheduler';
import { AudioPreviewControls } from '../common/AudioPreviewControls';

export type StandaloneWidgetKey = 'sunrise' | 'duha' | 'friday';

interface WidgetAdvancedSettingsModalProps {
  isOpen: boolean;
  widgetKey: StandaloneWidgetKey;
  user: UserProfile;
  onClose: () => void;
  onSaved?: (widgetKey: StandaloneWidgetKey) => void;
}

interface FridayDraftBundle {
  fridayGrooming: FridayGroomingSettings;
  fridayKahfRead: FridayKahfReadSettings;
  fridayKahf: FridayKahfSettings;
}

type WidgetDraft = SunriseAlertSettings | DuhaAlertSettings | FridayDraftBundle;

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
      fixedTime: cur?.fixedTime || def.fixedTime || '10:00',
      minutesAfterSunrise: cur?.minutesAfterSunrise ?? def.minutesAfterSunrise,
      audioFile: cur?.audioFile || def.audioFile,
      volumePercent: cur?.volumePercent ?? def.volumePercent,
      notificationOnly: Boolean(cur?.notificationOnly),
    };
  }
  const defG = DEFAULT_REMINDERS_SETTINGS.fridayGrooming!;
  const curG = settings.fridayGrooming;
  const defR = DEFAULT_REMINDERS_SETTINGS.fridayKahfRead!;
  const curR = settings.fridayKahfRead;
  const defK = DEFAULT_REMINDERS_SETTINGS.fridayKahf!;
  const curK = settings.fridayKahf;
  return {
    fridayGrooming: {
      enabled: curG?.enabled ?? defG.enabled,
      time: curG?.time || defG.time,
      audioFile: curG?.audioFile || defG.audioFile,
      volumePercent: curG?.volumePercent ?? defG.volumePercent,
      notificationOnly: Boolean(curG?.notificationOnly),
    },
    fridayKahfRead: {
      enabled: curR?.enabled ?? defR.enabled,
      time: curR?.time || defR.time,
    },
    fridayKahf: {
      enabled: curK?.enabled ?? defK.enabled,
      time: curK?.time || defK.time,
      audioFile: curK?.audioFile || defK.audioFile,
      volumePercent: curK?.volumePercent ?? defK.volumePercent,
      notificationOnly: Boolean(curK?.notificationOnly),
    },
  };
}

function getDefaultWidgetState(widgetKey: StandaloneWidgetKey): WidgetDraft {
  if (widgetKey === 'sunrise') {
    return { ...DEFAULT_REMINDERS_SETTINGS.sunriseAlert! };
  }
  if (widgetKey === 'duha') {
    return { ...DEFAULT_REMINDERS_SETTINGS.duhaAlert! };
  }
  return {
    fridayGrooming: { ...DEFAULT_REMINDERS_SETTINGS.fridayGrooming! },
    fridayKahfRead: { ...DEFAULT_REMINDERS_SETTINGS.fridayKahfRead! },
    fridayKahf: { ...DEFAULT_REMINDERS_SETTINGS.fridayKahf! },
  };
}

const SUNRISE_OFFSET_OPTIONS = [-30, -20, -15, -10, -5, 0, 5, 10, 15, 20, 30];
const FRIDAY_TIME_PRESETS = ['08:30', '09:30', '10:00', '10:30', '11:00'];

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
    subtitle: 'إشعار يومي ثابت الساعة 10:00 صباحاً محلياً ومستقل عن ودجت مواقيت الصلاة',
    soundTitle: 'صوت تنبيه صلاة الضحى المباركة',
  },
  friday: {
    title: 'إعدادات يوم الجمعة المباركة',
    subtitle: 'التحكم المستقل في التطيب والاستحمام وقراءة سورة الكهف والمقطع الصوتي (١–٣)',
    soundTitle: 'الأصوات والمواعيد المستقلة ليوم الجمعة',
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
    }
    return () => {
      soundService.stopAudio();
    };
  }, [isOpen, widgetKey]);

  const hasUnsavedChanges = useMemo(
    () => JSON.stringify(baseline) !== JSON.stringify(draft),
    [baseline, draft]
  );

  const handleAttemptClose = useCallback(() => {
    soundService.stopAudio();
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
      const fixedHHmm = dDraft.fixedTime || '10:00';
      return {
        primaryTimeStr: 'ثابت يومياً (مستقل عن مواقيت الصلاة)',
        effectiveTimeStr: formatHHmmToArabic12(fixedHHmm),
        helperTimeNote:
          'إشعار يومي ثابت في الساعة 10:00 صباحاً حسب التوقيت المحلي لموقعك في جميع دول العالم',
      };
    }

    const fBundle = draft as FridayDraftBundle;
    const isFridayToday = now.getDay() === 5;
    const activeCount = [
      fBundle.fridayGrooming.enabled !== false,
      fBundle.fridayKahfRead.enabled !== false,
      fBundle.fridayKahf.enabled !== false,
    ].filter(Boolean).length;
    return {
      primaryTimeStr: isFridayToday ? 'اليوم الجمعة' : 'كل يوم جمعة',
      effectiveTimeStr: `${activeCount} / 3 مفعّل`,
      helperTimeNote: 'تحكم مستقل في التطيب والاستحمام، وقراءة الكهف، وتلاوة أول 3 آيات',
    };
  }, [user, widgetKey, draft]);

  const handleSave = useCallback(
    (closeAfter = false) => {
      soundService.stopAudio();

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
          fixedTime: /^\d{2}:\d{2}$/.test(d.fixedTime || '') ? d.fixedTime : '10:00',
          minutesAfterSunrise: Math.max(10, Math.min(120, Number(d.minutesAfterSunrise ?? 20))),
          audioFile: d.audioFile || 'duha_surah',
          volumePercent: Math.max(0, Math.min(100, Number(d.volumePercent ?? 90))),
          notificationOnly: Boolean(d.notificationOnly),
        };
        reminderScheduler.updateSection('duhaAlert', clamped);
        setBaseline(clamped);
        setDraft(clamped);
      } else {
        const b = draft as FridayDraftBundle;
        const clampedGrooming: FridayGroomingSettings = {
          enabled: b.fridayGrooming.enabled !== false,
          time: /^\d{2}:\d{2}$/.test(b.fridayGrooming.time) ? b.fridayGrooming.time : '10:30',
          audioFile: b.fridayGrooming.audioFile || 'friday_dosari_jumuah',
          volumePercent: Math.max(0, Math.min(100, Number(b.fridayGrooming.volumePercent ?? 90))),
          notificationOnly: Boolean(b.fridayGrooming.notificationOnly),
        };
        const clampedRead: FridayKahfReadSettings = {
          enabled: b.fridayKahfRead.enabled !== false,
          time: /^\d{2}:\d{2}$/.test(b.fridayKahfRead.time) ? b.fridayKahfRead.time : '11:00',
        };
        const clampedKahf: FridayKahfSettings = {
          enabled: b.fridayKahf.enabled !== false,
          time: /^\d{2}:\d{2}$/.test(b.fridayKahf.time) ? b.fridayKahf.time : '10:00',
          audioFile: b.fridayKahf.audioFile || 'kahf_1_3_friday',
          volumePercent: Math.max(0, Math.min(100, Number(b.fridayKahf.volumePercent ?? 90))),
          notificationOnly: Boolean(b.fridayKahf.notificationOnly),
        };
        reminderScheduler.updateSettings((prev) => ({
          ...prev,
          fridayGrooming: clampedGrooming,
          fridayKahfRead: clampedRead,
          fridayKahf: clampedKahf,
        }));
        reminderScheduler.rescheduleAll();
        const savedBundle: FridayDraftBundle = {
          fridayGrooming: clampedGrooming,
          fridayKahfRead: clampedRead,
          fridayKahf: clampedKahf,
        };
        setBaseline(savedBundle);
        setDraft(savedBundle);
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
                    {widgetKey === 'friday'
                      ? 'يوم التذكير الأسبوعي'
                      : widgetKey === 'duha'
                      ? 'جدولة صلاة الضحى المستقلة'
                      : 'وقت الشروق الفلكي اليوم'}
                  </span>
                  <strong className="text-sm font-black text-[#104B40] font-sans">
                    {primaryTimeStr}
                  </strong>
                </div>
              </div>

              <div className="text-left">
                <span className="text-[10.5px] font-bold text-[#6E603B] block">
                  {widgetKey === 'friday' ? 'الإشعارات المفعّلة' : 'موعد التنبيه الفعلي'}
                </span>
                <strong className="text-base font-black text-[#104B40] font-sans tabular-nums">
                  {widgetKey === 'friday'
                    ? effectiveTimeStr
                    : (draft as SunriseAlertSettings | DuhaAlertSettings).enabled !== false
                    ? effectiveTimeStr
                    : 'معطّل'}
                </strong>
              </div>
            </div>
            <p className="text-[11px] font-bold text-[#4B5B58] mt-2.5 pt-2 border-t border-[#D6C18D]/40">
              {helperTimeNote} • {user.city.name}
            </p>
          </div>

          {/* SUNRISE SECTION */}
          {widgetKey === 'sunrise' && (() => {
            const sDraft = draft as SunriseAlertSettings;
            const selectedOpt =
              SUNRISE_AUDIO_OPTIONS.find((o) => o.id === sDraft.audioFile) || SUNRISE_AUDIO_OPTIONS[0];
            return (
              <>
                <div className="moazen-widget rounded-2xl p-4 border border-[#D6C18D] bg-[#FFFDF7] shadow-2xs flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Bell className="w-4 h-4 text-[#104B40] shrink-0" />
                    <div>
                      <h3 className="text-xs font-black text-[#172A28]">تفعيل تنبيه الشروق التلقائي</h3>
                      <p className="text-[10.5px] font-semibold text-[#5C6D6A]">
                        جدولة تلقائية يومية في خلفية التطبيق دون التأثير على الصلوات الأخرى
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={sDraft.enabled !== false}
                    aria-label="تفعيل تنبيه الشروق"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...(prev as SunriseAlertSettings),
                        enabled: !((prev as SunriseAlertSettings).enabled !== false),
                      }))
                    }
                    className={`relative w-[50px] h-[27px] rounded-full p-0.5 transition-colors duration-200 cursor-pointer shrink-0 border ${
                      sDraft.enabled !== false
                        ? 'bg-[#1F7A6D] border-[#104B40]'
                        : 'bg-[#D7D2C3] border-[#C5B99B]'
                    }`}
                  >
                    <span
                      className={`block w-[21px] h-[21px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
                        sDraft.enabled !== false ? '-translate-x-[23px]' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="moazen-widget rounded-2xl p-4 border border-[#D6C18D] bg-[#FFFDF7] shadow-2xs space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#C5A059]" />
                      <h3 className="text-xs font-black text-[#104B40]">
                        ضبط توقيت تنبيه الشروق بالنسبة لوقت الشروق
                      </h3>
                    </div>
                    <span className="text-[11px] font-black text-[#104B40] bg-[#FAF4E4] border border-[#D6C18D] px-2 py-0.5 rounded-lg tabular-nums">
                      {(sDraft.offsetMinutes ?? 0) === 0
                        ? '0 دقيقة'
                        : `${(sDraft.offsetMinutes ?? 0) > 0 ? '+' : ''}${sDraft.offsetMinutes ?? 0} دقيقة`}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                    {SUNRISE_OFFSET_OPTIONS.map((mins) => {
                      const active = (sDraft.offsetMinutes ?? 0) === mins;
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

                <div className="moazen-widget rounded-2xl p-4 border border-[#D6C18D] bg-[#FFFDF7] shadow-2xs space-y-3">
                  <div className="flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-[#104B40]" />
                    <h3 className="text-xs font-black text-[#104B40]">{meta.soundTitle}</h3>
                  </div>

                  <select
                    aria-label="اختر صوت تنبيه الشروق"
                    value={sDraft.audioFile}
                    onChange={(e) => {
                      soundService.stopAudio();
                      setDraft((prev) => ({
                        ...(prev as SunriseAlertSettings),
                        audioFile: e.target.value,
                      }));
                    }}
                    className="w-full bg-[#FAF4E4] border border-[#D6C18D] rounded-xl px-3 py-2 text-xs font-bold text-[#172A28] focus:outline-none"
                  >
                    {SUNRISE_AUDIO_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.title}
                      </option>
                    ))}
                  </select>

                  <AudioPreviewControls
                    trackId={selectedOpt.id}
                    trackLabel={selectedOpt.title}
                    filePath={selectedOpt.filePath || SUNRISE_SUNSET_AUDIO_PATH}
                    onPlay={() =>
                      soundService.playSunriseAlert(
                        sDraft.audioFile,
                        undefined,
                        undefined,
                        Math.max(0, Math.min(100, sDraft.volumePercent ?? 85))
                      )
                    }
                  />

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span className="text-xs font-bold text-[#4B5B58]">
                      مستوى الصوت: {sDraft.volumePercent ?? 85}%
                    </span>
                    <input
                      type="range"
                      aria-label="مستوى الصوت"
                      min={0}
                      max={100}
                      step={5}
                      disabled={Boolean(sDraft.notificationOnly)}
                      value={sDraft.volumePercent ?? 85}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...(prev as SunriseAlertSettings),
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
                      checked={Boolean(sDraft.notificationOnly)}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...(prev as SunriseAlertSettings),
                          notificationOnly: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 accent-[#104B40] cursor-pointer"
                    />
                  </label>
                </div>
              </>
            );
          })()}

          {/* DUHA SECTION (Fixed 10:00 AM Global Wall-Clock Time) */}
          {widgetKey === 'duha' && (() => {
            const dDraft = draft as DuhaAlertSettings;
            const selectedOpt =
              DUHA_AUDIO_OPTIONS.find((o) => o.id === dDraft.audioFile) || DUHA_AUDIO_OPTIONS[0];
            return (
              <>
                <div className="moazen-widget rounded-2xl p-4 border border-[#D6C18D] bg-[#FFFDF7] shadow-2xs flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Bell className="w-4 h-4 text-[#104B40] shrink-0" />
                    <div>
                      <h3 className="text-xs font-black text-[#172A28]">تفعيل تنبيه صلاة الضحى اليومي</h3>
                      <p className="text-[10.5px] font-semibold text-[#5C6D6A]">
                        موعد ثابت يومياً الساعة 10:00 صباحاً بالتوقيت المحلي لموقعك في جميع دول العالم
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={dDraft.enabled !== false}
                    aria-label="تفعيل تنبيه صلاة الضحى"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...(prev as DuhaAlertSettings),
                        enabled: !((prev as DuhaAlertSettings).enabled !== false),
                      }))
                    }
                    className={`relative w-[50px] h-[27px] rounded-full p-0.5 transition-colors duration-200 cursor-pointer shrink-0 border ${
                      dDraft.enabled !== false
                        ? 'bg-[#1F7A6D] border-[#104B40]'
                        : 'bg-[#D7D2C3] border-[#C5B99B]'
                    }`}
                  >
                    <span
                      className={`block w-[21px] h-[21px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
                        dDraft.enabled !== false ? '-translate-x-[23px]' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="moazen-widget rounded-2xl p-4 border border-[#D6C18D] bg-[#FFFDF7] shadow-2xs space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#C5A059]" />
                      <h3 className="text-xs font-black text-[#104B40]">
                        ساعة الإشعار الثابتة لصلاة الضحى
                      </h3>
                    </div>
                    <span className="text-xs font-black text-[#104B40] bg-[#FAF4E4] border border-[#D6C18D] px-3 py-1 rounded-xl tabular-nums">
                      {formatHHmmToArabic12(dDraft.fixedTime || '10:00')}
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-[#4B5B58] leading-relaxed bg-[#FAF4E4]/70 border border-[#D6C18D]/50 rounded-xl p-2.5">
                    يُرسل تنبيه صلاة الضحى في تمام الساعة ١٠:٠٠ صباحاً بالتوقيت المحلي لبلدك، ولا يرتبط بوقت الضحى الفلكي المعروض في ودجت مواقيت الصلاة.
                  </p>
                </div>

                <div className="moazen-widget rounded-2xl p-4 border border-[#D6C18D] bg-[#FFFDF7] shadow-2xs space-y-3">
                  <div className="flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-[#104B40]" />
                    <h3 className="text-xs font-black text-[#104B40]">{meta.soundTitle}</h3>
                  </div>

                  <select
                    aria-label="اختر صوت تنبيه الضحى"
                    value={dDraft.audioFile}
                    onChange={(e) => {
                      soundService.stopAudio();
                      setDraft((prev) => ({
                        ...(prev as DuhaAlertSettings),
                        audioFile: e.target.value,
                      }));
                    }}
                    className="w-full bg-[#FAF4E4] border border-[#D6C18D] rounded-xl px-3 py-2 text-xs font-bold text-[#172A28] focus:outline-none"
                  >
                    {DUHA_AUDIO_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.title}
                      </option>
                    ))}
                  </select>

                  <AudioPreviewControls
                    trackId={selectedOpt.id}
                    trackLabel={selectedOpt.title}
                    filePath={selectedOpt.filePath || DUHA_AUDIO_FILE}
                    onPlay={() =>
                      soundService.playDuha(
                        undefined,
                        undefined,
                        Math.max(0, Math.min(100, dDraft.volumePercent ?? 90)),
                        dDraft.audioFile
                      )
                    }
                  />

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span className="text-xs font-bold text-[#4B5B58]">
                      مستوى الصوت: {dDraft.volumePercent ?? 90}%
                    </span>
                    <input
                      type="range"
                      aria-label="مستوى صوت الضحى"
                      min={0}
                      max={100}
                      step={5}
                      disabled={Boolean(dDraft.notificationOnly)}
                      value={dDraft.volumePercent ?? 90}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...(prev as DuhaAlertSettings),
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
                      checked={Boolean(dDraft.notificationOnly)}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...(prev as DuhaAlertSettings),
                          notificationOnly: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 accent-[#104B40] cursor-pointer"
                    />
                  </label>
                </div>
              </>
            );
          })()}

          {/* FRIDAY SECTION (3 Independent Controls) */}
          {widgetKey === 'friday' && (() => {
            const b = draft as FridayDraftBundle;
            const groomingOpt =
              FRIDAY_GROOMING_AUDIO_OPTIONS.find((o) => o.id === b.fridayGrooming.audioFile) ||
              FRIDAY_GROOMING_AUDIO_OPTIONS[0];
            const kahfOpt =
              FRIDAY_KAHF_AUDIO_OPTIONS.find((o) => o.id === b.fridayKahf.audioFile) ||
              FRIDAY_KAHF_AUDIO_OPTIONS[0];

            return (
              <div className="space-y-3.5">
                {/* 1. Friday Grooming & Bathing */}
                <div className="moazen-widget rounded-2xl p-4 border border-[#D6C18D] bg-[#FFFDF7] shadow-2xs space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Sparkles className="w-4 h-4 text-[#C5A059] shrink-0" />
                      <div>
                        <h3 className="text-xs font-black text-[#104B40]">
                          ١. التذكير بالتطيب والاستحمام (يوم الجمعة)
                        </h3>
                        <p className="text-[10.5px] font-semibold text-[#5C6D6A]">
                          إشعار صوتي مدمج لتذكير سنن يوم الجمعة (الشيخ ياسر الدوسري)
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={b.fridayGrooming.enabled !== false}
                      aria-label="تفعيل التذكير بالتطيب والاستحمام"
                      onClick={() =>
                        setDraft((prev) => {
                          const cur = prev as FridayDraftBundle;
                          return {
                            ...cur,
                            fridayGrooming: {
                              ...cur.fridayGrooming,
                              enabled: !(cur.fridayGrooming.enabled !== false),
                            },
                          };
                        })
                      }
                      className={`relative w-[50px] h-[27px] rounded-full p-0.5 transition-colors duration-200 cursor-pointer shrink-0 border ${
                        b.fridayGrooming.enabled !== false
                          ? 'bg-[#1F7A6D] border-[#104B40]'
                          : 'bg-[#D7D2C3] border-[#C5B99B]'
                      }`}
                    >
                      <span
                        className={`block w-[21px] h-[21px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
                          b.fridayGrooming.enabled !== false ? '-translate-x-[23px]' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {b.fridayGrooming.enabled !== false && (
                    <div className="space-y-2.5 pt-2.5 border-t border-[#D6C18D]/40">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#172A28]">وقت التذكير يوم الجمعة:</span>
                        <input
                          type="time"
                          dir="ltr"
                          value={b.fridayGrooming.time || '10:30'}
                          onChange={(e) =>
                            setDraft((prev) => {
                              const cur = prev as FridayDraftBundle;
                              return {
                                ...cur,
                                fridayGrooming: {
                                  ...cur.fridayGrooming,
                                  time: e.target.value || '10:30',
                                },
                              };
                            })
                          }
                          className="bg-[#FAF4E4] border border-[#D6C18D] rounded-xl px-3 py-1.5 text-xs font-black text-[#104B40]"
                        />
                      </div>

                      <AudioPreviewControls
                        trackId={groomingOpt.id}
                        trackLabel={groomingOpt.title}
                        filePath={groomingOpt.filePath || FRIDAY_DOSARI_AUDIO_PATH}
                        onPlay={() =>
                          soundService.playFridayGrooming(
                            b.fridayGrooming.audioFile,
                            undefined,
                            undefined,
                            Math.max(0, Math.min(100, b.fridayGrooming.volumePercent ?? 90))
                          )
                        }
                      />

                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-bold text-[#4B5B58]">
                          مستوى الصوت: {b.fridayGrooming.volumePercent ?? 90}%
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          disabled={Boolean(b.fridayGrooming.notificationOnly)}
                          value={b.fridayGrooming.volumePercent ?? 90}
                          onChange={(e) =>
                            setDraft((prev) => {
                              const cur = prev as FridayDraftBundle;
                              return {
                                ...cur,
                                fridayGrooming: {
                                  ...cur.fridayGrooming,
                                  volumePercent: Number(e.target.value),
                                },
                              };
                            })
                          }
                          className="w-40 accent-[#104B40] cursor-pointer disabled:opacity-45"
                        />
                      </div>

                      <label className="flex items-center justify-between gap-2 cursor-pointer">
                        <span className="text-xs font-bold text-[#172A28]">
                          إشعار صامت فقط (بدون صوت)
                        </span>
                        <input
                          type="checkbox"
                          checked={Boolean(b.fridayGrooming.notificationOnly)}
                          onChange={(e) =>
                            setDraft((prev) => {
                              const cur = prev as FridayDraftBundle;
                              return {
                                ...cur,
                                fridayGrooming: {
                                  ...cur.fridayGrooming,
                                  notificationOnly: e.target.checked,
                                },
                              };
                            })
                          }
                          className="w-4 h-4 accent-[#104B40] cursor-pointer"
                        />
                      </label>
                    </div>
                  )}
                </div>

                {/* 2. Friday Surah Al-Kahf Reading Text Reminder */}
                <div className="moazen-widget rounded-2xl p-4 border border-[#D6C18D] bg-[#FFFDF7] shadow-2xs space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <BookOpen className="w-4 h-4 text-[#104B40] shrink-0" />
                      <div>
                        <h3 className="text-xs font-black text-[#104B40]">
                          ٢. التذكير بقراءة سورة الكهف يوم الجمعة
                        </h3>
                        <p className="text-[10.5px] font-semibold text-[#5C6D6A]">
                          إشعار تذكير مستقل بقراءة سورة الكهف كاملة كل جمعة
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={b.fridayKahfRead.enabled !== false}
                      aria-label="تفعيل التذكير بقراءة سورة الكهف"
                      onClick={() =>
                        setDraft((prev) => {
                          const cur = prev as FridayDraftBundle;
                          return {
                            ...cur,
                            fridayKahfRead: {
                              ...cur.fridayKahfRead,
                              enabled: !(cur.fridayKahfRead.enabled !== false),
                            },
                          };
                        })
                      }
                      className={`relative w-[50px] h-[27px] rounded-full p-0.5 transition-colors duration-200 cursor-pointer shrink-0 border ${
                        b.fridayKahfRead.enabled !== false
                          ? 'bg-[#1F7A6D] border-[#104B40]'
                          : 'bg-[#D7D2C3] border-[#C5B99B]'
                      }`}
                    >
                      <span
                        className={`block w-[21px] h-[21px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
                          b.fridayKahfRead.enabled !== false ? '-translate-x-[23px]' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {b.fridayKahfRead.enabled !== false && (
                    <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#D6C18D]/40">
                      <span className="text-xs font-bold text-[#172A28]">وقت تذكير القراءة كل جمعة:</span>
                      <input
                        type="time"
                        dir="ltr"
                        value={b.fridayKahfRead.time || '11:00'}
                        onChange={(e) =>
                          setDraft((prev) => {
                            const cur = prev as FridayDraftBundle;
                            return {
                              ...cur,
                              fridayKahfRead: {
                                ...cur.fridayKahfRead,
                                time: e.target.value || '11:00',
                              },
                            };
                          })
                        }
                        className="bg-[#FAF4E4] border border-[#D6C18D] rounded-xl px-3 py-1.5 text-xs font-black text-[#104B40]"
                      />
                    </div>
                  )}
                </div>

                {/* 3. Friday Kahf 1-3 Audio Notification */}
                <div className="moazen-widget rounded-2xl p-4 border border-[#D6C18D] bg-[#FFFDF7] shadow-2xs space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Volume2 className="w-4 h-4 text-[#104B40] shrink-0" />
                      <div>
                        <h3 className="text-xs font-black text-[#104B40]">
                          ٣. إشعار صوتي بأول ٣ آيات من سورة الكهف
                        </h3>
                        <p className="text-[10.5px] font-semibold text-[#5C6D6A]">
                          تشغيل تلاوة أول 3 آيات من سورة الكهف كل جمعة في الموعد المختار
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={b.fridayKahf.enabled !== false}
                      aria-label="تفعيل الإشعار الصوتي لسورة الكهف"
                      onClick={() =>
                        setDraft((prev) => {
                          const cur = prev as FridayDraftBundle;
                          return {
                            ...cur,
                            fridayKahf: {
                              ...cur.fridayKahf,
                              enabled: !(cur.fridayKahf.enabled !== false),
                            },
                          };
                        })
                      }
                      className={`relative w-[50px] h-[27px] rounded-full p-0.5 transition-colors duration-200 cursor-pointer shrink-0 border ${
                        b.fridayKahf.enabled !== false
                          ? 'bg-[#1F7A6D] border-[#104B40]'
                          : 'bg-[#D7D2C3] border-[#C5B99B]'
                      }`}
                    >
                      <span
                        className={`block w-[21px] h-[21px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
                          b.fridayKahf.enabled !== false ? '-translate-x-[23px]' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {b.fridayKahf.enabled !== false && (
                    <div className="space-y-2.5 pt-2.5 border-t border-[#D6C18D]/40">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#104B40]">ساعة التنبيه كل جمعة</span>
                        <input
                          type="time"
                          dir="ltr"
                          aria-label="وقت تذكير يوم الجمعة"
                          value={b.fridayKahf.time || '10:00'}
                          onChange={(e) =>
                            setDraft((prev) => {
                              const cur = prev as FridayDraftBundle;
                              return {
                                ...cur,
                                fridayKahf: {
                                  ...cur.fridayKahf,
                                  time: e.target.value || '10:00',
                                },
                              };
                            })
                          }
                          className="bg-[#FAF4E4] border border-[#D6C18D] rounded-xl px-3 py-1.5 text-xs font-black text-[#104B40]"
                        />
                      </div>

                      <div className="grid grid-cols-5 gap-1.5">
                        {FRIDAY_TIME_PRESETS.map((preset) => {
                          const active = (b.fridayKahf.time || '10:00') === preset;
                          return (
                            <button
                              key={preset}
                              type="button"
                              onClick={() =>
                                setDraft((prev) => {
                                  const cur = prev as FridayDraftBundle;
                                  return {
                                    ...cur,
                                    fridayKahf: {
                                      ...cur.fridayKahf,
                                      time: preset,
                                    },
                                  };
                                })
                              }
                              className={`py-1.5 px-1 rounded-xl text-[10.5px] font-bold border transition-colors cursor-pointer ${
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

                      <select
                        aria-label="اختر صوت سورة الكهف"
                        value={b.fridayKahf.audioFile}
                        onChange={(e) => {
                          soundService.stopAudio();
                          setDraft((prev) => {
                            const cur = prev as FridayDraftBundle;
                            return {
                              ...cur,
                              fridayKahf: {
                                ...cur.fridayKahf,
                                audioFile: e.target.value,
                              },
                            };
                          });
                        }}
                        className="w-full bg-[#FAF4E4] border border-[#D6C18D] rounded-xl px-3 py-2 text-xs font-bold text-[#172A28] focus:outline-none"
                      >
                        {FRIDAY_KAHF_AUDIO_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.title}
                          </option>
                        ))}
                      </select>

                      <AudioPreviewControls
                        trackId={kahfOpt.id}
                        trackLabel={kahfOpt.title}
                        filePath={kahfOpt.filePath || KAHF_FRIDAY_AUDIO_PATH}
                        onPlay={() =>
                          soundService.playFridayKahf(
                            b.fridayKahf.audioFile,
                            undefined,
                            undefined,
                            Math.max(0, Math.min(100, b.fridayKahf.volumePercent ?? 90))
                          )
                        }
                      />

                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-bold text-[#4B5B58]">
                          مستوى الصوت: {b.fridayKahf.volumePercent ?? 90}%
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          disabled={Boolean(b.fridayKahf.notificationOnly)}
                          value={b.fridayKahf.volumePercent ?? 90}
                          onChange={(e) =>
                            setDraft((prev) => {
                              const cur = prev as FridayDraftBundle;
                              return {
                                ...cur,
                                fridayKahf: {
                                  ...cur.fridayKahf,
                                  volumePercent: Number(e.target.value),
                                },
                              };
                            })
                          }
                          className="w-40 accent-[#104B40] cursor-pointer disabled:opacity-45"
                        />
                      </div>

                      <label className="flex items-center justify-between gap-2 cursor-pointer">
                        <span className="text-xs font-bold text-[#172A28]">
                          إشعار صامت فقط (بدون صوت)
                        </span>
                        <input
                          type="checkbox"
                          checked={Boolean(b.fridayKahf.notificationOnly)}
                          onChange={(e) =>
                            setDraft((prev) => {
                              const cur = prev as FridayDraftBundle;
                              return {
                                ...cur,
                                fridayKahf: {
                                  ...cur.fridayKahf,
                                  notificationOnly: e.target.checked,
                                },
                              };
                            })
                          }
                          className="w-4 h-4 accent-[#104B40] cursor-pointer"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Actions Row */}
          <div className="flex items-center justify-between gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                soundService.stopAudio();
                setDraft(getDefaultWidgetState(widgetKey));
              }}
              className="px-3.5 py-2.5 rounded-xl bg-[#FFFDF7] border border-[#D6C18D] text-[#4B5B58] hover:text-[#104B40] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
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
                className="w-full py-2 rounded-xl bg-[#FFFDF7] border border-[#D6C18D] text-[#4B5B58] text-xs font-bold cursor-pointer"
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
