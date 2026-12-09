import React, { useEffect, useState } from 'react';
import { Play, Pause, Square, Clock } from 'lucide-react';
import { soundService } from '../../utils/audioPlayer';

interface AudioPreviewControlsProps {
  trackId: string;
  trackLabel: string;
  filePath?: string;
  disabled?: boolean;
  compact?: boolean;
  previewBadge?: string;
  onPlay: () => boolean | void;
}

const durationCache = new Map<string, string>();

export const AudioPreviewControls: React.FC<AudioPreviewControlsProps> = ({
  trackId,
  trackLabel,
  filePath,
  disabled = false,
  compact = false,
  previewBadge = 'معاينة قبل الاعتماد',
  onPlay,
}) => {
  const [, setTick] = useState(0);
  const [durationLabel, setDurationLabel] = useState<string>(() => {
    if (filePath && durationCache.has(filePath)) {
      return durationCache.get(filePath) || '--:--';
    }
    return '--:--';
  });

  useEffect(() => {
    return soundService.subscribeState(() => {
      setTick((t) => t + 1);
    });
  }, []);

  useEffect(() => {
    if (!filePath) {
      setDurationLabel('--:--');
      return;
    }
    const cached = durationCache.get(filePath);
    if (cached) {
      setDurationLabel(cached);
      return;
    }
    let cancelled = false;
    soundService
      .getAudioDurationFormatted(filePath)
      .then((dur) => {
        if (cancelled) return;
        const resolved = dur || '--:--';
        if (resolved !== '--:--') {
          durationCache.set(filePath, resolved);
        }
        setDurationLabel(resolved);
      })
      .catch(() => {
        if (!cancelled) setDurationLabel('--:--');
      });
    return () => {
      cancelled = true;
    };
  }, [filePath]);

  const currentVoiceId = soundService.getCurrentVoiceId();
  const isCurrentTrack = Boolean(trackId && currentVoiceId === trackId);
  const isThisPaused = isCurrentTrack && soundService.isPaused(trackId);
  const isThisPlaying = isCurrentTrack && soundService.isPlaying() && !isThisPaused;
  const isActiveOrPaused = isThisPlaying || isThisPaused;

  const handlePrimaryAction = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;
    if (isThisPlaying) {
      soundService.pauseAudio();
    } else if (isThisPaused) {
      soundService.resumeAudio();
    } else {
      onPlay();
    }
  };

  const handleStop = (e: React.MouseEvent) => {
    e.stopPropagation();
    soundService.stopAudio(true);
  };

  return (
    <div
      className={`rounded-xl border border-[#D6C18D]/85 bg-[#FAF4E4]/75 ${
        compact ? 'p-2' : 'p-2.5'
      } flex flex-wrap items-center justify-between gap-2`}
      dir="rtl"
    >
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-black text-[#104B40] truncate max-w-[200px] sm:max-w-[260px]">
            {trackLabel}
          </span>
          {previewBadge && (
            <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-lg bg-[#F3E8CE] border border-[#C5A059]/60 text-[#7A5D20]">
              {previewBadge}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-[10px] font-bold text-[#4B5B58]">
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock className="w-3 h-3 text-[#C5A059]" />
            المدة: {durationLabel}
          </span>
          {isThisPlaying && (
            <span className="text-[#104B40] font-black">• قيد التشغيل الآن</span>
          )}
          {isThisPaused && (
            <span className="text-[#9A7732] font-black">• متوقف مؤقتاً</span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          disabled={disabled}
          onClick={handlePrimaryAction}
          aria-label={
            isThisPlaying
              ? `إيقاف مؤقت: ${trackLabel}`
              : isThisPaused
              ? `استكمال: ${trackLabel}`
              : `تشغيل: ${trackLabel}`
          }
          className={`min-h-[38px] px-3 py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
            isThisPlaying
              ? 'bg-[#C5A059] hover:bg-[#b5914a] text-[#0E2B22] border border-[#9A7732]/50'
              : isThisPaused
              ? 'bg-[#1F7A6D] hover:bg-[#165e53] text-white border border-[#104B40]'
              : 'bg-[#104B40] hover:bg-[#0B3D35] text-white border border-[#104B40]'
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
              <span>استكمال</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>تشغيل</span>
            </>
          )}
        </button>

        {isActiveOrPaused && (
          <button
            type="button"
            onClick={handleStop}
            aria-label={`إيقاف نهائي: ${trackLabel}`}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Square className="w-3 h-3 fill-current" />
            <span>إيقاف نهائي</span>
          </button>
        )}
      </div>
    </div>
  );
};
