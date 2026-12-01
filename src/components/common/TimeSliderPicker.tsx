import React from 'react';
import { Clock, Sun, Moon, Sparkles } from 'lucide-react';

interface TimeSliderPickerProps {
  label: string;
  sublabel?: string;
  value: string;
  onChange: (newValue: string) => void;
  format24h?: boolean;
}

export const TimeSliderPicker: React.FC<TimeSliderPickerProps> = ({
  label,
  sublabel,
  value = '08:00',
  onChange,
  format24h = false,
}) => {
  const parts = (value || '08:00').split(':');
  const parsedHour = parseInt(parts[0], 10);
  const parsedMin = parseInt(parts[1], 10);

  const hour = isNaN(parsedHour) ? 8 : Math.max(0, Math.min(23, parsedHour));
  const minute = isNaN(parsedMin) ? 0 : Math.max(0, Math.min(59, parsedMin));

  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const isPM = hour >= 12;
  const periodLabel = isPM ? 'مساءً (م)' : 'صباحاً (ص)';

  const hourStr = hour.toString().padStart(2, '0');
  const minStr = minute.toString().padStart(2, '0');
  const formatted24 = `${hourStr}:${minStr}`;
  const formatted12 = `${hour12}:${minStr} ${periodLabel}`;
  const isDaytime = hour >= 6 && hour < 18;

  const setHour = (nextHour: number) => {
    const clamped = Math.max(0, Math.min(23, nextHour));
    onChange(`${clamped.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`);
  };

  const setMinute = (nextMinute: number) => {
    const clamped = Math.max(0, Math.min(59, nextMinute));
    onChange(`${hour.toString().padStart(2, '0')}:${clamped.toString().padStart(2, '0')}`);
  };

  const shiftMinutes = (delta: number) => {
    let total = hour * 60 + minute + delta;
    if (total < 0) total += 1440;
    total %= 1440;
    const h = Math.floor(total / 60);
    const m = total % 60;
    onChange(`${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`);
  };

  return (
    <div
      className="moazen-widget rounded-2xl p-3.5 border border-gray-200/90 shadow-2xs space-y-3"
      dir="rtl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-gray-100 pb-2.5">
        <div>
          <span className="text-xs font-black text-gray-900 block">{label}</span>
          {sublabel && (
            <span className="text-[10px] text-gray-500 font-sans block">{sublabel}</span>
          )}
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200/80 text-emerald-950 shadow-2xs">
          {isDaytime ? (
            <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          ) : (
            <Moon className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          )}
          <span className="text-xs font-black font-sans tracking-wide">
            {format24h ? formatted24 : formatted12}
          </span>
          <span className="text-[10px] text-emerald-800 font-mono font-bold bg-white/80 px-1.5 py-0.5 rounded-md border border-emerald-200/50">
            {formatted24}
          </span>
        </div>
      </div>

      {/* Hours Slider */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-gray-700 font-bold flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#104B40]" />
            <span>الساعات:</span>
          </span>
          <span className="text-xs font-bold font-mono text-[#104B40] bg-emerald-50 px-2 py-0.5 rounded-md">
            {hour.toString().padStart(2, '0')} ({hour12} {isPM ? 'م' : 'ص'})
          </span>
        </div>
        <div className="relative flex items-center">
          <input
            type="range"
            min={0}
            max={23}
            step={1}
            value={hour}
            onChange={(e) => setHour(parseInt(e.target.value, 10))}
            className="w-full h-3 bg-gray-100 rounded-full appearance-none cursor-pointer accent-[#104B40] border border-gray-200/80"
            style={{
              background: `linear-gradient(to left, #104B40 0%, #104B40 ${(hour / 23) * 100}%, #e5e7eb ${(hour / 23) * 100}%, #e5e7eb 100%)`,
            }}
          />
        </div>
        <div className="flex justify-between text-[9px] text-gray-400 font-mono px-1">
          <span>00 (منتصف الليل)</span>
          <span>06 (فجراً)</span>
          <span>12 (ظهراً)</span>
          <span>18 (مساءً)</span>
          <span>23 (ليلاً)</span>
        </div>
      </div>

      {/* Minutes Slider */}
      <div className="space-y-1.5 pt-1 border-t border-gray-100/80">
        <div className="flex items-center justify-between text-xs">
          <span className="text-gray-700 font-bold flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>الدقائق:</span>
          </span>
          <span className="text-xs font-bold font-mono text-amber-900 bg-amber-50 px-2 py-0.5 rounded-md">
            {minute.toString().padStart(2, '0')} دقيقة
          </span>
        </div>
        <div className="relative flex items-center">
          <input
            type="range"
            min={0}
            max={59}
            step={1}
            value={minute}
            onChange={(e) => setMinute(parseInt(e.target.value, 10))}
            className="w-full h-3 bg-gray-100 rounded-full appearance-none cursor-pointer accent-[#C5A059] border border-gray-200/80"
            style={{
              background: `linear-gradient(to left, #C5A059 0%, #C5A059 ${(minute / 59) * 100}%, #e5e7eb ${(minute / 59) * 100}%, #e5e7eb 100%)`,
            }}
          />
        </div>
        <div className="flex justify-between text-[9px] text-gray-400 font-mono px-1">
          <span>:00</span>
          <span>:15</span>
          <span>:30</span>
          <span>:45</span>
          <span>:59</span>
        </div>
      </div>

      {/* Quick Presets */}
      <div className="flex items-center gap-1.5 pt-1 flex-wrap">
        <span className="text-[10px] text-gray-500 font-bold ml-1">تعديل سريع:</span>
        <button
          type="button"
          onClick={() => shiftMinutes(-15)}
          className="px-2 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-[10px] font-bold cursor-pointer transition-colors"
        >
          - 15 د
        </button>
        <button
          type="button"
          onClick={() => shiftMinutes(15)}
          className="px-2 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-[10px] font-bold cursor-pointer transition-colors"
        >
          + 15 د
        </button>
        <button
          type="button"
          onClick={() => setMinute(0)}
          className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[10px] font-bold cursor-pointer transition-colors"
        >
          تمام الساعة (:00)
        </button>
        <button
          type="button"
          onClick={() => setMinute(30)}
          className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[10px] font-bold cursor-pointer transition-colors"
        >
          ونصف (:30)
        </button>
      </div>
    </div>
  );
};
