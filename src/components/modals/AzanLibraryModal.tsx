import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  Search,
  X,
  WifiOff,
  Volume2,
  CheckCircle2,
  Trash2,
  Download,
  RefreshCw,
  Play,
  Pause,
  Square,
  RotateCcw,
  Music,
  Clock,
  HardDrive,
  Check,
  AlertCircle,
} from 'lucide-react';
import {
  AzanCatalogItem,
  AzanLibraryStyle,
  fetchCloudAzanCatalog,
  formatBytesCompact,
  getCachedAzanCatalog,
} from '../../data/azanLibraryCatalog';
import {
  AzanDownloadTaskState,
  azanDownloadManager,
} from '../../utils/azanDownloadManager';
import { soundService } from '../../utils/audioPlayer';

interface AzanLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentDefaultAzan?: string;
  currentFajrAzan?: string;
  onSelectAsDefaultAzan?: (voiceId: string, forFajr: boolean) => void;
}

type StyleFilter = 'all' | AzanLibraryStyle | 'downloaded';

const STYLE_FILTERS: Array<{ id: StyleFilter; label: string }> = [
  { id: 'all', label: 'الكل' },
  { id: 'downloaded', label: 'المُحمّلة فقط' },
  { id: 'haram', label: 'الحرمين' },
  { id: 'fajr', label: 'الفجر' },
  { id: 'schools', label: 'مدارس صوتية' },
  { id: 'rare', label: 'قديم ونادر' },
  { id: 'calm', label: 'هادئة' },
  { id: 'resonant', label: 'جهورية' },
];

