import React, { useState, useEffect } from 'react';
import { Bell, ChevronRight } from 'lucide-react';
import { PrayerKey, UserProfile } from '../../types';
import { reminderScheduler } from '../../utils/reminderScheduler';

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user?: UserProfile;
  onUpdateUser?: (updater: (prev: UserProfile) => UserProfile) => void;
}

type NotificationSettingKey =
  | 'fajr'
  | 'dhuhr'
  | 'asr'
  | 'maghrib'
  | 'isha'
  | 'sunrise'
  | 'sunset'
  | 'duha'
  | 'sabahAzkar'
  | 'masaaAzkar'
  | 'fridayGrooming'
  | 'fridayKahfRead'
  | 'fridayKahf'
  | 'surahMulk'
  | 'salawat'
  | 'qiyamFirst'
  | 'qiyamMidnight'
  | 'qiyamLast';

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  isOpen,
  onClose,
  user,
  onUpdateUser,
}) => {
  const [remState, setRemState] = useState(() => reminderScheduler.getSettings());
  const [fallbackState, setFallbackState] = useState<Record<NotificationSettingKey, boolean>>({
    fajr: true,
    dhuhr: true,
    asr: true,
    maghrib: true,
    isha: true,
    sunrise: true,
    sunset: true,
    duha: true,
    sabahAzkar: true,
    masaaAzkar: true,
    fridayGrooming: true,
    fridayKahfRead: true,
    fridayKahf: true,
    surahMulk: true,
    salawat: true,
    qiyamFirst: true,
    qiyamMidnight: false,
    qiyamLast: true,
  });

  useEffect(() => {
    const unsub = reminderScheduler.subscribe((next) => setRemState(next));
    return () => unsub();
  }, []);

  if (!isOpen) return null;

  const isEnabled = (key: NotificationSettingKey): boolean => {
    if (
      key === 'fajr' ||
      key === 'dhuhr' ||
      key === 'asr' ||
      key === 'maghrib' ||
      key === 'isha'
    ) {
      if (user) {
        const cfg = user.prayerConfigs?.[key];
        if (cfg && typeof cfg.soundEnabled === 'boolean') return cfg.soundEnabled;
        if (user.prayerAzanEnabled && typeof user.prayerAzanEnabled[key] === 'boolean') {
          return Boolean(user.prayerAzanEnabled[key]);
        }
        return true;
      }
      return fallbackState[key];
    }

    switch (key) {
      case 'sunrise':
        return remState.sunriseAlert?.enabled !== false;
      case 'sunset':
        return remState.sunsetAlert?.enabled !== false;
      case 'duha':
        return remState.duhaAlert?.enabled !== false;
      case 'sabahAzkar':
        return remState.morningAzkar.enabled;
      case 'masaaAzkar':
        return remState.eveningAzkar.enabled;
      case 'fridayGrooming':
        return remState.fridayGrooming?.enabled !== false;
      case 'fridayKahfRead':
        return remState.fridayKahfRead?.enabled !== false;
      case 'fridayKahf':
        return remState.fridayKahf?.enabled !== false;
      case 'surahMulk':
        return remState.surahMulk?.enabled !== false;
      case 'salawat':
        return remState.salawat.enabled;
      case 'qiyamFirst':
        return remState.qiyam?.firstThirdEnabled !== false;
      case 'qiyamMidnight':
        return Boolean(remState.qiyam?.midnightEnabled);
      case 'qiyamLast':
        return remState.qiyam?.lastThirdEnabled !== false;
      default:
        return fallbackState[key];
    }
  };

  const toggleSetting = (key: NotificationSettingKey) => {
    const nextVal = !isEnabled(key);
    setFallbackState((prev) => ({ ...prev, [key]: nextVal }));

    if (
      (key === 'fajr' ||
        key === 'dhuhr' ||
        key === 'asr' ||
        key === 'maghrib' ||
        key === 'isha') &&
      onUpdateUser
    ) {
      const prayerKey = key as PrayerKey;
      onUpdateUser((prev) => {
        const prevConfigs = { ...(prev.prayerConfigs || {}) };
        if (prevConfigs[prayerKey]) {
          prevConfigs[prayerKey] = {
            ...prevConfigs[prayerKey]!,
            soundEnabled: nextVal,
          };
        }
        return {
          ...prev,
          prayerConfigs: prevConfigs,
          prayerAzanEnabled: {
            ...(prev.prayerAzanEnabled || {}),
            [prayerKey]: nextVal,
          },
        };
      });
      return;
    }

    if (key === 'sunrise') {
      reminderScheduler.updateSettings((prev) => ({
        ...prev,
        sunriseAlert: {
          enabled: nextVal,
          audioFile: prev.sunriseAlert?.audioFile || 'sunrise_sunset_tasbih',
          volumePercent: prev.sunriseAlert?.volumePercent ?? 85,
          notificationOnly: Boolean(prev.sunriseAlert?.notificationOnly),
          offsetMinutes: prev.sunriseAlert?.offsetMinutes ?? 0,
        },
      }));
      reminderScheduler.rescheduleAll();
    } else if (key === 'sunset') {
      reminderScheduler.updateSettings((prev) => ({
        ...prev,
        sunsetAlert: {
          enabled: nextVal,
          audioFile: prev.sunsetAlert?.audioFile || 'sunrise_sunset_tasbih',
          volumePercent: prev.sunsetAlert?.volumePercent ?? 85,
          notificationOnly: Boolean(prev.sunsetAlert?.notificationOnly),
          offsetMinutes: prev.sunsetAlert?.offsetMinutes ?? 0,
        },
      }));
      reminderScheduler.rescheduleAll();
    } else if (key === 'duha') {
      reminderScheduler.updateSettings((prev) => ({
        ...prev,
        duhaAlert: {
          enabled: nextVal,
          fixedTime: prev.duhaAlert?.fixedTime || '10:00',
          minutesAfterSunrise: prev.duhaAlert?.minutesAfterSunrise ?? 20,
          audioFile: prev.duhaAlert?.audioFile || 'duha_surah',
          volumePercent: prev.duhaAlert?.volumePercent ?? 90,
          notificationOnly: Boolean(prev.duhaAlert?.notificationOnly),
        },
      }));
      reminderScheduler.rescheduleAll();
    } else if (key === 'sabahAzkar') {
      reminderScheduler.updateSettings((prev) => ({
        ...prev,
        morningAzkar: { ...prev.morningAzkar, enabled: nextVal },
      }));
      reminderScheduler.rescheduleAll();
    } else if (key === 'masaaAzkar') {
      reminderScheduler.updateSettings((prev) => ({
        ...prev,
        eveningAzkar: { ...prev.eveningAzkar, enabled: nextVal },
      }));
      reminderScheduler.rescheduleAll();
    } else if (key === 'fridayGrooming') {
      reminderScheduler.updateSettings((prev) => ({
        ...prev,
        fridayGrooming: {
          enabled: nextVal,
          time: prev.fridayGrooming?.time || '10:30',
          audioFile: prev.fridayGrooming?.audioFile || 'friday_dosari_jumuah',
          volumePercent: prev.fridayGrooming?.volumePercent ?? 90,
          notificationOnly: Boolean(prev.fridayGrooming?.notificationOnly),
        },
      }));
      reminderScheduler.rescheduleAll();
    } else if (key === 'fridayKahfRead') {
      reminderScheduler.updateSettings((prev) => ({
        ...prev,
        fridayKahfRead: {
          enabled: nextVal,
          time: prev.fridayKahfRead?.time || '11:00',
        },
      }));
      reminderScheduler.rescheduleAll();
    } else if (key === 'fridayKahf') {
      reminderScheduler.updateSettings((prev) => ({
        ...prev,
        fridayKahf: {
          enabled: nextVal,
          time: prev.fridayKahf?.time || '10:00',
          audioFile: prev.fridayKahf?.audioFile || 'kahf_1_3_friday',
          volumePercent: prev.fridayKahf?.volumePercent ?? 90,
          notificationOnly: Boolean(prev.fridayKahf?.notificationOnly),
        },
      }));
      reminderScheduler.rescheduleAll();
    } else if (key === 'surahMulk') {
      reminderScheduler.updateSettings((prev) => ({
        ...prev,
        surahMulk: {
          enabled: nextVal,
          time: prev.surahMulk?.time || '21:00',
          audioFile: prev.surahMulk?.audioFile || 'surah_mulk_9pm',
          volumePercent: prev.surahMulk?.volumePercent ?? 90,
          notificationOnly: Boolean(prev.surahMulk?.notificationOnly),
        },
      }));
      reminderScheduler.rescheduleAll();
    } else if (key === 'salawat') {
      reminderScheduler.updateSettings((prev) => ({
        ...prev,
        salawat: { ...prev.salawat, enabled: nextVal },
      }));
      reminderScheduler.rescheduleAll();
    } else if (key === 'qiyamFirst' || key === 'qiyamMidnight' || key === 'qiyamLast') {
      reminderScheduler.updateSettings((prev) => ({
        ...prev,
        qiyam: {
          ...prev.qiyam,
          ...(key === 'qiyamFirst'
            ? { firstThirdEnabled: nextVal }
            : key === 'qiyamMidnight'
            ? { midnightEnabled: nextVal }
            : { lastThirdEnabled: nextVal }),
        },
      }));
      reminderScheduler.rescheduleAll();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#FAF4E4] flex flex-col overflow-hidden select-none animate-fadeIn">
      <div className="w-full h-full max-w-md mx-auto flex flex-col overflow-hidden bg-[#FAF4E4] relative">
        <div
          className="bg-gradient-to-b from-[#F4EBD2] to-[#FAF4E4] text-[#172A28] px-4 pt-5 pb-3.5 flex items-center justify-between shadow-sm border-b border-[#D6C18D]/65 shrink-0"
          dir="rtl"
        >
          <div className="flex items-center gap-2.5">
            <button
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-[#FFFDF7] hover:bg-[#F3E8CE] border border-[#D6C18D] flex items-center justify-center text-[#104B40] transition-colors cursor-pointer"
              aria-label="رجوع"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-base sm:text-lg font-bold font-cairo text-[#104B40]">
                تنبيهات الأذان والأذكار
              </h2>
              <p className="text-[11px] text-[#4B5B58]">
                إدارة إشعارات الصلوات الخمس والشروق والضحى والجمعة وسورة الملك
              </p>
            </div>
          </div>
          <Bell className="w-5 h-5 text-[#C5A059]" />
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="moazen-widget p-4 rounded-2xl border border-[#D6C18D] shadow-xs space-y-2.5">
            <h4 className="text-xs font-bold text-[#104B40] text-right pb-1 border-b border-[#D6C18D]/40">
              تنبيهات صوت الأذان عند دخول الوقت:
            </h4>
            {(
              [
                { id: 'fajr', label: 'أذان صلاة الفجر' },
                { id: 'dhuhr', label: 'أذان صلاة الظهر' },
                { id: 'asr', label: 'أذان صلاة العصر' },
                { id: 'maghrib', label: 'أذان صلاة المغرب' },
                { id: 'isha', label: 'أذان صلاة العشاء' },
              ] as const
            ).map((item) => {
              const active = isEnabled(item.id);
              return (
                <div
                  key={item.id}
                  onClick={() => toggleSetting(item.id)}
                  className="flex items-center justify-between p-2.5 rounded-xl hover:bg-[#F3E8CE]/45 cursor-pointer transition-colors"
                >
                  <div
                    className={`w-10 h-6 rounded-full p-1 transition-colors ${
                      active ? 'bg-emerald-600' : 'bg-[#D7D2C3]'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white transition-transform ${
                        active ? '-translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </div>
                  <span className="text-xs font-bold text-[#172A28]">{item.label}</span>
                </div>
              );
            })}
          </div>

          <div className="moazen-widget p-4 rounded-2xl border border-[#D6C18D] shadow-xs space-y-2.5">
            <h4 className="text-xs font-bold text-[#104B40] text-right pb-1 border-b border-[#D6C18D]/40">
              تنبيهات الشروق والضحى والجمعة وسورة الملك والأذكار:
            </h4>
            {(
              [
                { id: 'sunrise', label: 'تنبيه وقت الشروق المستقل (وسبح بحمد ربك)' },
                { id: 'sunset', label: 'تنبيه وقت الغروب المستقل (وسبح بحمد ربك)' },
                { id: 'duha', label: 'تنبيه صلاة الضحى (ثابت ١٠:٠٠ صباحاً يومياً)' },
                { id: 'sabahAzkar', label: 'تذكير أذكار الصباح' },
                { id: 'masaaAzkar', label: 'تذكير أذكار المساء' },
                { id: 'fridayGrooming', label: 'التذكير بالتطيب والاستحمام (يوم الجمعة)' },
                { id: 'fridayKahfRead', label: 'التذكير بقراءة سورة الكهف (يوم الجمعة)' },
                { id: 'fridayKahf', label: 'إشعار صوتي: سورة الكهف – الآيات ١ إلى ٣ (الجمعة)' },
                { id: 'surahMulk', label: 'تذكير قراءة سورة الملك يومياً (٩:٠٠ مساءً)' },
                { id: 'salawat', label: 'تذكير الصلاة على النبي ﷺ' },
                { id: 'qiyamFirst', label: 'قيام الليل — الثلث الأول من الليل' },
                { id: 'qiyamMidnight', label: 'قيام الليل — منتصف الليل الشرعي' },
                { id: 'qiyamLast', label: 'قيام الليل — الثلث الأخير والأسحار' },
              ] as const
            ).map((item) => {
              const active = isEnabled(item.id);
              return (
                <div
                  key={item.id}
                  onClick={() => toggleSetting(item.id)}
                  className="flex items-center justify-between p-2.5 rounded-xl hover:bg-[#F3E8CE]/45 cursor-pointer transition-colors"
                >
                  <div
                    className={`w-10 h-6 rounded-full p-1 transition-colors ${
                      active ? 'bg-emerald-600' : 'bg-gray-200'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white transition-transform ${
                        active ? '-translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </div>
                  <span className="text-xs font-bold text-gray-700">{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
