import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  Menu,
  X,
  Sparkles,
  Volume2,
  VolumeX,
  ChevronLeft,
  RotateCcw,
  Image as ImageIcon,
  Check,
  Copy,
  Share2,
  CircleCheck,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  FULL_AZKAR_ITEMS,
  TASBIH_DHIKR_OPTIONS,
  FullZikrItem,
  FullAzkarCategory,
} from '../../data/azkarFullData';
import { KAHF_FRIDAY_AUDIO_PATH, soundService } from '../../utils/audioPlayer';
import { userStatsTracker } from '../../utils/userStatsTracker';
import { shareIslamicText, shareOrDownloadAsImageCard } from '../../utils/shareContent';
import { SectionAudioConfig } from '../../types';
import { reminderScheduler } from '../../utils/reminderScheduler';
import {
  DEFAULT_REMINDERS_SETTINGS,
  EveningAzkarSettings,
  FridayKahfSettings,
} from '../../types/reminders';

const AZKAR_PROGRESS_KEY = 'moazen_azkar_progress_v3';

interface AzkarModalProps {
  isOpen: boolean;
  onClose: () => void;
  onIncrementTotalTasbih: (amount: number) => void;
  azkarSoundConfig?: SectionAudioConfig;
}

interface AzkarCategoryMeta {
  id: FullAzkarCategory;
  label: string;
  desc: string;
}

const AZKAR_CATEGORIES: AzkarCategoryMeta[] = [
  { id: 'sabah', label: 'أذكار الصباح', desc: 'تقال من بعد صلاة الفجر حتى شروق الشمس وارتفاعها' },
  { id: 'masaa', label: 'أذكار المساء', desc: 'تقال من بعد صلاة العصر حتى غروب الشمس' },
  { id: 'salah', label: 'أذكار بعد الصلاة', desc: 'الأذكار والتسابيح المأثورة عقب الصلوات المفروضة' },
  { id: 'sleep', label: 'أذكار النوم', desc: 'أذكار التحصين والسكينة عنداوي إلى الفراش' },
  { id: 'wake', label: 'أذكار الاستيقاظ', desc: 'أذكار الحمد والتوحيد عند الاستيقاظ من النوم' },
  { id: 'mosque', label: 'الوضوء والأذان والمسجد', desc: 'أذكار الطهارة، ترديد الأذان، ودخول المسجد والخروج منه' },
  { id: 'home', label: 'المنزل والخلاء واللباس', desc: 'أذكار دخول المنزل والخروج منه ولبس الثياب' },
  { id: 'food', label: 'الطعام والشراب والضيافة', desc: 'أذكار التسمية والحمد عند الطعام والدعاء للمضيف' },
  { id: 'travel', label: 'السفر والركوب والسوق', desc: 'دعاء السفر وركوب الدابة ودخول السوق' },
  { id: 'distress', label: 'الكرب والهم والمرض', desc: 'أدعية وأذكار تفريج الكرب والهم وزيارة المريض' },
  { id: 'nature', label: 'المطر والريح والهلال', desc: 'ما يقال عند نزول المطر وهبوب الريح ورؤية الهلال' },
  { id: 'general', label: 'المجالس والتسابيح الجامعة', desc: 'كفارة المجلس والأذكار المضاعفة الأجر والثواب' },
];