export const AzanLibraryModal: React.FC<AzanLibraryModalProps> = ({
  isOpen,
  onClose,
  currentDefaultAzan,
  currentFajrAzan,
  onSelectAsDefaultAzan,
}) => {
  const [catalog, setCatalog] = useState<AzanCatalogItem[]>(() => getCachedAzanCatalog().items);
  const [catalogSource, setCatalogSource] = useState<'cloud' | 'cache' | 'bundled-seed'>('cache');
  const [isRefreshingCatalog, setIsRefreshingCatalog] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<StyleFilter>('all');
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [, setAudioTick] = useState(0);
  const [measuredDurations, setMeasuredDurations] = useState<Record<string, string>>({});
  const [downloadedIds, setDownloadedIds] = useState<Set<string>>(
    () => new Set(azanDownloadManager.getDownloadedList().map((d) => d.id))
  );
  const [taskStates, setTaskStates] = useState<Record<string, AzanDownloadTaskState>>({});
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const catalogRef = useRef<AzanCatalogItem[]>(catalog);
  catalogRef.current = catalog;

  useEffect(() => {
    const unsubAudio = soundService.subscribeState(() => {
      setAudioTick((t) => t + 1);
      if (!soundService.isPlaying() && !soundService.isPaused()) {
        setPreviewingId(null);
      }
    });
    return () => unsubAudio();
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    azanDownloadManager.syncWithAndroidDiskMetadata();
    const dlList = azanDownloadManager.getDownloadedList();
    setDownloadedIds(new Set(dlList.map((d) => d.id)));
    const initialStates: Record<string, AzanDownloadTaskState> = {};
    catalogRef.current.forEach((item) => {
      initialStates[item.id] = azanDownloadManager.getTaskState(item.id);
    });
    setTaskStates(initialStates);

    // Measure actual durations for downloaded tracks cleanly when available
    dlList.forEach((dl) => {
      if (dl.localUrl) {
        soundService.getAudioDurationFormatted(dl.localUrl).then((dur) => {
          if (active && dur && dur !== '--:--') {
            setMeasuredDurations((prev) => ({ ...prev, [dl.id]: dur }));
          }
        });
      }
    });

    void fetchCloudAzanCatalog(false).then((res) => {
      if (!active) return;
      setCatalog(res.items);
      setCatalogSource(res.source);
      const refreshedStates: Record<string, AzanDownloadTaskState> = {};
      res.items.forEach((item) => {
        refreshedStates[item.id] = azanDownloadManager.getTaskState(item.id);
      });
      setTaskStates(refreshedStates);
    });

    const unsub = azanDownloadManager.subscribe(() => {
      if (!active) return;
      const nextDl = azanDownloadManager.getDownloadedList();
      setDownloadedIds(new Set(nextDl.map((d) => d.id)));
      nextDl.forEach((dl) => {
        if (dl.localUrl) {
          soundService.getAudioDurationFormatted(dl.localUrl).then((dur) => {
            if (active && dur && dur !== '--:--') {
              setMeasuredDurations((prev) => ({ ...prev, [dl.id]: dur }));
            }
          });
        }
      });
      const nextStates: Record<string, AzanDownloadTaskState> = {};
      catalogRef.current.forEach((item) => {
        nextStates[item.id] = azanDownloadManager.getTaskState(item.id);
      });
      setTaskStates(nextStates);
    });

    const handleBack = (ev: Event) => {
      ev.preventDefault();
      soundService.stopAudio(true);
      setPreviewingId(null);
      onClose();
    };
    window.addEventListener('moazenBackRequested', handleBack);

    return () => {
      active = false;
      unsub();
      window.removeEventListener('moazenBackRequested', handleBack);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen && previewingId) {
      soundService.stopAudio(true);
      setPreviewingId(null);
    }
  }, [isOpen, previewingId]);

  if (!isOpen) return null;

  const handleRefreshCatalog = async () => {
    setIsRefreshingCatalog(true);
    setStatusMessage(null);
    const res = await fetchCloudAzanCatalog(true);
    setCatalog(res.items);
    setCatalogSource(res.source);
    setIsRefreshingCatalog(false);
    setStatusMessage({
      type: 'ok',
      text:
        res.source === 'cloud'
          ? `تم تحديث الكتالوج السحابي (${res.items.length} أذان متاح)`
          : 'تم تحميل القائمة المحفوظة (تحقق من الاتصال للتحديث السحابي)',
    });
  };

  const handlePlayOrPauseToggle = (item: AzanCatalogItem) => {
    const isSameTrack = soundService.getCurrentVoiceId() === item.id;
    if (isSameTrack && soundService.isPaused(item.id)) {
      soundService.resumeAudio();
      setPreviewingId(item.id);
      return;
    }
    if (isSameTrack && soundService.isPlaying()) {
      soundService.pauseAudio();
      return;
    }

    soundService.stopAudio(true);
    setStatusMessage(null);
    const isDownloaded = downloadedIds.has(item.id);
    setPreviewingId(item.id);

    const onDone = () => {
      setPreviewingId((prev) => (prev === item.id ? null : prev));
    };
    const onErr = () => {
      setPreviewingId((prev) => (prev === item.id ? null : prev));
      setStatusMessage({
        type: 'err',
        text: isDownloaded
          ? 'تعذر تشغيل المقطع المحمّل محلياً'
          : 'تحتاج المعاينة إلى اتصال بالإنترنت أو تحميل الأذان أولاً',
      });
    };

    if (isDownloaded) {
      soundService.playAzan(item.id, item.isFajr, onDone, onErr, 95);
    } else {
      const previewUrl = azanDownloadManager.getPreviewUrl(item);
      soundService.playUrlPreview(previewUrl, item.id, onDone, onErr, 95);
    }
  };

  const handleStopPermanent = () => {
    soundService.stopAudio(true);
    setPreviewingId(null);
  };

  const handleDownload = async (item: AzanCatalogItem) => {
    setStatusMessage(null);
    const result = await azanDownloadManager.downloadAzan(item, (state) => {
      setTaskStates((prev) => ({ ...prev, [item.id]: state }));
    });
    if (result.success) {
      setDownloadedIds(new Set(azanDownloadManager.getDownloadedList().map((d) => d.id)));
      setStatusMessage({
        type: 'ok',
        text: `تم تحميل «${item.titleAr}» والتحقق من سلامته للتشغيل دون إنترنت`,
      });
    } else if (result.error && result.error !== 'تم إيقاف التحميل') {
      setStatusMessage({ type: 'err', text: result.error });
    }
  };

  const handleCancelDownload = (item: AzanCatalogItem) => {
    azanDownloadManager.cancelDownload(item.id);
    setTaskStates((prev) => ({
      ...prev,
      [item.id]: azanDownloadManager.getTaskState(item.id),
    }));
  };

  const handleDelete = async (item: AzanCatalogItem) => {
    if (previewingId === item.id || soundService.getCurrentVoiceId() === item.id) {
      soundService.stopAudio(true);
      setPreviewingId(null);
    }
    await azanDownloadManager.deleteDownloadedAzan(item.id);
    setDownloadedIds(new Set(azanDownloadManager.getDownloadedList().map((d) => d.id)));
    setStatusMessage({
      type: 'ok',
      text: `تم حذف «${item.titleAr}» — يمكنك إعادة تحميله في أي وقت`,
    });
  };

  const filteredItems = catalog.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.titleAr.toLowerCase().includes(q) ||
      item.muezzinAr.toLowerCase().includes(q) ||
      item.schoolAr.toLowerCase().includes(q) ||
      item.locationAr.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (activeFilter === 'all') return true;
    if (activeFilter === 'downloaded') return downloadedIds.has(item.id);
    return item.style === activeFilter;
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-[#FAF4E4] flex flex-col overflow-hidden select-none animate-fadeIn"
      dir="rtl"
    >
      <div className="w-full h-full max-w-2xl mx-auto flex flex-col overflow-hidden bg-[#FAF4E4] relative">
        {/* Header */}
        <div className="bg-gradient-to-b from-[#F4EBD2] to-[#FAF4E4] text-[#172A28] px-4 pt-5 pb-3.5 flex items-center justify-between shadow-sm border-b border-[#D6C18D]/65 shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                soundService.stopAudio(true);
                setPreviewingId(null);
                onClose();
              }}
              className="w-10 h-10 rounded-full bg-[#FFFDF7] hover:bg-[#F3E8CE] border border-[#D6C18D] flex items-center justify-center text-[#104B40] transition-colors cursor-pointer"
              aria-label="رجوع"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-base sm:text-lg font-black font-cairo text-[#104B40]">
                مكتبة الأذانات
              </h2>
              <p className="text-[11px] text-[#4B5B58] font-semibold">
                معاينة وتحميل الأذانات للتشغيل الدائم بدون إنترنت
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] bg-[#C5A059]/20 border border-[#C5A059]/45 text-[#7A5D20] px-2.5 py-1 rounded-lg font-black">
              {downloadedIds.size} محمّل
            </span>
            <button
              type="button"
              onClick={handleRefreshCatalog}
              disabled={isRefreshingCatalog}
              className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-[#104B40] text-white hover:bg-[#0B3D35] transition-colors cursor-pointer"
              title="تحديث القائمة من السحابة"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingCatalog ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>
          </div>
        </div>

        {/* Category filter tabs */}
        <div className="p-3 bg-[#FBF6E8] border-b border-[#D6C18D]/55 shrink-0">
          <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {STYLE_FILTERS.map((filter) => {
              const isSelected = activeFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setActiveFilter(filter.id)}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-[#104B40] text-white border-[#C5A059] shadow-xs'
                      : 'bg-[#FFFDF7] border-[#D6C18D] text-[#172A28] hover:bg-[#F3E8CE]'
                  }`}
                >
                  {filter.id === 'downloaded' && <WifiOff className="w-3 h-3" />}
                  <span>{filter.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Search + cloud source indicator */}
        <div className="px-3 py-2 bg-[#F3E8CE]/55 border-b border-[#D6C18D]/55 flex items-center gap-2 shrink-0">
          <div className="relative flex-1">
            <input
              type="text"
              placeholder="ابحث باسم المؤذن، الحرم، أو المدرسة الصوتية..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-8 py-1.5 bg-[#FFFDF7] border border-[#D6C18D] rounded-lg text-xs text-[#172A28] focus:outline-none focus:ring-1 focus:ring-[#104B40] text-right"
            />
            <Search className="w-3.5 h-3.5 text-[#9A7732] absolute right-2.5 top-2 pointer-events-none" />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-2.5 top-2 text-[#4B5B58] hover:text-[#104B40] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <span className="text-[10px] font-bold text-[#4B5B58] px-2 shrink-0">
            {catalogSource === 'cloud' ? 'كتالوج سحابي محدّث' : 'كتالوج محفوظ'}
          </span>
        </div>

        {statusMessage && (
          <div
            className={`mx-3 mt-2.5 px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 shrink-0 ${
              statusMessage.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            <div className="flex items-center gap-2">
              {statusMessage.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-current opacity-60 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Azan Cards List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5 pb-12">
          {filteredItems.length === 0 ? (
            <div className="py-12 text-center bg-[#FFFDF7] rounded-2xl border border-[#D6C18D]">
              <Music className="w-8 h-8 text-[#C5A059] mx-auto mb-2" />
              <p className="text-xs font-bold text-[#4B5B58]">
                لا توجد تسجيلات مطابقة للبحث أو التصنيف المحدد
              </p>
            </div>
          ) : (
            filteredItems.map((item) => {
              const isDownloaded = downloadedIds.has(item.id);
              const taskState = taskStates[item.id] || azanDownloadManager.getTaskState(item.id);
              const isDownloading = taskState.status === 'downloading';
              const isCurrentTrack = soundService.getCurrentVoiceId() === item.id;
              const isPausedTrack = isCurrentTrack && soundService.isPaused(item.id);
              const isPlayingTrack = isCurrentTrack && soundService.isPlaying() && !isPausedTrack;
              const isActiveTrack = isPlayingTrack || isPausedTrack;
              const isAssignedDefault =
                currentDefaultAzan === item.id || currentFajrAzan === item.id;
              const displayDuration = measuredDurations[item.id] || item.durationLabel || '--:--';

              return (
                <div
                  key={item.id}
                  className={`p-3.5 rounded-2xl border transition-all ${
                    isActiveTrack
                      ? 'bg-[#E7F2EC]/80 border-[#104B40] shadow-xs'
                      : 'bg-[#FFFDF7] border-[#D6C18D]/75 hover:border-[#C5A059]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    {/* Preview play/pause button */}
                    <button
                      type="button"
                      onClick={() => handlePlayOrPauseToggle(item)}
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        isPlayingTrack
                          ? 'bg-[#C5A059] text-[#0E2B22]'
                          : isPausedTrack
                          ? 'bg-[#1F7A6D] text-white'
                          : 'bg-[#F3E8CE] text-[#104B40] hover:bg-[#E7D8B5]'
                      }`}
                      aria-label={
                        isPlayingTrack
                          ? `إيقاف مؤقت: ${item.titleAr}`
                          : isPausedTrack
                          ? `استكمال: ${item.titleAr}`
                          : `تشغيل: ${item.titleAr}`
                      }
                      title={
                        isPlayingTrack
                          ? 'إيقاف مؤقت'
                          : isPausedTrack
                          ? 'استكمال المعاينة'
                          : 'تشغيل المعاينة'
                      }
                    >
                      {isPlayingTrack ? (
                        <Pause className="w-4 h-4 fill-current" />
                      ) : (
                        <Play className="w-4 h-4 fill-current mr-0.5" />
                      )}
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center flex-wrap gap-1.5">
                        <h4 className="text-sm font-black font-cairo text-[#172A28] leading-snug">
                          {item.titleAr}
                        </h4>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#C5A059]/20 text-[#7A5D20]">
                          {item.styleLabelAr}
                        </span>
                        {isDownloaded && (
                          <span className="flex items-center gap-0.5 text-[10px] font-bold text-emerald-800 bg-emerald-100/90 px-1.5 py-0.5 rounded-md">
                            <WifiOff className="w-2.5 h-2.5" />
                            متاح دون إنترنت
                          </span>
                        )}
                      </div>

                      <p className="text-xs font-bold text-[#104B40] mt-0.5">
                        المؤذن: {item.muezzinAr}
                      </p>
                      <p className="text-[11px] text-[#4B5B58] mt-0.5">{item.descriptionAr}</p>

                      <div className="flex flex-wrap items-center gap-3 mt-2 text-[10px] font-bold text-[#4B5B58]">
                        <span className="flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3 text-[#C5A059]" />
                          المدة: {displayDuration}
                        </span>
                        <span className="flex items-center gap-1">
                          <HardDrive className="w-3 h-3 text-[#C5A059]" />
                          الحجم: {formatBytesCompact(item.estimatedSizeBytes)}
                        </span>
                        <span>{item.schoolAr}</span>
                      </div>
                    </div>
                  </div>

                  {/* Download Progress Bar */}
                  {(isDownloading || taskState.canResume) && !isDownloaded && (
                    <div className="mt-3 pt-2.5 border-t border-[#D6C18D]/40">
                      <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                        <span className="text-[#104B40]">
                          {isDownloading
                            ? `جاري التحميل... ${taskState.progressPercent}%`
                            : `متوقف عند ${taskState.progressPercent}% (قابل للاستكمال)`}
                        </span>
                        <span className="text-[#4B5B58]">
                          {formatBytesCompact(taskState.receivedBytes)} /{' '}
                          {formatBytesCompact(taskState.totalBytes || item.estimatedSizeBytes)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-[#E7D8B5] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#104B40] transition-all duration-200"
                          style={{ width: `${Math.max(4, taskState.progressPercent)}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Download Error / Retry Notice */}
                  {taskState.status === 'error' && !isDownloaded && (
                    <div className="mt-2.5 px-2.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-700 flex items-center justify-between gap-2">
                      <span>{taskState.errorMessage || 'تعذر تحميل هذا الأذان'}</span>
                      <button
                        type="button"
                        onClick={() => handleDownload(item)}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 text-white hover:bg-rose-700 text-[10px] font-black shrink-0 cursor-pointer"
                      >
                        إعادة المحاولة
                      </button>
                    </div>
                  )}

                  {/* Actions Row */}
                  <div className="mt-3 pt-2.5 border-t border-[#D6C18D]/40 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      {!isDownloaded && !isDownloading && (
                        <button
                          type="button"
                          onClick={() => handleDownload(item)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#104B40] text-white text-xs font-bold hover:bg-[#0D3D34] transition-colors cursor-pointer"
                        >
                          {taskState.canResume ? (
                            <>
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>استكمال التحميل</span>
                            </>
                          ) : taskState.status === 'error' ? (
                            <>
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>إعادة التحميل</span>
                            </>
                          ) : (
                            <>
                              <Download className="w-3.5 h-3.5" />
                              <span>تحميل دون إنترنت</span>
                            </>
                          )}
                        </button>
                      )}

                      {isDownloading && (
                        <button
                          type="button"
                          onClick={() => handleCancelDownload(item)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold hover:bg-rose-100 transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>إلغاء التحميل</span>
                        </button>
                      )}

                      {isDownloaded && (
                        <>
                          {onSelectAsDefaultAzan && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectAsDefaultAzan(item.id, item.isFajr);
                                setStatusMessage({
                                  type: 'ok',
                                  text: item.isFajr
                                    ? `تم تعيين «${item.titleAr}» لأذان الفجر`
                                    : `تم تعيين «${item.titleAr}» كأذان افتراضي للصلوات`,
                                });
                              }}
                              className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                isAssignedDefault
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                  : 'bg-[#C5A059]/20 text-[#7A5D20] hover:bg-[#C5A059]/30'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>
                                {isAssignedDefault
                                  ? 'مُفعّل حاليًا'
                                  : item.isFajr
                                  ? 'تعيين لصلاة الفجر'
                                  : 'تعيين كافتراضي للصلوات'}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-bold transition-colors cursor-pointer"
                            title="حذف الملف المحمّل وإعادة تحميله لاحقًا"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>حذف</span>
                          </button>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handlePlayOrPauseToggle(item)}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                          isPlayingTrack
                            ? 'bg-[#C5A059] text-[#0E2B22]'
                            : isPausedTrack
                            ? 'bg-[#1F7A6D] text-white'
                            : 'bg-[#F3E8CE] text-[#104B40] hover:bg-[#E7D8B5]'
                        }`}
                      >
                        {isPlayingTrack ? (
                          <>
                            <Pause className="w-3.5 h-3.5 fill-current" />
                            <span>إيقاف مؤقت</span>
                          </>
                        ) : isPausedTrack ? (
                          <>
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>استكمال</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3.5 h-3.5 text-[#104B40]" />
                            <span>تشغيل</span>
                          </>
                        )}
                      </button>

                      {isActiveTrack && (
                        <button
                          type="button"
                          onClick={handleStopPermanent}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Square className="w-3 h-3 fill-current" />
                          <span>إيقاف نهائي</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
