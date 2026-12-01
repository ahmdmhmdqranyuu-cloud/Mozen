import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  Search,
  ChevronRight,
  ChevronLeft,
  Check,
  Copy,
  Share2,
  Image,
  VolumeX,
  Volume2,
  Pause,
  Play,
} from 'lucide-react';
import { NAMES_OF_ALLAH, NameOfAllahItem } from '../../data/namesOfAllahData';
import {
  floatingDiskPlayerService,
  FloatingDiskPlayerState,
} from '../../utils/floatingDiskPlayerService';
import { shareIslamicText, shareOrDownloadAsImageCard } from '../../utils/shareContent';

interface NamesOfAllahModalProps {
  isOpen: boolean;
  onClose: () => void;
  language?: string;
}

export const NamesOfAllahModal: React.FC<NamesOfAllahModalProps> = ({
  isOpen,
  onClose,
  language = 'ar',
}) => {
  const isRtl = language === 'ar' || language === 'ur';
  const isEn = !isRtl;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedName, setSelectedName] = useState<NameOfAllahItem | null>(null);
  const [copiedNumber, setCopiedNumber] = useState<number | null>(null);
  const [showVolumePanel, setShowVolumePanel] = useState(false);
  const [diskState, setDiskState] = useState<FloatingDiskPlayerState>(() =>
    floatingDiskPlayerService.getState()
  );

  useEffect(() => floatingDiskPlayerService.subscribe(setDiskState), []);

  useEffect(() => {
    if (!isOpen || !selectedName) return;
    const handleBack = (e: Event) => {
      e.preventDefault();
      setSelectedName(null);
    };
    window.addEventListener('moazenBackRequested', handleBack);
    return () => window.removeEventListener('moazenBackRequested', handleBack);
  }, [isOpen, selectedName]);

  const isAsmaaTrack = diskState.track?.type === 'asmaa_allah';
  const isPlaying = isAsmaaTrack && diskState.isPlaying;
  const isPaused = isAsmaaTrack && !diskState.isPlaying && diskState.currentTime > 0;
  const totalDuration = isAsmaaTrack && diskState.duration > 0 ? diskState.duration : 205.4;
  const currentTime = isAsmaaTrack ? diskState.currentTime : 0;

  const formatTime = (secs: number) => {
    if (isNaN(secs) || secs < 0) return '00:00';
    const mins = Math.floor(secs / 60);
    const rem = Math.floor(secs % 60);
    return `${mins.toString().padStart(2, '0')}:${rem.toString().padStart(2, '0')}`;
  };

  const filteredNames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return NAMES_OF_ALLAH;
    return NAMES_OF_ALLAH.filter(
      (item) =>
        item.name.includes(q) ||
        item.meaning.toLowerCase().includes(q) ||
        item.transliteration.toLowerCase().includes(q) ||
        String(item.number) === q ||
        (item.quranReference && item.quranReference.toLowerCase().includes(q))
    );
  }, [searchQuery]);

  if (!isOpen) return null;

  const handleCopy = (item: NameOfAllahItem) => {
    navigator.clipboard?.writeText(
      isEn
        ? `99 Names of Allah (${item.number}/99):\n【${item.name} — ${item.transliteration}】\n${item.meaning}\n— Rafeeq Al-Muslim`
        : `من أسماء الله الحسنى (${item.number}/99):\n【${item.name}】\nالمعنى: ${item.meaning}\n${
            item.quranReference ? `الشاهد القرآني: ${item.quranReference}\n` : ''
          }— تطبيق رفيق المسلم`
    );
    setCopiedNumber(item.number);
    setTimeout(() => setCopiedNumber(null), 2000);
  };

  const handleShare = async (item: NameOfAllahItem) => {
    await shareIslamicText({
      title: isEn
        ? `Names of Allah: 【${item.name} • ${item.transliteration}】`
        : `من أسماء الله الحسنى: 【${item.name}】`,
      body: item.meaning,
      source: item.quranReference || 'ولله الأسماء الحسنى فادعوه بها',
    });
  };

  const handleShareCard = async (item: NameOfAllahItem) => {
    await shareOrDownloadAsImageCard({
      categoryBadge: isEn
        ? `99 Names of Allah (${item.number}/99)`
        : `أسماء الله الحسنى (${item.number}/99)`,
      title: `【 ${item.name} 】 ${item.transliteration}`,
      mainText: item.meaning,
      referenceText:
        item.quranReference || '﴿وَلِلَّهِ الْأَسْمَاءُ الْحُسْنَىٰ فَادْعُوهُ بِهَا﴾',
    });
  };

  const selectedIndex = selectedName
    ? filteredNames.findIndex((item) => item.number === selectedName.number)
    : -1;
  const BackArrowIcon = isRtl ? ArrowRight : ArrowLeft;
  const progressPercent =
    totalDuration > 0 ? Math.min(100, Math.round((currentTime / totalDuration) * 100)) : 0;

  return (
    <div
      className="fixed inset-0 z-50 muslim-plus-canvas flex flex-col overflow-hidden select-none"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div className="bg-[#F6EEDC]/95 backdrop-blur-xs text-[#172A28] px-4 pt-4 pb-3 shadow-xs border-b border-[#D6C18D] shrink-0">
        <div className="flex items-center justify-between gap-2 max-w-2xl mx-auto w-full">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (selectedName) setSelectedName(null);
                else onClose();
              }}
              className="w-9 h-9 rounded-full bg-white/90 border border-[#D6C18D] hover:brightness-95 flex items-center justify-center text-[#104B40] transition-colors shrink-0 cursor-pointer"
              aria-label={isEn ? 'Back' : 'رجوع'}
            >
              <BackArrowIcon className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold font-cairo text-[#104B40] truncate">
                {selectedName
                  ? isEn
                    ? `${selectedName.transliteration} (${selectedName.name})`
                    : `اسم الله: 【${selectedName.name}】`
                  : isEn
                  ? '99 Names of Allah'
                  : 'أسماء الله الحسنى (99)'}
              </h2>
              <p className="text-[11px] text-[#4B5B58] truncate">
                {selectedName
                  ? isEn
                    ? `Name #${selectedName.number} of 99 • Tap back for grid`
                    : `الاسم رقم ${selectedName.number} من 99 • اضغط للعودة للشبكة`
                  : isEn
                  ? 'Direct 99 Names Grid • Tap any card for full meaning'
                  : 'شبكة الأسماء الحسنى مباشرة • اضغط على أي اسم لعرض معناه'}
              </p>
            </div>
          </div>

          {selectedName && (
            <button
              type="button"
              onClick={() => setSelectedName(null)}
              className="px-3 py-1.5 rounded-xl bg-[#104B40] text-white text-xs font-bold cursor-pointer shrink-0"
            >
              {isEn ? 'All 99' : 'الشبكة'}
            </button>
          )}
        </div>

        {!selectedName && (
          <div className="max-w-2xl mx-auto w-full mt-2.5">
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isEn
                    ? 'Search by name, transliteration, number or meaning...'
                    : 'ابحث بالاسم أو المعنى أو الرقم...'
                }
                className={`moazen-widget w-full border border-[#D6C18D] rounded-xl py-2 ${
                  isRtl ? 'pr-9 pl-3' : 'pl-9 pr-3'
                } text-xs text-[#172A28] placeholder-[#4B5B58]/70 focus:outline-none focus:border-[#C5A059]`}
              />
              <Search
                className={`w-4 h-4 text-[#9A7732] absolute ${
                  isRtl ? 'right-3' : 'left-3'
                } top-1/2 -translate-y-1/2`}
              />
            </div>
          </div>
        )}
      </div>

      {selectedName ? (
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 pb-24 max-w-2xl mx-auto w-full space-y-3.5">
          <div className="moazen-widget rounded-2xl p-2.5 border border-[#D6C18D] shadow-xs flex items-center justify-between">
            <button
              type="button"
              onClick={() => setSelectedName(null)}
              className="moazen-widget-sub flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[#104B40] text-xs font-bold border border-[#D6C18D] cursor-pointer"
            >
              {isRtl ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
              <span>{isEn ? 'Back to 99 Names Grid' : 'العودة إلى شبكة الأسماء (99)'}</span>
            </button>
            <span className="text-xs font-bold text-[#9A7732] bg-[#C5A059]/15 px-3 py-1 rounded-full">
              {isEn ? `${selectedName.number} of 99` : `الاسم ${selectedName.number} من 99`}
            </span>
          </div>

          <div className="moazen-widget rounded-3xl p-5 shadow-sm border border-[#D6C18D] space-y-4">
            <div className="moazen-widget-sub text-center py-6 rounded-2xl border border-[#C5A059]/40">
              <h2 className="text-4xl sm:text-5xl font-bold font-amiri text-[#104B40] mb-1.5">
                {selectedName.name}
              </h2>
              <p className="text-xs font-bold text-[#9A7732] mb-1">
                {selectedName.transliteration}
              </p>
              <span className="text-[11px] text-[#4B5B58] font-semibold">
                {isEn ? 'Glory be to Allah' : 'جل جلاله وتقدست أسماؤه'}
              </span>
            </div>

            <div className="moazen-widget-sub rounded-2xl p-4 border border-[#D6C18D]">
              <h4 className="text-xs font-bold text-[#9A7732] mb-1.5">
                {isEn ? 'Meaning & Significance' : 'المعنى والبيان'}
              </h4>
              <p className="text-sm sm:text-base font-medium text-[#172A28] leading-relaxed">
                {selectedName.meaning}
              </p>
              {selectedName.quranReference && (
                <p className="text-xs font-semibold text-[#104B40] mt-2.5 pt-2 border-t border-[#D6C18D]/50">
                  {selectedName.quranReference}
                </p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleCopy(selectedName)}
                className="moazen-widget-sub py-2.5 rounded-xl border border-[#D6C18D] text-[#104B40] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedNumber === selectedName.number ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>
                  {copiedNumber === selectedName.number
                    ? isEn
                      ? 'Copied'
                      : 'تم النسخ'
                    : isEn
                    ? 'Copy'
                    : 'نسخ'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleShare(selectedName)}
                className="py-2.5 rounded-xl bg-[#104B40] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{isEn ? 'Share' : 'مشاركة'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleShareCard(selectedName)}
                className="py-2.5 rounded-xl bg-[#C5A059] text-[#0E2B22] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Image className="w-3.5 h-3.5" />
                <span>{isEn ? 'Card' : 'بطاقة'}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5 pb-2">
            <button
              type="button"
              disabled={selectedIndex <= 0}
              onClick={() =>
                selectedIndex > 0 && setSelectedName(filteredNames[selectedIndex - 1])
              }
              className="moazen-widget flex-1 py-2.5 px-3 rounded-xl border border-[#D6C18D] disabled:opacity-40 text-xs font-bold text-[#104B40] cursor-pointer"
            >
              {isEn ? 'Previous' : 'الاسم السابق'}
            </button>
            <button
              type="button"
              disabled={selectedIndex < 0 || selectedIndex >= filteredNames.length - 1}
              onClick={() =>
                selectedIndex >= 0 &&
                selectedIndex < filteredNames.length - 1 &&
                setSelectedName(filteredNames[selectedIndex + 1])
              }
              className="flex-1 py-2.5 px-3 rounded-xl bg-[#104B40] disabled:opacity-40 text-xs font-bold text-white cursor-pointer"
            >
              {isEn ? 'Next' : 'الاسم التالي'}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 max-w-2xl mx-auto w-full space-y-2.5">
          <div className="moazen-widget rounded-2xl p-2.5 border border-[#D6C18D] text-center">
            <p className="text-xs font-bold font-amiri text-[#104B40]">
              قال رسول الله ﷺ: «إِنَّ لِلَّهِ تِسْعَةً وَتِسْعِينَ اسْمًا مِائَةً إِلَّا وَاحِدًا، مَنْ أَحْصَاهَا دَخَلَ الْجَنَّةَ»
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pb-24">
            {filteredNames.map((item) => (
              <button
                key={item.number}
                type="button"
                onClick={() => setSelectedName(item)}
                className="moazen-widget p-3 rounded-2xl border border-[#D6C18D] shadow-xs hover:border-[#C5A059] active:scale-[0.98] transition-all flex flex-col justify-between text-center cursor-pointer group min-h-[106px]"
              >
                <div className="flex items-center justify-between w-full">
                  <span className="text-[10px] font-black text-[#104B40] bg-[#C5A059]/20 px-2 py-0.5 rounded-md font-sans border border-[#C5A059]/30">
                    {item.number}
                  </span>
                  <span className="text-[10px] font-semibold text-[#9A7732] truncate max-w-[68%]">
                    {item.transliteration}
                  </span>
                </div>
                <div className="my-1.5 text-center">
                  <h3 className="text-xl font-bold font-amiri text-[#104B40] group-hover:text-[#9A7732] transition-colors">
                    {item.name}
                  </h3>
                </div>
                <p className="text-[10.5px] text-[#4B5B58] line-clamp-2 leading-snug text-center">
                  {item.meaning}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      <div
        className={`absolute bottom-4 ${isRtl ? 'left-4' : 'right-4'} z-30 flex flex-col ${
          isRtl ? 'items-start' : 'items-end'
        } gap-2 pointer-events-none`}
      >
        {showVolumePanel && (
          <div className="pointer-events-auto moazen-widget rounded-2xl border border-[#C5A059]/75 px-3 py-2 shadow-[0_8px_24px_rgba(16,75,64,0.2)] flex items-center gap-2.5 bg-[#FBF6E9]/98 backdrop-blur-sm">
            <button
              type="button"
              onClick={() =>
                floatingDiskPlayerService.setVolume(diskState.volume > 0 ? 0 : 1)
              }
              className="w-7 h-7 rounded-full bg-[#104B40]/10 hover:bg-[#104B40]/20 text-[#104B40] flex items-center justify-center cursor-pointer"
              aria-label={isEn ? 'Mute or unmute' : 'كتم أو إلغاء كتم الصوت'}
            >
              {diskState.volume === 0 ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round((diskState.volume ?? 1) * 100)}
              onChange={(e) =>
                floatingDiskPlayerService.setVolume(Number(e.target.value) / 100)
              }
              aria-label={isEn ? 'Volume' : 'مستوى الصوت'}
              className="w-24 accent-[#104B40] cursor-pointer h-1.5"
            />
            <span className="text-[10px] font-bold text-[#9A7732] tabular-nums w-8 text-center">
              {Math.round((diskState.volume ?? 1) * 100)}%
            </span>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-[#F8F1DF]/95 backdrop-blur-sm border border-[#C5A059]/85 p-1 shadow-[0_8px_24px_rgba(16,75,64,0.22)]">
          <button
            type="button"
            onClick={() => {
              if (isPlaying) floatingDiskPlayerService.pause();
              else if (isPaused) floatingDiskPlayerService.resume();
              else floatingDiskPlayerService.playAsmaaAllah();
            }}
            className="w-10 h-10 rounded-full bg-gradient-to-br from-[#104B40] to-[#0D3D34] hover:brightness-110 text-white flex items-center justify-center shadow-sm active:scale-95 transition-all cursor-pointer relative"
            aria-label={
              isPlaying
                ? isEn
                  ? 'Pause 99 Names audio'
                  : 'إيقاف مؤقت لأسماء الله الحسنى'
                : isEn
                ? 'Play 99 Names audio'
                : 'تشغيل أسماء الله الحسنى'
            }
            title={
              isEn
                ? `99 Names Audio (${formatTime(currentTime)})`
                : `أسماء الله الحسنى (${formatTime(currentTime)})`
            }
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-white" />
            ) : (
              <Play className="w-4 h-4 fill-white translate-x-[0.5px]" />
            )}
            {isAsmaaTrack && <span className="sr-only" data-progress={progressPercent} />}
          </button>

          <button
            type="button"
            onClick={() => setShowVolumePanel((prev) => !prev)}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              showVolumePanel
                ? 'bg-[#C5A059]/30 text-[#104B40]'
                : 'bg-[#104B40]/8 text-[#104B40] hover:bg-[#104B40]/15'
            }`}
            aria-label={isEn ? 'Audio volume' : 'التحكم في الصوت'}
            title={isEn ? 'Volume control' : 'مستوى الصوت'}
          >
            {diskState.volume === 0 ? (
              <VolumeX className="w-3.5 h-3.5" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