export const AzkarModal: React.FC<AzkarModalProps> = ({
  isOpen,
  onClose,
  onIncrementTotalTasbih,
  azkarSoundConfig,
}) => {
  const [viewMode, setViewMode] = useState<'index' | 'detail'>('index');
  const [detailTab, setDetailTab] = useState<'azkar' | 'tasbih'>('azkar');
  const [activeCat, setActiveCat] = useState<FullAzkarCategory>('sabah');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [azkar, setAzkar] = useState<FullZikrItem[]>(() => {
    try {
      const saved = localStorage.getItem(AZKAR_PROGRESS_KEY);
      if (saved) {
        const counts = JSON.parse(saved) as Record<string, number>;
        return FULL_AZKAR_ITEMS.map((item) => ({
          ...item,
          currentCount: counts[item.id] ?? 0,
        }));
      }
    } catch {
      // ignore
    }
    return FULL_AZKAR_ITEMS;
  });
  const [playingTrack, setPlayingTrack] = useState<string | null>(null);
  const [selectedTasbihIdx, setSelectedTasbihIdx] = useState(0);
  const [tasbihCount, setTasbihCount] = useState(0);
  const [tasbihGoal, setTasbihGoal] = useState(33);
  const [beadRotation, setBeadRotation] = useState(0);
  const [fridayKahf, setFridayKahf] = useState<FridayKahfSettings>(() => ({
    ...DEFAULT_REMINDERS_SETTINGS.fridayKahf!,
    ...(reminderScheduler.getSettings().fridayKahf || {}),
  }));
  const [eveningAzkar, setEveningAzkar] = useState<EveningAzkarSettings>(() => ({
    ...DEFAULT_REMINDERS_SETTINGS.eveningAzkar,
    ...(reminderScheduler.getSettings().eveningAzkar || {}),
  }));

  useEffect(() => {
    const unsub = reminderScheduler.subscribe((next) => {
      if (next.fridayKahf) {
        setFridayKahf({ ...DEFAULT_REMINDERS_SETTINGS.fridayKahf!, ...next.fridayKahf });
      }
      if (next.eveningAzkar) {
        setEveningAzkar({ ...DEFAULT_REMINDERS_SETTINGS.eveningAzkar, ...next.eveningAzkar });
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    try {
      const counts: Record<string, number> = {};
      azkar.forEach((item) => {
        if (item.currentCount > 0) {
          counts[item.id] = item.currentCount;
        }
      });
      localStorage.setItem(AZKAR_PROGRESS_KEY, JSON.stringify(counts));
    } catch {
      // ignore
    }
  }, [azkar]);

  useEffect(() => {
    if (!isOpen) return;
    const handleBack = (e: Event) => {
      e.preventDefault();
      soundService.stopAudio();
      setPlayingTrack(null);
      if (drawerOpen) {
        setDrawerOpen(false);
      } else if (viewMode === 'detail') {
        setViewMode('index');
      } else {
        onClose();
      }
    };
    window.addEventListener('moazenBackRequested', handleBack);
    return () => window.removeEventListener('moazenBackRequested', handleBack);
  }, [isOpen, drawerOpen, viewMode, onClose]);

  if (!isOpen) return null;

  const currentDhikrOption = TASBIH_DHIKR_OPTIONS[selectedTasbihIdx] || TASBIH_DHIKR_OPTIONS[0];

  const toggleAudioTrack = (trackPath: string, category: string = 'azkar', volumeOverride?: number) => {
    if (playingTrack === trackPath) {
      soundService.stopAudio();
      setPlayingTrack(null);
    } else {
      if (category === 'azkar' && azkarSoundConfig && azkarSoundConfig.enabled === false) return;
      const vol = volumeOverride ?? azkarSoundConfig?.volumePercent ?? 100;
      setPlayingTrack(trackPath);
      if (category === 'friday_kahf') {
        soundService.playFridayKahf(
          'kahf_1_3_friday',
          () => setPlayingTrack(null),
          () => setPlayingTrack(null),
          vol
        );
      } else {
        soundService.playTrack(trackPath, trackPath, category, () => setPlayingTrack(null), undefined, vol);
      }
    }
  };

  const updateFridayKahfSetting = (patch: Partial<FridayKahfSettings>) => {
    const updated: FridayKahfSettings = { ...fridayKahf, ...patch };
    setFridayKahf(updated);
    reminderScheduler.updateSection('fridayKahf', patch);
    if (patch.time !== undefined || patch.enabled !== undefined) {
      reminderScheduler.cancelAndRescheduleAll('friday_kahf_changed');
    }
  };

  const updateEveningAzkarSetting = (patch: Partial<EveningAzkarSettings>) => {
    const updated: EveningAzkarSettings = { ...eveningAzkar, ...patch };
    setEveningAzkar(updated);
    reminderScheduler.updateSection('eveningAzkar', patch);
    if (patch.startTime !== undefined || patch.enabled !== undefined) {
      reminderScheduler.cancelAndRescheduleAll('evening_azkar_changed');
    }
  };

  const toggleCategoryAudio = () => {
    toggleAudioTrack(activeCat === 'masaa' ? '/audio/azkar_massa.mp3' : '/audio/azkar_sabah.mp3');
  };

  const incrementZikr = (id: string, targetCount: number) => {
    soundService.playTasbihClick();
    onIncrementTotalTasbih(1);
    setAzkar((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const nextCount = item.currentCount + 1;
          if (nextCount === targetCount) {
            userStatsTracker.recordAzkarCompleted(id);
            soundService.playSuccessCelebration();
            confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
          }
          return { ...item, currentCount: Math.min(targetCount, nextCount) };
        }
        return item;
      })
    );
  };

  const resetCategoryCounts = () => {
    setAzkar((prev) =>
      prev.map((item) => (item.category === activeCat ? { ...item, currentCount: 0 } : item))
    );
  };

  const handleTasbihTap = () => {
    soundService.playTasbihClick();
    const nextCount = tasbihCount + 1;
    setTasbihCount(nextCount);
    setBeadRotation((r) => r + 15);
    onIncrementTotalTasbih(1);
    if (tasbihGoal > 0 && nextCount % tasbihGoal === 0) {
      soundService.playSuccessCelebration();
      confetti({ particleCount: 80, spread: 80, origin: { y: 0.6 } });
    }
  };

  const resetTasbihCount = () => {
    setTasbihCount(0);
  };

  const categoryItems = azkar.filter((item) => item.category === activeCat);

  const copyZikr = (item: FullZikrItem) => {
    const label = AZKAR_CATEGORIES.find((c) => c.id === item.category)?.label || 'الأذكار';
    const text = `📿 ${label}\n\n${item.text}\n\n${item.fadl ? `✨ الفضل: ${item.fadl}\n` : ''}📚 المصدر: ${item.source || 'حصن المسلم'}\n— تطبيق رفيق المسلم`;
    navigator.clipboard?.writeText(text);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const shareZikrText = async (item: FullZikrItem) => {
    await shareIslamicText({
      title: AZKAR_CATEGORIES.find((c) => c.id === item.category)?.label || 'الأذكار',
      body: item.text,
      source: item.source || 'حصن المسلم',
      extraFooter: item.fadl ? `الفضل: ${item.fadl} (التكرار: ${item.count})` : undefined,
    });
  };

  const shareZikrCard = async (item: FullZikrItem) => {
    const label = AZKAR_CATEGORIES.find((c) => c.id === item.category)?.label || 'الأذكار';
    await shareOrDownloadAsImageCard({
      categoryBadge: label,
      title: `${label} • التكرار: ${item.count} مرة`,
      mainText: item.text,
      referenceText: `${item.source || 'حصن المسلم'}${item.fadl ? ` — ${item.fadl}` : ''}`,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 muslim-plus-canvas flex flex-col overflow-x-hidden select-none animate-fadeIn"
      dir="rtl"
    >
      {/* Top Bar */}
      <div className="moazen-widget text-[#172A28] px-4 pt-5 pb-3.5 shadow-sm border-b border-[#C5A059]/35 shrink-0">
        <div className="flex items-center justify-between gap-2 max-w-2xl mx-auto w-full">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => {
                soundService.stopAudio();
                setPlayingTrack(null);
                if (viewMode === 'detail') {
                  setViewMode('index');
                } else {
                  onClose();
                }
              }}
              className="w-10 h-10 rounded-full bg-[#EFE8CE]/80 hover:bg-[#EFE8CE] flex items-center justify-center text-[#104B40] transition-colors shrink-0 cursor-pointer border border-[#C5A059]/35"
              aria-label="رجوع"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold font-cairo text-[#172A28] truncate">
                {viewMode === 'index'
                  ? `فهرس الأذكار الكاملة والسبحة (${FULL_AZKAR_ITEMS.length} ذكر)`
                  : detailTab === 'tasbih'
                  ? 'السبحة الإلكترونية التفاعلية'
                  : AZKAR_CATEGORIES.find((c) => c.id === activeCat)?.label || 'الأذكار'}
              </h2>
              <p className="text-[11px] text-gray-500 truncate">
                {viewMode === 'index'
                  ? 'فهرس رأسي منظم لجميع أبواب حصن المسلم والسبحة الإلكترونية'
                  : 'صفحة مستقلة للتفاصيل • اضغط للعودة إلى فهرس الأذكار'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {viewMode === 'detail' && (
              <button
                onClick={() => {
                  soundService.stopAudio();
                  setPlayingTrack(null);
                  setViewMode('index');
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#104B40] text-white text-xs font-bold cursor-pointer"
              >
                <span>عودة للفهرس</span>
              </button>
            )}
            <button
              onClick={() => setDrawerOpen(true)}
              className="moazen-widget flex items-center gap-1.5 px-3 py-2 rounded-xl text-[#172A28] border border-gray-200 transition-colors cursor-pointer"
              aria-label="فهرس الأذكار"
            >
              <Menu className="w-4 h-4 text-[#C5A059]" />
              <span className="text-xs font-bold">الأقسام</span>
            </button>
          </div>
        </div>
      </div>

      {/* Category Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end animate-fadeIn">
          <div className="w-full max-w-sm bg-white h-full flex flex-col shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-white">
              <div className="flex items-center gap-2">
                <Menu className="w-5 h-5 text-[#C5A059]" />
                <h3 className="font-bold text-base text-[#172A28]">فهرس أقسام الأذكار (حصن المسلم)</h3>
              </div>
              <button
                onClick={() => setDrawerOpen(false)}
                className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-600 hover:bg-gray-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {AZKAR_CATEGORIES.map((cat, idx) => {
                const count = azkar.filter((item) => item.category === cat.id).length;
                const isSelected = activeCat === cat.id && detailTab === 'azkar' && viewMode === 'detail';
                return (
                  <button
                    key={cat.id}
                    onClick={() => {
                      setDetailTab('azkar');
                      setActiveCat(cat.id);
                      setViewMode('detail');
                      setDrawerOpen(false);
                    }}
                    className={`w-full text-right p-3.5 rounded-2xl border transition-all flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'bg-[#C5A059]/10 border-[#C5A059] text-[#172A28]'
                        : 'bg-white border-gray-100 hover:bg-gray-50 text-[#172A28]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold ${
                          isSelected ? 'bg-[#C5A059] text-white' : 'bg-[#F7F6F2] text-gray-600'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="font-bold text-xs">{cat.label}</span>
                    </div>
                    <span className="text-xs font-bold text-[#C5A059] bg-[#F7F6F2] px-2.5 py-1 rounded-full">
                      {count} ذكر
                    </span>
                  </button>
                );
              })}

              <button
                onClick={() => {
                  setDetailTab('tasbih');
                  setViewMode('detail');
                  setDrawerOpen(false);
                }}
                className="w-full text-right p-3.5 rounded-2xl border border-[#C5A059] bg-amber-50/60 hover:bg-amber-100/60 text-[#172A28] transition-all flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-lg bg-[#104B40] text-[#C5A059] flex items-center justify-center text-xs font-bold">
                    13
                  </span>
                  <span className="font-bold text-xs">السبحة الإلكترونية التفاعلية</span>
                </div>
                <span className="text-xs font-bold text-[#104B40] bg-white px-2.5 py-1 rounded-full">
                  تسبيح
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      {viewMode === 'index' ? (
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-2.5 pb-24 max-w-2xl mx-auto w-full">
          <div className="moazen-widget rounded-2xl p-3.5 border border-[#C5A059]/35 shadow-xs flex items-center justify-between">
            <div>
              <h3 className="text-sm font-black text-[#104B40] font-cairo">فهرس أبواب الأذكار والسبحة</h3>
              <p className="text-[11px] text-[#4B5B58] mt-0.5">
                اختر أي باب من الفهرس الرأسي أو استمع لمعاينة أذكار الصباح والمساء مباشرة
              </p>
            </div>
            <button
              onClick={() => {
                setDetailTab('tasbih');
                setViewMode('detail');
              }}
              className="px-3 py-2 rounded-xl bg-[#104B40] hover:bg-[#0B3D35] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C5A059]" />
              <span>السبحة</span>
            </button>
          </div>

          <div className="moazen-widget rounded-2xl p-3 border border-[#C5A059]/45 shadow-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[#104B40] flex items-center gap-1.5">
                <Volume2 className="w-4 h-4 text-[#9A7732]" />
                <span>معاينة التلاوة الصوتية لأذكار الصباح والمساء</span>
              </span>
              {playingTrack && (
                <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100/80 px-2 py-0.5 rounded-full animate-pulse">
                  يعمل الآن
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => toggleAudioTrack('/audio/azkar_sabah.mp3')}
                className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  playingTrack === '/audio/azkar_sabah.mp3'
                    ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                    : 'moazen-widget-sub text-[#104B40] border-[#C5A059]/40 hover:border-[#104B40]'
                }`}
              >
                {playingTrack === '/audio/azkar_sabah.mp3' ? (
                  <>
                    <VolumeX className="w-4 h-4" />
                    <span>إيقاف الصباح</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4 text-[#9A7732]" />
                    <span>سماع أذكار الصباح</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  toggleAudioTrack(
                    '/audio/azkar_massa.mp3',
                    'azkar_evening',
                    eveningAzkar.volumePercent ?? 100
                  )
                }
                className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  playingTrack === '/audio/azkar_massa.mp3'
                    ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                    : 'moazen-widget-sub text-[#104B40] border-[#C5A059]/40 hover:border-[#104B40]'
                }`}
              >
                {playingTrack === '/audio/azkar_massa.mp3' ? (
                  <>
                    <VolumeX className="w-4 h-4" />
                    <span>إيقاف المساء</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4 text-[#9A7732]" />
                    <span>سماع أذكار المساء</span>
                  </>
                )}
              </button>
            </div>

            {/* Evening Azkar Reminder Quick Control */}
            <div className="pt-2.5 border-t border-[#C5A059]/25 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-xs font-black text-[#104B40] block">
                    التحكم في أذكار المساء
                  </span>
                  <span className="text-[10.5px] text-[#4B5B58] block">
                    تفعيل وضبط موعد وصوت إشعار أذكار المساء يومياً
                  </span>
                </div>
                <input
                  type="checkbox"
                  aria-label="تفعيل إشعار أذكار المساء اليومي"
                  checked={eveningAzkar.enabled}
                  onChange={(e) =>
                    updateEveningAzkarSetting({ enabled: e.target.checked })
                  }
                  className="w-5 h-5 accent-[#104B40] rounded cursor-pointer shrink-0"
                />
              </div>

              {eveningAzkar.enabled && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="azkar-evening-time"
                      className="text-[11px] font-bold text-[#172A28]"
                    >
                      موعد أذكار المساء:
                    </label>
                    <input
                      id="azkar-evening-time"
                      type="time"
                      dir="ltr"
                      value={eveningAzkar.startTime || '21:00'}
                      onChange={(e) =>
                        updateEveningAzkarSetting({
                          startTime: e.target.value || '21:00',
                        })
                      }
                      className="bg-white border border-[#C5A059]/60 rounded-lg px-2 py-1 text-xs font-bold text-[#104B40]"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#374B47]">
                      مستوى صوت المساء: {eveningAzkar.volumePercent ?? 100}%
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      disabled={Boolean(eveningAzkar.notificationOnly)}
                      value={eveningAzkar.volumePercent ?? 100}
                      onChange={(e) =>
                        updateEveningAzkarSetting({
                          volumePercent: Number(e.target.value),
                        })
                      }
                      className="w-40 accent-[#104B40] cursor-pointer disabled:opacity-45"
                    />
                  </div>

                  <label className="flex items-center justify-between gap-2 cursor-pointer">
                    <span className="text-[10.5px] font-bold text-[#4B5B58]">
                      إشعار صامت فقط لأذكار المساء (بدون صوت)
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(eveningAzkar.notificationOnly)}
                      onChange={(e) =>
                        updateEveningAzkarSetting({
                          notificationOnly: e.target.checked,
                          autoPlaySound: !e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-[#104B40] cursor-pointer"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Dedicated Friday Quranic Reminder: Surah Al-Kahf Verses 1-3 */}
          <div className="moazen-widget rounded-2xl p-3.5 border border-[#C5A059]/60 shadow-xs space-y-2.5 bg-gradient-to-b from-[#FFFDF7] to-[#FAF4E4]/65">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs sm:text-sm font-black text-[#104B40] font-cairo">
                    سورة الكهف – الآيات ١ إلى ٣
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#104B40]/10 text-[#104B40]">
                    كل جمعة • دون إنترنت
                  </span>
                </div>
                <p className="text-[11px] text-[#4B5B58] mt-0.5">
                  تذكير أسبوعي كل يوم جمعة بتلاوة أول ثلاث آيات من سورة الكهف
                </p>
              </div>
              <input
                type="checkbox"
                aria-label="تفعيل تنبيه سورة الكهف – الآيات ١ إلى ٣ كل جمعة"
                checked={fridayKahf.enabled !== false}
                onChange={(e) => updateFridayKahfSetting({ enabled: e.target.checked })}
                className="w-5 h-5 accent-[#104B40] rounded cursor-pointer shrink-0 mt-0.5"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#C5A059]/25">
              <div className="flex items-center gap-2">
                <label className="text-[11px] font-bold text-[#172A28]" htmlFor="azkar-kahf-time">
                  موعد التذكير يوم الجمعة:
                </label>
                <input
                  id="azkar-kahf-time"
                  type="time"
                  value={fridayKahf.time || '10:00'}
                  disabled={!fridayKahf.enabled}
                  onChange={(e) =>
                    updateFridayKahfSetting({ time: e.target.value || '10:00' })
                  }
                  className="bg-white border border-[#C5A059]/60 rounded-lg px-2 py-1 text-xs font-bold text-[#104B40] disabled:opacity-50"
                />
              </div>

              <button
                type="button"
                onClick={() =>
                  toggleAudioTrack(
                    KAHF_FRIDAY_AUDIO_PATH,
                    'friday_kahf',
                    fridayKahf.volumePercent ?? 90
                  )
                }
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all shrink-0 ${
                  playingTrack === KAHF_FRIDAY_AUDIO_PATH
                    ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                    : 'bg-[#104B40] hover:bg-[#0B3D35] text-white border-[#104B40]'
                }`}
              >
                {playingTrack === KAHF_FRIDAY_AUDIO_PATH ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5" />
                    <span>إيقاف المعاينة</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-[#E8CF8A]" />
                    <span>معاينة التلاوة</span>
                  </>
                )}
              </button>
            </div>

            {fridayKahf.enabled && (
              <div className="space-y-2 pt-1.5 border-t border-[#C5A059]/20">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#374B47]">
                    مستوى الصوت: {fridayKahf.volumePercent ?? 90}%
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    disabled={Boolean(fridayKahf.notificationOnly)}
                    value={fridayKahf.volumePercent ?? 90}
                    onChange={(e) =>
                      updateFridayKahfSetting({ volumePercent: Number(e.target.value) })
                    }
                    className="w-40 accent-[#104B40] cursor-pointer disabled:opacity-45"
                  />
                </div>
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-[10.5px] font-bold text-[#4B5B58]">
                    إشعار صامت فقط يوم الجمعة (بدون صوت)
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(fridayKahf.notificationOnly)}
                    onChange={(e) =>
                      updateFridayKahfSetting({ notificationOnly: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#104B40] cursor-pointer"
                  />
                </label>
              </div>
            )}
          </div>

          {AZKAR_CATEGORIES.map((cat, idx) => {
            const catItems = azkar.filter((item) => item.category === cat.id);
            const completedCount = catItems.filter((item) => item.currentCount >= item.count).length;
            const allDone = catItems.length > 0 && completedCount === catItems.length;

            return (
              <button
                key={cat.id}
                onClick={() => {
                  setDetailTab('azkar');
                  setActiveCat(cat.id);
                  setViewMode('detail');
                }}
                className={`moazen-widget w-full text-right p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer shadow-xs group ${
                  allDone
                    ? 'border-emerald-500'
                    : 'border-[#C5A059]/35 hover:border-[#C5A059]'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl font-bold text-sm flex items-center justify-center shrink-0 shadow-xs ${
                      allDone ? 'bg-emerald-600 text-white' : 'bg-[#104B40] text-[#C5A059]'
                    }`}
                  >
                    {idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-[#172A28] group-hover:text-[#104B40] transition-colors">
                        {cat.label}
                      </h4>
                      {completedCount > 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                          أنجزت {completedCount}/{catItems.length}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-1">{cat.desc}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#C5A059]/15 text-[#9A7732]">
                    {catItems.length} ذكر
                  </span>
                  <ChevronLeft className="w-4 h-4 text-gray-400 group-hover:text-[#104B40] transition-colors" />
                </div>
              </button>
            );
          })}

          <button
            onClick={() => {
              setDetailTab('tasbih');
              setViewMode('detail');
            }}
            className="moazen-widget w-full text-right p-4 rounded-2xl border border-[#C5A059]/60 shadow-xs transition-all flex items-center justify-between gap-3 cursor-pointer group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#C5A059] text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-xs">
                13
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-[#172A28] group-hover:text-[#104B40] transition-colors">
                  السبحة الإلكترونية التفاعلية
                </h4>
                <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-1">
                  عداد تسبيح ذكي مع اختيار صيغة الذكر والهدف اليومي والاحتفال عند الإنجاز
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#104B40] text-[#C5A059]">
                تسبيح حر
              </span>
              <ChevronLeft className="w-4 h-4 text-gray-400 group-hover:text-[#104B40] transition-colors" />
            </div>
          </button>
        </div>
      ) : detailTab === 'azkar' ? (
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-3 pb-24 max-w-2xl mx-auto w-full">
          <div className="moazen-widget rounded-2xl p-3.5 shadow-xs border border-gray-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  soundService.stopAudio();
                  setPlayingTrack(null);
                  setViewMode('index');
                }}
                className="moazen-widget flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[#104B40] font-bold cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>فهرس الأذكار</span>
              </button>
              <span className="font-bold text-[#172A28]">
                {AZKAR_CATEGORIES.find((c) => c.id === activeCat)?.label}:
              </span>
              <span className="text-gray-500">
                أتممت{' '}
                <strong className="text-emerald-700">
                  {categoryItems.filter((item) => item.currentCount >= item.count).length}
                </strong>{' '}
                من {categoryItems.length}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {(activeCat === 'sabah' || activeCat === 'masaa') && (
                <button
                  onClick={toggleCategoryAudio}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer transition-all ${
                    playingTrack
                      ? 'bg-red-500 text-white'
                      : 'bg-[#F7F6F2] text-[#172A28] border border-gray-200 hover:bg-gray-200'
                  }`}
                >
                  {playingTrack ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5" />
                      <span>إيقاف الصوت</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-[#C5A059]" />
                      <span>استماع صوتي</span>
                    </>
                  )}
                </button>
              )}
              <button
                onClick={resetCategoryCounts}
                className="moazen-widget flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-gray-600 hover:text-red-600 cursor-pointer font-bold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>تصفير</span>
              </button>
            </div>
          </div>

          {categoryItems.map((item) => {
            const isCompleted = item.currentCount >= item.count;
            const progressPct = Math.round((item.currentCount / item.count) * 100);

            return (
              <div
                key={item.id}
                className={`moazen-widget p-5 rounded-2xl border transition-all shadow-xs ${
                  isCompleted ? 'border-emerald-500' : 'border-[#C5A059]/35'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#C5A059]/15 text-[#9A7732]">
                    {AZKAR_CATEGORIES.find((c) => c.id === item.category)?.label}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => shareZikrCard(item)}
                      className="flex items-center gap-1 px-2 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#9A7732] text-[10px] font-bold transition-colors cursor-pointer"
                      title="مشاركة كبطاقة مصورة (5 خلفيات بدون إنترنت)"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>بطاقة</span>
                    </button>
                    <button
                      onClick={() => copyZikr(item)}
                      className="moazen-widget p-1.5 rounded-xl text-gray-600 transition-colors cursor-pointer"
                      title="نسخ الذكر"
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      onClick={() => shareZikrText(item)}
                      className="moazen-widget p-1.5 rounded-xl text-gray-600 transition-colors cursor-pointer"
                      title="مشاركة الذكر"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-lg font-amiri leading-loose text-[#172A28] text-right font-bold break-words">
                  {item.text}
                </p>

                {item.fadl && (
                  <div className="moazen-widget mt-3 text-xs text-gray-700 p-3 rounded-xl leading-relaxed text-right border border-gray-100">
                    <span className="font-bold text-[#9A7732]">الفضل والثواب:</span> {item.fadl}
                  </div>
                )}

                <div className="mt-3 flex items-center justify-between pt-3 border-t border-gray-100">
                  <span className="text-[11px] text-gray-500 font-bold">{item.source}</span>
                  <button
                    onClick={() => incrementZikr(item.id, item.count)}
                    disabled={isCompleted}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-xs transition-all cursor-pointer shadow-xs ${
                      isCompleted
                        ? 'bg-emerald-600 text-white cursor-default'
                        : 'bg-[#C5A059] hover:bg-[#B08D46] text-white active:scale-95'
                    }`}
                  >
                    {isCompleted ? (
                      <>
                        <CircleCheck className="w-4 h-4" />
                        <span>اكتمل الذكر</span>
                      </>
                    ) : (
                      <>
                        <span>كرر {item.count - item.currentCount} مرة</span>
                        <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center font-sans text-xs">
                          {item.currentCount}/{item.count}
                        </span>
                      </>
                    )}
                  </button>
                </div>

                <div className="w-full bg-gray-100 h-1.5 rounded-full overflow-hidden mt-3">
                  <div
                    className="bg-[#C5A059] h-full transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-between p-4 overflow-y-auto max-w-2xl mx-auto w-full space-y-4">
          <div className="moazen-widget rounded-2xl p-4 shadow-xs border border-gray-100 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#172A28] block text-right">
                اختر الذكر والتسبيح:
              </label>
              <button
                onClick={() => setViewMode('index')}
                className="moazen-widget flex items-center gap-1 px-2.5 py-1 rounded-xl text-[#104B40] text-xs font-bold cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>العودة إلى فهرس الأذكار</span>
              </button>
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {TASBIH_DHIKR_OPTIONS.map((opt, idx) => (
                <button
                  key={opt.phrase}
                  onClick={() => {
                    setSelectedTasbihIdx(idx);
                    setTasbihCount(0);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border ${
                    selectedTasbihIdx === idx
                      ? 'bg-[#C5A059] text-white border-[#C5A059]'
                      : 'bg-[#F7F6F2] border-gray-200 text-[#172A28] hover:bg-gray-200'
                  }`}
                >
                  {opt.phrase}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-center gap-2 pt-1 text-xs">
              <span className="text-gray-500 font-medium">الهدف:</span>
              {[33, 100, 0].map((goal) => (
                <button
                  key={goal}
                  onClick={() => setTasbihGoal(goal)}
                  className={`px-3 py-1 rounded-full font-bold cursor-pointer transition-all ${
                    tasbihGoal === goal
                      ? 'bg-[#172A28] text-white'
                      : 'bg-[#F7F6F2] text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {goal === 0 ? 'مفتوح' : `${goal} مرة`}
                </button>
              ))}
            </div>
          </div>

          <div className="moazen-widget rounded-2xl p-6 shadow-xs border border-gray-100 flex flex-col items-center justify-center my-auto">
            <div className="relative w-64 h-64 flex items-center justify-center">
              <div
                className="absolute inset-0 transition-transform duration-300 ease-out"
                style={{ transform: `rotate(${beadRotation}deg)` }}
              >
                <svg viewBox="0 0 200 200" className="w-full h-full">
                  {Array.from({ length: 24 }).map((_, i) => {
                    const angleRad = ((i * 360) / 24) * (Math.PI / 180);
                    const cx = 100 + 82 * Math.cos(angleRad);
                    const cy = 100 + 82 * Math.sin(angleRad);
                    return (
                      <circle
                        key={i}
                        cx={cx}
                        cy={cy}
                        r={i === 0 ? '7.5' : '6'}
                        fill={i === 0 ? '#C5A059' : '#172A28'}
                      />
                    );
                  })}
                </svg>
              </div>

              <button
                onClick={handleTasbihTap}
                className="relative z-10 w-44 h-44 rounded-full bg-white text-[#172A28] shadow-xl flex flex-col items-center justify-center p-3 active:scale-95 transition-transform border-4 border-[#C5A059] cursor-pointer select-none"
              >
                <span className="text-xs text-[#9A7732] font-bold mb-1 font-amiri">
                  {currentDhikrOption.phrase}
                </span>
                <span className="text-4xl font-black font-sans tracking-tight text-[#172A28]">
                  {tasbihCount}
                </span>
                {tasbihGoal > 0 && (
                  <span className="text-[10px] text-gray-400 mt-1 font-sans">
                    الهدف: {tasbihGoal}
                  </span>
                )}
                <span className="text-[10px] text-[#C5A059] mt-2 font-bold flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  اضغط للتسبيح
                </span>
              </button>
            </div>
            <p className="text-xs text-gray-500 font-medium text-center mt-3 max-w-xs leading-relaxed">
              {currentDhikrOption.meaning}
            </p>
          </div>

          <div className="moazen-widget rounded-2xl p-3.5 shadow-xs border border-gray-100 flex items-center justify-between">
            <button
              onClick={resetTasbihCount}
              className="flex items-center gap-1 text-xs text-gray-600 hover:text-red-600 transition-colors cursor-pointer font-bold"
            >
              <RotateCcw className="w-4 h-4" />
              <span>تصفير العداد</span>
            </button>
            <span className="text-xs font-bold text-[#C5A059]">
              تسبيحات الجلسة: {tasbihCount}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
