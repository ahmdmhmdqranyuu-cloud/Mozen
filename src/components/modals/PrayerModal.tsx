import React, { useState, useEffect } from 'react';
import {
  ChevronRight,
  Clock,
  BellRing,
  VolumeX,
  Volume2,
  CircleCheckBig,
  SlidersHorizontal,
  Square,
  Play,
  Moon,
  Sun,
} from 'lucide-react';
import { CityLocation, PrayerKey, UserProfile } from '../../types';
import {
  DEFAULT_IQAMA_MINUTES,
  CALCULATION_METHODS,
  ASR_METHODS,
  calculatePrayerTimes,
  getNextPrayerInfo,
  getActiveIqamaCountdown,
  calculateIqamaTime,
  calculateNightThirds,
  ActiveIqamaCountdown,
} from '../../utils/prayerTimes';
import { hasUserConfirmedLocation } from '../../data/worldCitiesData';
import { DEFAULT_IQAMA_VOICE_ID, getCombinedAzanVoices, IQAMA_VOICES, soundService } from '../../utils/audioPlayer';
import { getPrayerConfig, isObligatoryPrayer } from '../../utils/prayerSettings';

const QADA_STORAGE_KEY = 'moazen_qada_counts_v1';

interface PrayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  city: CityLocation;
  user: UserProfile;
  onTogglePrayerToday: (prayerKey: PrayerKey) => void;
  onUpdateIqamaVoice?: (voiceId: string) => void;
  onUpdateCalculationMethod?: (methodId: string) => void;
  onOpenLocationSettings?: () => void;
  onOpenPrayerSettings?: (prayerKey: PrayerKey) => void;
  onOpenAzanLibrary?: () => void;
}

