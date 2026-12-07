import React, { useEffect, useMemo, useState } from 'react';
import { X, Copy, Trash2, Search, CheckCircle2, ShieldAlert, Volume2 } from 'lucide-react';
import {
  AudioLogEntry,
  AudioLogEventType,
  clearAudioLogs,
  formatAudioLogsReport,
  getAudioLogs,
  subscribeAudioLogs,
} from '../../utils/audioPlayer';

interface AudioDiagnosticModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDisableDevMode?: () => void;
}

const EVENT_TYPE_OPTIONS: Array<{ value: 'ALL' | AudioLogEventType; label: string }> = [
  { value: 'ALL', label: 'كل الأحداث' },
  { value: 'AUDIO_LOAD_REQUESTED', label: 'AUDIO_LOAD_REQUESTED' },
  { value: 'AUDIO_LOAD_SUCCESS', label: 'AUDIO_LOAD_SUCCESS' },
  { value: 'AUDIO_LOAD_FAILED', label: 'AUDIO_LOAD_FAILED' },
  { value: 'AUDIO_PLAY', label: 'AUDIO_PLAY' },
  { value: 'AUDIO_STOP', label: 'AUDIO_STOP' },
  { value: 'AUDIO_SWITCH', label: 'AUDIO_SWITCH' },
  { value: 'AUDIO_OVERLAP_DETECTED', label: 'AUDIO_OVERLAP_DETECTED' },
  { value: 'AUDIO_PRIORITY_GRANTED', label: 'AUDIO_PRIORITY_GRANTED' },
  { value: 'AUDIO_PRIORITY_DENIED', label: 'AUDIO_PRIORITY_DENIED' },
  { value: 'AUDIO_INTERRUPTED', label: 'AUDIO_INTERRUPTED' },
  { value: 'AUDIO_RESUMED', label: 'AUDIO_RESUMED' },
  { value: 'AUDIO_RESCHEDULED', label: 'AUDIO_RESCHEDULED' },
  { value: 'AUDIO_RESOURCE_RELEASED', label: 'AUDIO_RESOURCE_RELEASED' },
];

export const AudioDiagnosticModal: React.FC<AudioDiagnosticModalProps> = ({
  isOpen,
  onClose,
  onDisableDevMode,
}) => {
  const [logs, setLogs] = useState<AudioLogEntry[]>([]);
  const [eventFilter, setEventFilter] = useState<'ALL' | AudioLogEventType>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedFeedback, setCopiedFeedback] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    setLogs(getAudioLogs());
    const unsub = subscribeAudioLogs((next) => {
      setLogs(next);
    });
    return () => {
      unsub();
    };
  }, [isOpen]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    logs.forEach((l) => set.add(l.category));
    return ['ALL', ...Array.from(set)];
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs
      .filter((entry) => {
        if (eventFilter !== 'ALL' && entry.event !== eventFilter) return false;
        if (categoryFilter !== 'ALL' && entry.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          entry.audioId.toLowerCase().includes(q) ||
          entry.category.toLowerCase().includes(q) ||
          entry.event.toLowerCase().includes(q) ||
          entry.operationId.toLowerCase().includes(q) ||
          (entry.errorDetails || '').toLowerCase().includes(q) ||
          (entry.detail || '').toLowerCase().includes(q)
        );
      })
      .slice()
      .reverse();
  }, [logs, eventFilter, categoryFilter, searchQuery]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    const report = formatAudioLogsReport(filteredLogs);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(report);
      }
      setCopiedFeedback(true);
      setTimeout(() => setCopiedFeedback(false), 2000);
    } catch {
      setCopiedFeedback(true);
      setTimeout(() => setCopiedFeedback(false), 2000);
    }
  };

  const handleClear = () => {
    clearAudioLogs();
    setLogs([]);
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 animate-fadeIn"
      onClick={onClose}
      data-testid="audio-diagnostic-modal"
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] bg-[#FAF9F5] rounded-3xl border-2 border-[#C5A059] shadow-2xl flex flex-col overflow-hidden text-right"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 bg-[#104B40] text-white flex items-center justify-between border-b border-[#C5A059]/40">
          <div className="flex items-center gap-2">
            <Volume2 className="w-5 h-5 text-[#EBD6A0]" />
            <div>
              <h3 className="text-sm font-black font-cairo">
                تشخيص وتتبع الصوتيات (وضع المطورين)
              </h3>
              <p className="text-[10.5px] text-emerald-100">
                سجل مباشر لأحداث الأولوية والتبديل والتداخل وتحرير الموارد ({filteredLogs.length} / {logs.length})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق تشخيص الصوتيات"
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 bg-[#F6EFE0] border-b border-[#D6C18D]/60 space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-500 absolute right-2.5 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث (audioId, operationId, خطأ...)"
                aria-label="بحث في سجل الصوتيات"
                className="w-full pr-8 pl-2.5 py-1.5 text-xs bg-white border border-[#D6C18D] rounded-xl font-semibold text-gray-800"
              />
            </div>

            <select
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value as 'ALL' | AudioLogEventType)}
              aria-label="تصفية حسب نوع الحدث"
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#D6C18D] rounded-xl font-bold text-[#104B40]"
            >
              {EVENT_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="تصفية حسب الفئة"
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#D6C18D] rounded-xl font-bold text-[#104B40]"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'ALL' ? 'كل الفئات' : cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#104B40] hover:bg-[#0D3D34] text-white text-xs font-bold cursor-pointer"
              >
                {copiedFeedback ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>نسخ السجل</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>مسح السجل</span>
              </button>
            </div>

            {onDisableDevMode && (
              <button
                type="button"
                onClick={() => {
                  onDisableDevMode();
                  onClose();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-[#D6C18D] text-[11px] font-bold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-[#9A7732]" />
                <span>إخفاء وضع المطورين</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-[#FAF9F5]" dir="ltr">
          {filteredLogs.length === 0 ? (
            <div className="text-center py-10 text-xs font-bold text-gray-500" dir="rtl">
              لا توجد سجلات مطابقة لعوامل التصفية الحالية.
            </div>
          ) : (
            filteredLogs.map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-[#D6C18D]/70 bg-white p-2.5 text-[11px] font-mono space-y-1 shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`font-black px-2 py-0.5 rounded-md ${
                      entry.event === 'AUDIO_LOAD_FAILED' || entry.event === 'AUDIO_OVERLAP_DETECTED'
                        ? 'bg-rose-100 text-rose-800'
                        : entry.event === 'AUDIO_PRIORITY_DENIED' || entry.event === 'AUDIO_INTERRUPTED'
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-emerald-100 text-[#104B40]'
                    }`}
                  >
                    {entry.event}
                  </span>
                  <span className="text-[10px] text-gray-500">{entry.isoTimestamp}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 text-[10.5px] text-gray-800">
                  <div>
                    <span className="text-gray-500">audioId:</span> {entry.audioId}
                  </div>
                  <div>
                    <span className="text-gray-500">category:</span> {entry.category}
                  </div>
                  <div>
                    <span className="text-gray-500">priority:</span> {entry.priorityLevel}
                  </div>
                  <div>
                    <span className="text-gray-500">state:</span> {entry.playbackState}
                  </div>
                </div>
                <div className="text-[10px] text-gray-600 break-all">
                  <span className="text-gray-400">op:</span> {entry.operationId}
                  {entry.detail ? ` • ${entry.detail}` : ''}
                </div>
                {entry.errorDetails && (
                  <div className="text-[10px] text-rose-700 font-bold break-all">
                    error: {entry.errorDetails}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
