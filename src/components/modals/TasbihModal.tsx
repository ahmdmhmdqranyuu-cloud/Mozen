import React, { useEffect, useState } from 'react';
import {
  RotateCcw,
  Volume2,
  VolumeX,
  Vibrate,
  ChevronRight,
  Plus,
  Award,
  Target,
  CheckCircle2,
  SlidersHorizontal,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { soundService } from '../../utils/audioPlayer';
import { userStatsTracker } from '../../utils/userStatsTracker';
import {
  TASBIH_DAILY_GOAL_PRESETS,
  computeTasbihDailyProgress,
  didCrossTasbihDailyGoal,
  getTasbihCalendarDateKey,
  loadTasbihGoalState,
  markTasbihDailyGoalCelebrated,
  saveTasbihDailyGoal,
  sanitizeTasbihDailyGoal,
} from '../../utils/tasbihGoalStorage';

interface TasbihModalProps {
  isOpen: boolean;
  onClose: () => void;
  totalTasbihCount: number;
  onIncrementTotalTasbih: (amount: number) => void;
  tasbihSoundConfig?: { enabled: boolean; volumePercent: number };
}

interface ZikrPreset {
  id: string;
  text: string;
  target: number;
  fadl: string;
}

const DEFAULT_PRESETS: ZikrPreset[] = [
  {
    id: 'subhanallah',
    text: 'سُبْحَانَ اللَّهِ',
    target: 33,
    fadl: 'تُغرس بها نخلة في الجنة وتُحط الخطايا',
  },
  {
    id: 'alhamdulillah',
    text: 'الْحَمْدُ لِلَّهِ',
    target: 33,
    fadl: 'تملأ الميزان بالخير والبركة',
  },
  {
    id: 'allahuakbar',
    text: 'اللَّهُ أَكْبَرُ',
    target: 33,
    fadl: 'أحب الكلام إلى الله وأعظمه',
  },
  {
    id: 'tahlil',
    text: 'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
    target: 100,
    fadl: 'أفضل الذكر، حرز من الشيطان طوال اليوم',
  },
  {
    id: 'istighfar',
    text: 'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ',
    target: 100,
    fadl: 'مفتاح الرزق وممحاة الذنوب وتفريج الهموم',
  },
  {
    id: 'salawat',
    text: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَىٰ نَبِيِّنَا مُحَمَّدٍ',
    target: 100,
    fadl: 'من صلى علي صلاة صلى الله عليه بها عشراً',
  },
  {
    id: 'hawqala',
    text: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    target: 100,
    fadl: 'كنز من كنوز الجنة ودواء لتسعة وتسعين داء',
  },
  {
    id: 'subhan_bihamdih',
    text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ ، سُبْحَانَ اللَّهِ الْعَظِيمِ',
    target: 100,
    fadl: 'كلمتان خفيفتان على اللسان ثقيلتان في الميزان',
  },
];

export const TasbihModal: React.FC<TasbihModalProps> = ({
  isOpen,
  onClose,
  totalTasbihCount,
  onIncrementTotalTasbih,
  tasbihSoundConfig,
}) => {
  const [presets, setPresets] = useState<ZikrPreset[]>(DEFAULT_PRESETS);
  const [selectedZikrId, setSelectedZikrId] = useState<string>('subhanallah');
  const [count, setCount] = useState<number>(0);
  const [selectedTarget, setSelectedTarget] = useState<number>(33);
  const [customZikrText, setCustomZikrText] = useState<string>('');
  const [isAddingCustom, setIsAddingCustom] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(
    () => tasbihSoundConfig?.enabled ?? true
  );
  const [vibrateEnabled, setVibrateEnabled] = useState<boolean>(true);
  const [completedRounds, setCompletedRounds] = useState<number>(0);

  // Daily Goal Tracker State
  const [goalState, setGoalState] = useState(() => loadTasbihGoalState());
  const [todayCount, setTodayCount] = useState<number>(
    () => userStatsTracker.getMetricsForPeriod('daily').tasbihCount
  );
  const [isEditingGoal, setIsEditingGoal] = useState<boolean>(false);
  const [customGoalInput, setCustomGoalInput] = useState<string>(() =>
    String(loadTasbihGoalState().dailyGoal)
  );
  const [justAchievedGoalBanner, setJustAchievedGoalBanner] = useState<boolean>(false);

  useEffect(() => {
    if (typeof tasbihSoundConfig?.enabled === 'boolean') {
      setSoundEnabled(tasbihSoundConfig.enabled);
    }
  }, [tasbihSoundConfig?.enabled]);

  useEffect(() => {
    const syncDaily = () => {
      setTodayCount(userStatsTracker.getMetricsForPeriod('daily').tasbihCount);
    };
    syncDaily();
    const unsub = userStatsTracker.subscribe(() => {
      syncDaily();
    });
    return () => unsub();
  }, [isOpen]);

  if (!isOpen) return null;

  const currentPreset = presets.find((p) => p.id === selectedZikrId) || presets[0];
  const tasbihVolume = tasbihSoundConfig?.volumePercent ?? 85;
  const dailyProgress = computeTasbihDailyProgress(todayCount, goalState.dailyGoal);

  const handleTap = () => {
    const prevToday = todayCount;
    const nextToday = prevToday + 1;
    const nextCount = count + 1;
    setCount(nextCount);
    setTodayCount(nextToday);
    onIncrementTotalTasbih(1);

    if (soundEnabled) {
      soundService.playTasbihClick(tasbihVolume);
    }

    if (vibrateEnabled && navigator.vibrate) {
      navigator.vibrate(25);
    }

    const todayKey = getTasbihCalendarDateKey();
    const crossedDailyGoal = didCrossTasbihDailyGoal(
      prevToday,
      nextToday,
      goalState.dailyGoal,
      goalState.goalCelebratedDateKey,
      todayKey
    );

    if (crossedDailyGoal) {
      const updatedGoal = markTasbihDailyGoalCelebrated(todayKey);
      setGoalState(updatedGoal);
      setJustAchievedGoalBanner(true);
      setTimeout(() => setJustAchievedGoalBanner(false), 4500);
      if (soundEnabled) {
        soundService.playSuccessCelebration(tasbihVolume);
      }
      if (vibrateEnabled && navigator.vibrate) {
        navigator.vibrate([80, 50, 80]);
      }
      confetti({
        particleCount: 75,
        spread: 75,
        origin: { y: 0.6 },
      });
    }

    // Check round target reached
    if (selectedTarget > 0 && nextCount % selectedTarget === 0) {
      setCompletedRounds((r) => r + 1);
      if (!crossedDailyGoal) {
        if (soundEnabled) {
          soundService.playSuccessCelebration(tasbihVolume);
        }
        if (vibrateEnabled && navigator.vibrate) {
          navigator.vibrate([60, 50, 60]);
        }
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
        });
      }
    }
  };

  const handleReset = () => {
    setCount(0);
  };

  const handleSelectPreset = (p: ZikrPreset) => {
    setSelectedZikrId(p.id);
    setSelectedTarget(p.target);
    setCount(0);
  };

  const handleAddCustomZikr = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customZikrText.trim()) return;
    const newPreset: ZikrPreset = {
      id: `custom_${Date.now()}`,
      text: customZikrText.trim(),
      target: 33,
      fadl: 'ذكر مبارك كتبه الله في ميزان حسناتك',
    };
    setPresets([newPreset, ...presets]);
    setSelectedZikrId(newPreset.id);
    setSelectedTarget(33);
    setCount(0);
    setCustomZikrText('');
    setIsAddingCustom(false);
  };

  const handleSelectDailyGoal = (goalVal: number) => {
    const saved = saveTasbihDailyGoal(goalVal);
    setGoalState(saved);
    setCustomGoalInput(String(saved.dailyGoal));
    setIsEditingGoal(false);
  };

  const handleSubmitCustomGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(customGoalInput);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    const sanitized = sanitizeTasbihDailyGoal(parsed);
    handleSelectDailyGoal(sanitized);
  };

  const progressPercent =
    selectedTarget > 0 ? Math.min(100, ((count % selectedTarget) / selectedTarget) * 100) : 100;

  return (
    <div className="fixed inset-0 z-50 bg-[#FAF9F5] flex flex-col overflow-hidden select-none animate-fadeIn">
      <div className="w-full h-full max-w-2xl mx-auto flex flex-col overflow-hidden bg-[#FAF9F5] relative">
        {/* Clean White Header */}
        <div
          className="bg-white text-[#172A28] px-4 pt-5 pb-3.5 flex items-center justify-between shadow-sm border-b border-gray-100 shrink-0"
          dir="rtl"
        >
          <div className="flex items-center gap-2.5">
            <button
              onClick={onClose}
              className="w-11 h-11 rounded-full bg-[#F7F6F2] hover:bg-gray-200 flex items-center justify-center text-[#172A28] transition-colors cursor-pointer"
              aria-label="رجوع"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-base sm:text-lg font-bold font-cairo text-[#172A28]">
                المسبحة الإلكترونية
              </h2>
              <p className="text-[11px] text-gray-500">اذكر الله ذكراً كثيراً</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`min-w-[44px] min-h-[44px] p-2 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                soundEnabled ? 'bg-[#C5A059] text-white' : 'bg-[#F7F6F2] text-gray-600'
              }`}
              title={soundEnabled ? 'صوت التسبيح مفعّل' : 'صوت التسبيح مكتوم'}
              aria-label={soundEnabled ? 'صوت التسبيح مفعّل' : 'صوت التسبيح مكتوم'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setVibrateEnabled(!vibrateEnabled)}
              className={`min-w-[44px] min-h-[44px] p-2 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                vibrateEnabled ? 'bg-[#C5A059] text-white' : 'bg-[#F7F6F2] text-gray-600'
              }`}
              title={vibrateEnabled ? 'الاهتزاز مفعّل' : 'الاهتزاز معطل'}
              aria-label={vibrateEnabled ? 'الاهتزاز مفعّل' : 'الاهتزاز معطل'}
            >
              <Vibrate className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Lifetime Tasbih Badge */}
        <div
          className="bg-emerald-50 border-b border-emerald-100 px-4 py-2 flex items-center justify-between shrink-0"
          dir="rtl"
        >
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-emerald-700" />
            <span className="text-xs font-bold text-emerald-900">إجمالي تسبيحاتك المسجلة:</span>
          </div>
          <span className="text-xs font-black text-emerald-800 font-sans tabular-nums bg-white px-2.5 py-0.5 rounded-full border border-emerald-200 shadow-2xs">
            {totalTasbihCount.toLocaleString('ar-EG')} تسبيحة
          </span>
        </div>

        {/* Daily Goal Tracker & Progress Bar */}
        <div
          className="moazen-widget mx-3 mt-2.5 rounded-2xl border border-[#D6C18D] px-3 py-2.5 shrink-0"
          dir="rtl"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                  dailyProgress.achieved
                    ? 'bg-emerald-700 text-white'
                    : 'bg-[#104B40] text-[#F5D77F]'
                }`}
              >
                {dailyProgress.achieved ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <Target className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-black text-[#104B40]">الهدف اليومي للتسبيح</span>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-white border border-[#D6C18D] text-[#104B40] tabular-nums">
                    {dailyProgress.todayCount.toLocaleString('ar-EG')} /{' '}
                    {dailyProgress.dailyGoal.toLocaleString('ar-EG')} ({dailyProgress.percent}%)
                  </span>
                </div>
                <p className="text-[10px] font-semibold text-[#4B5B58] mt-0.5 truncate">
                  {dailyProgress.achieved
                    ? 'ما شاء الله! أتممت وردك المستهدف لهذا اليوم'
                    : `متبقي ${dailyProgress.remaining.toLocaleString('ar-EG')} تسبيحة لإتمام هدف اليوم`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setCustomGoalInput(String(goalState.dailyGoal));
                setIsEditingGoal((prev) => !prev);
              }}
              className="moazen-widget-sub min-h-[36px] px-2.5 py-1 rounded-xl border border-[#D6C18D] text-[#104B40] text-[10.5px] font-bold flex items-center gap-1 cursor-pointer hover:brightness-95 shrink-0"
            >
              <SlidersHorizontal className="w-3 h-3 text-[#9A7732]" />
              <span>{isEditingGoal ? 'إغلاق' : 'تعديل الهدف'}</span>
            </button>
          </div>

          {/* Progress Bar Track */}
          <div
            className="w-full h-2.5 rounded-full bg-[#D6C18D]/35 overflow-hidden mt-2 border border-[#D6C18D]/50"
            role="progressbar"
            aria-valuenow={dailyProgress.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="نسبة إنجاز الهدف اليومي للتسبيح"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                dailyProgress.achieved
                  ? 'bg-gradient-to-l from-emerald-600 via-[#104B40] to-[#C5A059]'
                  : 'bg-gradient-to-l from-[#104B40] to-[#C5A059]'
              }`}
              style={{ width: `${dailyProgress.percent}%` }}
            />
          </div>

          {justAchievedGoalBanner && (
            <div className="mt-2 px-2.5 py-1.5 rounded-xl bg-emerald-100/90 border border-emerald-300 text-emerald-950 text-[11px] font-bold text-center animate-fadeIn">
              تقبّل الله طاعتك! أتممت هدف التسبيح اليومي بنجاح
            </div>
          )}

          {/* Inline Goal Editor */}
          {isEditingGoal && (
            <div className="mt-2.5 pt-2.5 border-t border-[#D6C18D]/60 space-y-2 animate-fadeIn">
              <div className="flex items-center flex-wrap gap-1.5">
                <span className="text-[10.5px] font-bold text-[#172A28]">أهداف سريعة:</span>
                {TASBIH_DAILY_GOAL_PRESETS.map((presetVal) => {
                  const active = goalState.dailyGoal === presetVal;
                  return (
                    <button
                      key={presetVal}
                      type="button"
                      onClick={() => handleSelectDailyGoal(presetVal)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer tabular-nums ${
                        active
                          ? 'bg-[#104B40] text-white shadow-xs'
                          : 'bg-white border border-[#D6C18D] text-[#104B40] hover:bg-[#FAF2DF]'
                      }`}
                    >
                      {presetVal.toLocaleString('ar-EG')}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleSubmitCustomGoal} className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={100000}
                  value={customGoalInput}
                  onChange={(e) => setCustomGoalInput(e.target.value)}
                  placeholder="أدخل هدفاً مخصصاً (مثلاً 250)"
                  className="flex-1 bg-white border border-[#D6C18D] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#104B40] focus:outline-none focus:ring-1 focus:ring-[#104B40]"
                />
                <button
                  type="submit"
                  className="bg-[#104B40] hover:bg-[#0B3D35] text-white text-xs font-bold px-3.5 py-1.5 rounded-xl cursor-pointer transition-colors"
                >
                  حفظ الهدف
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Scrollable Presets Horizontal Strip */}
        <div className="p-3 bg-white border-b border-gray-100 mt-2 shrink-0" dir="rtl">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-bold text-gray-700">اختر الذكر المبارك:</span>
            <button
              onClick={() => setIsAddingCustom(!isAddingCustom)}
              className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>ذكر مخصص</span>
            </button>
          </div>

          {isAddingCustom && (
            <form onSubmit={handleAddCustomZikr} className="flex gap-2 mb-2 animate-fadeIn">
              <input
                type="text"
                placeholder="اكتب الذكر أو الدعاء الخاص بك..."
                value={customZikrText}
                onChange={(e) => setCustomZikrText(e.target.value)}
                className="flex-1 text-xs border border-emerald-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                autoFocus
              />
              <button
                type="submit"
                className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs px-3 py-1.5 rounded-lg font-bold cursor-pointer"
              >
                حفظ
              </button>
            </form>
          )}

          <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {presets.map((p) => {
              const isSelected = p.id === selectedZikrId;
              return (
                <button
                  key={p.id}
                  onClick={() => handleSelectPreset(p)}
                  className={`text-xs px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                    isSelected
                      ? 'bg-[#104B40] text-white shadow-xs scale-102'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {p.text}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Tasbih Clicker Area */}
        <div className="flex-1 flex flex-col items-center justify-between p-4 overflow-y-auto" dir="rtl">
          {/* Active Zikr Title & Fadl */}
          <div className="w-full text-center space-y-1 mt-1">
            <h3 className="text-xl sm:text-2xl font-black font-quran text-[#104B40] leading-tight px-4">
              {currentPreset.text}
            </h3>
            <p className="text-[11px] text-gray-500 max-w-xs mx-auto leading-relaxed">
              {currentPreset.fadl}
            </p>
          </div>

          {/* Interactive Beaded Circle Counter Button */}
          <div className="my-auto relative flex items-center justify-center">
            <svg className="w-52 h-52 sm:w-56 sm:h-56 transform -rotate-90 pointer-events-none" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="4"
              />
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="#104B40"
                strokeWidth="5"
                strokeDasharray="264"
                strokeDashoffset={264 - (264 * progressPercent) / 100}
                strokeLinecap="round"
                className="transition-all duration-150"
              />
            </svg>

            <button
              onClick={handleTap}
              className="absolute inset-4 rounded-full bg-gradient-to-b from-white to-[#f4f7f4] shadow-[0_10px_25px_rgba(16,75,64,0.2)] border-4 border-[#104B40]/15 active:scale-95 transition-all flex flex-col items-center justify-center cursor-pointer select-none group"
            >
              <span className="text-4xl sm:text-5xl font-black text-[#104B40] font-sans tabular-nums tracking-tight">
                {count.toLocaleString('ar-EG')}
              </span>
              <span className="text-[11px] font-bold text-gray-400 mt-1 group-hover:text-emerald-700 transition-colors">
                اضغط للتسبيح
              </span>
              {selectedTarget > 0 && (
                <span className="text-[10px] text-emerald-800/80 font-bold mt-0.5 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                  الدورة: {selectedTarget}
                </span>
              )}
            </button>
          </div>

          {/* Target Selector & Controls */}
          <div className="w-full space-y-3">
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-gray-600">الدورة:</span>
              {[33, 99, 100, 1000, 0].map((t) => (
                <button
                  key={t}
                  onClick={() => setSelectedTarget(t)}
                  className={`text-xs px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    selectedTarget === t
                      ? 'bg-[#104B40] text-white shadow-xs'
                      : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {t === 0 ? 'مفتوح' : t}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-gray-200/80">
              <div className="text-xs text-gray-500 font-medium">
                دورات مكتملة: <strong className="text-emerald-800 font-sans tabular-nums">{completedRounds}</strong>
              </div>

              <button
                onClick={handleReset}
                className="flex items-center gap-1.5 text-xs text-rose-700 hover:text-rose-800 font-bold bg-rose-50 hover:bg-rose-100 px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>تصفير العداد</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