export const PrayerModal: React.FC<PrayerModalProps> = ({
  isOpen,
  onClose,
  city,
  user,
  onTogglePrayerToday,
  onUpdateIqamaVoice,
  onUpdateCalculationMethod,
  onOpenLocationSettings,
  onOpenPrayerSettings,
  onOpenAzanLibrary,
}) => {
  const [playingAzanVoice, setPlayingAzanVoice] = useState<string | null>(null);
  const [playingIqamaVoice, setPlayingIqamaVoice] = useState<string | null>(null);
  const [, setAzanCatalogRevision] = useState(0);
  const [activeIqama, setActiveIqama] = useState<ActiveIqamaCountdown | null>(null);
  const [qadaCounts, setQadaCounts] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem(QADA_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return {
      fajr: 0,
      sunrise: 0,
      duha: 0,
      dhuhr: 0,
      asr: 0,
      maghrib: 0,
      isha: 0,
    };
  });

  const iqamaIntervals = user.iqamaIntervals || DEFAULT_IQAMA_MINUTES;

  useEffect(() => {
    const refresh = () => setAzanCatalogRevision((r) => r + 1);
    window.addEventListener('azanLibraryUpdated', refresh);
    return () => window.removeEventListener('azanLibraryUpdated', refresh);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const update = () => {
      const now = new Date();
      const currentPrayers = calculatePrayerTimes(
        city,
        now,
        user.calculationMethod || 'egypt',
        user.asrJuristicMethod || 'standard',
        user.manualPrayerAdjustments || {},
        user.dstMode
      );
      setActiveIqama(getActiveIqamaCountdown(currentPrayers, iqamaIntervals, now));
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [
    isOpen,
    city,
    iqamaIntervals,
    user.calculationMethod,
    user.asrJuristicMethod,
    user.manualPrayerAdjustments,
    user.dstMode,
  ]);

  if (!isOpen) return null;

  const prayers = calculatePrayerTimes(
    city,
    new Date(),
    user.calculationMethod || 'egypt',
    user.asrJuristicMethod || 'standard',
    user.manualPrayerAdjustments || {},
    user.dstMode
  );
  const nextPrayerInfo = getNextPrayerInfo(prayers);
  const currentMethod =
    CALCULATION_METHODS.find((m) => m.id === (user.calculationMethod || 'egypt')) ||
    CALCULATION_METHODS[0];
  const currentAsr =
    ASR_METHODS.find((m) => m.id === (user.asrJuristicMethod || 'standard')) || ASR_METHODS[0];
  const locationConfirmed = hasUserConfirmedLocation();

  const toggleAzanSample = (voiceId: string) => {
    setPlayingIqamaVoice(null);
    if (playingAzanVoice === voiceId) {
      soundService.stopAudio();
      setPlayingAzanVoice(null);
    } else {
      const vol = user.appSounds?.regularAzan?.volumePercent ?? 100;
      setPlayingAzanVoice(voiceId);
      soundService.playAzan(voiceId, false, () => setPlayingAzanVoice(null), undefined, vol);
    }
  };

  const toggleIqamaSample = (voiceId: string) => {
    setPlayingAzanVoice(null);
    if (playingIqamaVoice === voiceId) {
      soundService.stopAudio();
      setPlayingIqamaVoice(null);
    } else {
      const vol = user.appSounds?.otherAlerts?.volumePercent ?? 90;
      setPlayingIqamaVoice(voiceId);
      soundService.playIqama(voiceId, () => setPlayingIqamaVoice(null), undefined, vol);
    }
  };

  const updateQada = (key: string, delta: number) => {
    setQadaCounts((prev) => {
      const next = { ...prev, [key]: Math.max(0, (prev[key] || 0) + delta) };
      try {
        localStorage.setItem(QADA_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const nightThirds = calculateNightThirds(
    city,
    new Date(),
    user.calculationMethod || 'egypt',
    user.asrJuristicMethod || 'standard',
    user.manualPrayerAdjustments || {},
    user.dstMode
  );
  const midnightFormatted = nightThirds.midnightFormatted;
  const lastThirdFormatted = nightThirds.lastThirdStartFormatted;

  return (
    <div className="fixed inset-0 z-50 muslim-plus-canvas flex flex-col overflow-hidden select-none animate-fadeIn">
      <div className="w-full h-full max-w-2xl mx-auto flex flex-col overflow-hidden relative">
        {/* Top Bar */}
        <div
          className="moazen-widget text-[#172A28] px-4 pt-5 pb-3.5 flex items-center justify-between shadow-sm border-b-2 border-[#C59B3F]/65 shrink-0"
          dir="rtl"
        >
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => {
                soundService.stopAudio();
                onClose();
              }}
              className="w-11 h-11 rounded-full bg-[#F6EEDC] hover:bg-[#EDE2C8] border border-[#C59B3F]/60 flex items-center justify-center text-[#104B40] transition-colors cursor-pointer"
              aria-label="رجوع"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-base sm:text-lg font-bold font-cairo text-[#104B40]">
                مواقيت الصلاة والأذان والإقامة
              </h2>
              <p className="text-[11px] text-[#4B5B58]">
                {city.name} - {city.country} • {currentMethod.name.split('(')[0].trim()}
              </p>
            </div>
          </div>
          <Clock className="w-5 h-5 text-[#9A7324]" />
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 pb-24 space-y-4">
          {!locationConfirmed && (
            <div
              onClick={onOpenLocationSettings}
              className="moazen-widget border-2 border-[#C59B3F]/80 rounded-2xl p-3 text-right flex items-center justify-between gap-2 cursor-pointer"
              dir="rtl"
            >
              <div>
                <span className="text-xs font-black text-[#855B14] block">
                  تنبيه شفافية الموقع: يتم عرض مواقيت الموقع الافتراضي ({city.name})
                </span>
                <span className="text-[11px] text-[#4B5B58] block mt-0.5">
                  اضغط هنا لتحديد موقعك الفعلي عبر GPS أو اختيار محافظتك ومدينتك أو قريتك يدويًا دون إنترنت.
                </span>
              </div>
              <span className="text-[11px] font-black bg-[#104B40] text-white px-3 py-1.5 rounded-xl shrink-0">
                تحديد الموقع
              </span>
            </div>
          )}

          {/* Hero Next Prayer Card */}
          <div className="moazen-widget relative rounded-2xl p-5 text-[#172A28] border-2 border-[#C59B3F] shadow-[0_8px_22px_rgba(122,92,31,0.16)] text-center overflow-hidden">
            <div className="relative z-10">
              <span className="inline-block text-xs bg-[#FAF1D8] text-[#855B14] font-bold px-3 py-1 rounded-full mb-2 border border-[#C59B3F]/50">
                {city.name} - {city.country} ({city.latitude.toFixed(2)}°N,{' '}
                {city.longitude.toFixed(2)}°E)
              </span>
              <h3 className="text-2xl font-bold font-cairo text-[#104B40] my-1">
                صلاة {nextPrayerInfo.nextPrayer.name}
              </h3>
              <p className="text-3xl font-extrabold font-sans tracking-tight text-[#104B40]">
                بعد {nextPrayerInfo.countdownStr}
              </p>
              <span className="text-xs text-[#4B5B58] font-bold block mt-1.5">
                موعد الأذان: {nextPrayerInfo.nextPrayer.time}
              </span>
              <span className="text-[10.5px] text-[#104B40] font-bold block mt-1">
                طريقة الحساب: {currentMethod.name} •{' '}
                {currentAsr.id === 'hanafi' ? 'المذهب الحنفي' : 'المذهب الشافعي (الجمهور)'}
              </span>

              {onUpdateCalculationMethod && (
                <div className="mt-3 pt-2.5 border-t border-[#D6C18D]/60 text-right" dir="rtl">
                  <label className="text-[10.5px] font-black text-[#855B14] block mb-1">
                    الهيئة الفلكية المعتمدة (يُحفظ اختيارك يدويًا دون تغيير تلقائي):
                  </label>
                  <select
                    value={user.calculationMethod || 'egypt'}
                    onChange={(e) => onUpdateCalculationMethod(e.target.value)}
                    className="w-full p-2 rounded-xl bg-[#FFFDF7] border border-[#C59B3F]/75 text-xs font-bold text-[#104B40] focus:outline-none"
                  >
                    {CALCULATION_METHODS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Active Iqama Countdown Banner */}
          {activeIqama && (
            <div className="bg-gradient-to-r from-amber-600 via-amber-700 to-amber-800 rounded-2xl p-4 text-white shadow-xl border border-amber-300/40 text-center animate-pulse">
              <div className="flex items-center justify-center gap-1.5 text-xs font-black text-amber-200">
                <BellRing className="w-4 h-4 text-amber-200" />
                <span>حان وقت الأذان • جارٍ العد التنازلي لإقامة صلاة {activeIqama.prayerName}</span>
              </div>
              <div className="my-2 text-3xl font-black font-sans tracking-tight">
                {activeIqama.countdownStr}
              </div>
              <p className="text-[11px] text-amber-100">
                أذان: {activeIqama.azanTimeStr} • موعد الإقامة: {activeIqama.iqamaTimeStr}
              </p>
              <button
                onClick={() => toggleIqamaSample(user.iqamaVoice || 'iqama_1')}
                className="mt-2.5 inline-flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-emerald-950 font-black text-xs px-3.5 py-1.5 rounded-full shadow-sm cursor-pointer transition-transform active:scale-95"
              >
                {playingIqamaVoice ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                <span>{playingIqamaVoice ? 'إيقاف صوت الإقامة' : 'تشغيل صوت الإقامة الآن'}</span>
              </button>
            </div>
          )}

          {/* Prayer Times Table */}
          <div className="moazen-widget rounded-2xl p-4 border-2 border-[#C59B3F]/75 shadow-[0_6px_18px_rgba(122,92,31,0.12)] space-y-2.5">
            <div className="flex items-center justify-between pb-2 border-b border-[#D6C18D]/60">
              <div>
                <h4 className="text-xs font-bold text-[#104B40]">جدول صلوات اليوم ومواعيد الإقامة</h4>
                <p className="text-[10px] text-[#4B5B58]">
                  تُحسب مواقيت الإقامة وفق الإعدادات المستقلة لكل صلاة
                </p>
              </div>
              <span className="text-[10px] text-[#855B14] font-bold">حدّد الصلوات المكتملة</span>
            </div>

            {prayers.map((p) => {
              const isCompleted = user.prayersToday?.[p.key] || false;
              const isNext = p.key === nextPrayerInfo.nextPrayer.key;
              const isIqamaNow = activeIqama?.prayerKey === p.key;
              const pCfg = getPrayerConfig(user, p.key);
              const iqamaMins =
                isObligatoryPrayer(p.key) &&
                pCfg.iqamaEnabled !== false &&
                pCfg.iqamaVoice !== 'none'
                  ? pCfg.iqamaMinutes ??
                    user.iqamaIntervals?.[p.key] ??
                    (p.key === 'maghrib' ? 7 : 15)
                  : 0;
              const iqamaTimeStr = iqamaMins > 0 ? calculateIqamaTime(p.timestamp, iqamaMins) : null;

              return (
                <div
                  key={p.key}
                  onClick={() =>
                    onOpenPrayerSettings?.(isObligatoryPrayer(p.key) ? p.key : 'fajr')
                  }
                  className={`relative overflow-hidden flex items-center justify-between p-3 rounded-xl border transition-all bg-gradient-to-br from-[#FFFDF7] to-[#F3E8CE] cursor-pointer ${
                    isIqamaNow
                      ? 'border-2 border-[#C59B3F] ring-1 ring-[#E5C15C]'
                      : isNext
                      ? 'border-2 border-[#104B40] shadow-xs'
                      : 'border-[#D6C18D] hover:border-[#C59B3F]'
                  }`}
                >
                  <div className="relative z-10 flex items-center gap-3">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onTogglePrayerToday(p.key);
                      }}
                      className={`w-6 h-6 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                        isCompleted
                          ? 'bg-[#C5A059] text-white'
                          : 'border border-gray-300 bg-white hover:border-[#C5A059]'
                      }`}
                    >
                      {isCompleted && (
                        <CircleCheckBig className="w-4 h-4 fill-current text-white" />
                      )}
                    </button>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-gray-800 block">
                          {p.key === 'sunrise' ? 'الشروق' : `صلاة ${p.name}`}
                        </span>
                        {isIqamaNow && (
                          <span className="text-[9px] font-black bg-amber-600 text-white px-1.5 py-0.2 rounded-md animate-pulse">
                            عد تنازلي للإقامة
                          </span>
                        )}
                        {isNext && !isIqamaNow && (
                          <span className="text-[10px] text-emerald-700 font-bold">
                            الصلاة القادمة
                          </span>
                        )}
                      </div>
                      {iqamaTimeStr && (
                        <span className="text-[10px] text-gray-500 block mt-0.5 font-medium">
                          الإقامة:{' '}
                          <strong className="text-emerald-800 font-sans">{iqamaTimeStr}</strong> (بعد{' '}
                          {iqamaMins} دقيقة)
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="relative z-10 flex items-center gap-2.5 text-left">
                    <div>
                      <span className="text-sm font-extrabold font-sans text-gray-900 block">
                        {p.time}
                      </span>
                      <span className="text-[9px] text-gray-400 block font-medium">
                        {p.key === 'sunrise' || p.key === 'duha' ? 'التوقيت' : 'الأذان'}
                      </span>
                    </div>
                    {onOpenPrayerSettings && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenPrayerSettings(p.key);
                        }}
                        className="p-1.5 rounded-lg bg-white/80 hover:bg-[#104B40] text-[#104B40] hover:text-white border border-emerald-950/10 transition-colors cursor-pointer"
                        title={`إعدادات ${p.name}`}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Iqama Voice Selector */}
          <div className="moazen-widget rounded-2xl p-4 border border-amber-200/80 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BellRing className="w-4 h-4 text-amber-600" />
                <h4 className="text-xs font-bold text-gray-800">اختيار ومعاينة صوت الإقامة المفضل:</h4>
              </div>
              <span className="text-[10px] bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full font-bold">
                مفعّل تلقائياً
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {IQAMA_VOICES.map((voice) => {
                const isSelected = (user.iqamaVoice || DEFAULT_IQAMA_VOICE_ID) === voice.id;
                const isPlaying = playingIqamaVoice === voice.id;
                return (
                  <div
                    key={voice.id}
                    onClick={() => onUpdateIqamaVoice && onUpdateIqamaVoice(voice.id)}
                    className={`p-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-amber-50 border-amber-500 font-bold text-amber-950'
                        : 'bg-gray-50 border-gray-200 text-gray-800 hover:bg-amber-50/40'
                    }`}
                  >
                    <div>
                      <span className="block font-bold">{voice.name}</span>
                      <span className="text-[10px] text-gray-500 block">{voice.muezzin}</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleIqamaSample(voice.id);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                        isPlaying
                          ? 'bg-amber-600 text-white'
                          : 'bg-white border border-amber-200 text-amber-900 hover:bg-amber-100'
                      }`}
                    >
                      {isPlaying ? (
                        <>
                          <Square className="w-3.5 h-3.5 fill-current" />
                          <span className="text-[10px]">إيقاف</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span className="text-[10px]">معاينة</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Night Thirds */}
          <div className="moazen-widget rounded-2xl p-3 border border-amber-900/10 flex items-center justify-around text-center text-xs">
            <div>
              <Moon className="w-4 h-4 mx-auto text-amber-800 mb-1" />
              <span className="text-gray-600 font-medium block">منتصف الليل الشرعي</span>
              <strong className="text-amber-950 font-sans text-sm">{midnightFormatted}</strong>
            </div>
            <div className="h-8 w-px bg-amber-900/20" />
            <div>
              <Sun className="w-4 h-4 mx-auto text-amber-800 mb-1" />
              <span className="text-gray-600 font-medium block">الثلث الأخير (قيام الليل)</span>
              <strong className="text-amber-950 font-sans text-sm">{lastThirdFormatted}</strong>
            </div>
          </div>

          {/* Azan Voice Preview */}
          <div className="moazen-widget rounded-2xl p-4 border border-gray-100 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h4 className="text-xs font-bold text-gray-800">الاستماع إلى الأذان بأصوات مختلفة:</h4>
              {onOpenAzanLibrary && (
                <button
                  onClick={onOpenAzanLibrary}
                  className="text-[11px] font-bold text-[#104B40] bg-[#104B40]/10 hover:bg-[#104B40]/15 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                >
                  مكتبة الأذانات
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
              {getCombinedAzanVoices(false).map((voice) => {
                const isPlaying = playingAzanVoice === voice.id;
                return (
                  <button
                    key={voice.id}
                    onClick={() => toggleAzanSample(voice.id)}
                    className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                      isPlaying
                        ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                        : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-emerald-50'
                    }`}
                  >
                    <div className="text-right flex-1 min-w-0 mr-2">
                      <span className="truncate block font-bold">{voice.name}</span>
                      <span
                        className={`text-[10px] block truncate ${
                          isPlaying ? 'text-emerald-100' : 'text-gray-400'
                        }`}
                      >
                        {voice.muezzin}
                      </span>
                    </div>
                    {isPlaying ? (
                      <VolumeX className="w-4 h-4 text-white shrink-0" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-emerald-800 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Qada Tracker */}
          <div className="moazen-widget rounded-2xl p-4 border border-gray-100 shadow-xs">
            <h4 className="text-xs font-bold text-gray-800 mb-2">
              سجل قضاء الصلوات الفائتة (محفوظ محليًا):
            </h4>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as PrayerKey[]).map((key) => {
                const prayerName = prayers.find((p) => p.key === key)?.name || key;
                const count = qadaCounts[key] || 0;
                return (
                  <div key={key} className="moazen-widget p-2 rounded-xl border border-gray-200">
                    <span className="font-bold text-gray-700 block mb-1">{prayerName}</span>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => updateQada(key, -1)}
                        className="w-5 h-5 rounded-full bg-gray-200 hover:bg-gray-300 font-bold cursor-pointer"
                      >
                        -
                      </button>
                      <span className="font-bold font-sans text-sm text-emerald-800">{count}</span>
                      <button
                        onClick={() => updateQada(key, 1)}
                        className="w-5 h-5 rounded-full bg-gray-200 hover:bg-gray-300 font-bold cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
