import React, { useState, useEffect, useCallback } from 'react';
import {
  ChevronRight,
  ShieldCheck,
  RefreshCw,
  Sparkles,
  Check,
  CircleCheck,
  CircleAlert,
  Settings,
  MapPin,
  Bell,
  Layers,
  Activity,
  BatteryCharging,
} from 'lucide-react';
import { CityLocation } from '../../types';
import {
  ManagedPermissionKey,
  PERMISSIONS_STORAGE_KEY,
  EXTENDED_SETUP_SETTINGS_KEY,
  verifyAllPermissionsStatus,
  requestOrOpenSpecificPermission,
} from '../../utils/androidPermissionsManager';

const FIRST_RUN_PERMISSIONS_SEEN_KEY = 'moazen_first_run_permissions_seen_v1';

export function hasSeenFirstRunPermissions(): boolean {
  try {
    return localStorage.getItem(FIRST_RUN_PERMISSIONS_SEEN_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markFirstRunPermissionsSeen(): void {
  try {
    localStorage.setItem(FIRST_RUN_PERMISSIONS_SEEN_KEY, 'true');
  } catch {
    // ignore
  }
}

export function resetFirstRunPermissionsState(): void {
  try {
    localStorage.removeItem(FIRST_RUN_PERMISSIONS_SEEN_KEY);
    localStorage.removeItem(PERMISSIONS_STORAGE_KEY);
    localStorage.removeItem(EXTENDED_SETUP_SETTINGS_KEY);
  } catch {
    // ignore
  }
}

interface PermissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isFirstRunWelcome?: boolean;
  onCompleteFirstRun?: () => void;
  onUpdateCity?: (city: CityLocation) => void;
  focusedPermissionKey?: ManagedPermissionKey | null;
}

export const PermissionsModal: React.FC<PermissionsModalProps> = ({
  isOpen,
  onClose,
  isFirstRunWelcome = false,
  onCompleteFirstRun,
  onUpdateCity,
  focusedPermissionKey = null,
}) => {
  const [locationGranted, setLocationGranted] = useState(false);
  const [overlayGranted, setOverlayGranted] = useState(false);
  const [backgroundGranted, setBackgroundGranted] = useState(false);
  const [batteryGranted, setBatteryGranted] = useState(false);
  const [notificationsGranted, setNotificationsGranted] = useState(false);
  const [exactAlarmGranted, setExactAlarmGranted] = useState(false);
  const [lockScreenGranted, setLockScreenGranted] = useState(false);

  const [locationResultMsg, setLocationResultMsg] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [pendingConfirmKey, setPendingConfirmKey] = useState<ManagedPermissionKey | null>(null);
  const [attemptedMap, setAttemptedMap] = useState<Partial<Record<ManagedPermissionKey, boolean>>>({});
  const [skippedMap, setSkippedMap] = useState<Partial<Record<ManagedPermissionKey, boolean>>>({});
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [lastCheckTime, setLastCheckTime] = useState('');
  const [stepIdx, setStepIdx] = useState(0);

  const refreshStates = useCallback(async () => {
    const status = await verifyAllPermissionsStatus();
    setLocationGranted(status.location);
    setOverlayGranted(status.overlay);
    setBackgroundGranted(status.background);
    setBatteryGranted(status.battery);
    setNotificationsGranted(status.notifications);
    setExactAlarmGranted(status.exact_alarm);
    setLockScreenGranted(status.lock_screen);
    setLastCheckTime(
      new Date().toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    );
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    refreshStates();
    if (focusedPermissionKey) {
      setPendingConfirmKey(focusedPermissionKey);
    }
    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        refreshStates();
        setToastMsg('تم التحقق تلقائياً من حالة الأذونات بعد العودة إلى التطبيق ✓');
        setTimeout(() => setToastMsg(null), 3500);
      }
    };
    window.addEventListener('focus', handleResume);
    window.addEventListener('pageshow', handleResume);
    window.addEventListener('androidPermissionsResume', handleResume);
    document.addEventListener('visibilitychange', handleResume);
    return () => {
      window.removeEventListener('focus', handleResume);
      window.removeEventListener('pageshow', handleResume);
      window.removeEventListener('androidPermissionsResume', handleResume);
      document.removeEventListener('visibilitychange', handleResume);
    };
  }, [isOpen, refreshStates, focusedPermissionKey]);

  if (!isOpen) return null;

  const executePermissionRequest = async (key: ManagedPermissionKey) => {
    if (key === 'location') {
      setLocating(true);
      setLocationResultMsg(null);
    }
    setAttemptedMap((prev) => ({ ...prev, [key]: true }));
    setSkippedMap((prev) => ({ ...prev, [key]: false }));

    const result = await requestOrOpenSpecificPermission(key, {
      onLocationDetected: (city, msg) => {
        onUpdateCity?.(city);
        setLocationResultMsg(msg);
      },
    });

    if (key === 'location') {
      setLocating(false);
    }
    await refreshStates();
    setPendingConfirmKey(null);
    if (result.message) {
      setToastMsg(result.message);
      setTimeout(() => setToastMsg(null), 3500);
    }
  };

  const handleFinish = () => {
    markFirstRunPermissionsSeen();
    if (onCompleteFirstRun) onCompleteFirstRun();
    onClose();
  };

  const permissionItems: Array<{
    id: ManagedPermissionKey;
    title: string;
    subtitle: string;
    whyNeeded: string;
    isEssential: boolean;
    enabled: boolean;
    icon: React.ComponentType<{ className?: string }>;
    actionLabel: string;
    onExecute: () => void;
  }> = [
    {
      id: 'location',
      title: 'إذن الوصول إلى الموقع الجغرافي الدقيق',
      subtitle: 'حساب مواقيت الصلاة الفلكية الدقيقة واتجاه القبلة حسب موقعك الحالي',
      whyNeeded:
        'يحتاج التطبيق إلى معرفة إحداثيات موقعك الجغرافي (خط الطول وخط العرض) ليتمكن من حساب مواقيت الصلاة الخمس وموعد الشروق والإمساك واتجاه الكعبة المشرفة بدقة تامة لمدينتك دون الحاجة للاتصال بالإنترنت.',
      isEssential: true,
      enabled: locationGranted,
      icon: MapPin,
      actionLabel: locating
        ? 'جاري تحديد الموقع الدقيق...'
        : locationGranted
        ? 'تم التفعيل ✓ • تحديث الموقع الدقيق'
        : 'فتح صفحة إذن الموقع الدقيق وتفعيله',
      onExecute: () => executePermissionRequest('location'),
    },
    {
      id: 'notifications',
      title: 'إذن الإشعارات والتنبيهات الصوتية',
      subtitle: 'إرسال إشعارات الأذان والإقامة والضحى وقيام الليل ومدفع رمضان',
      whyNeeded:
        'يُستخدم لعرض تنبيهات الصلاة والأذكار على شاشة القفل وشريط الإشعارات العلوي مع تشغيل الملف الصوتي المختار كاملاً.',
      isEssential: true,
      enabled: notificationsGranted,
      icon: Bell,
      actionLabel: notificationsGranted
        ? 'تم التفعيل ✓ • إعادة فحص الإشعارات'
        : 'فتح صفحة إشعارات التطبيق وتفعيلها',
      onExecute: () => executePermissionRequest('notifications'),
    },
    {
      id: 'overlay',
      title: 'إذن الظهور فوق التطبيقات الأخرى (SYSTEM_ALERT_WINDOW)',
      subtitle: 'عرض نافذة الأذان العائمة وعداد الإقامة فوق أي تطبيق عند حلول الوقت',
      whyNeeded:
        'يتيح هذا الإذن للتطبيق إظهار نافذة الأذان العائمة وتنبيه الإقامة على الشاشة حتى أثناء استخدامك لتطبيقات أخرى على الهاتف مع إمكانية تحريكها وتصغيرها.',
      isEssential: false,
      enabled: overlayGranted,
      icon: Layers,
      actionLabel: overlayGranted
        ? 'تم التفعيل ✓ • فتح إعدادات الظهور فوق التطبيقات'
        : 'فتح صفحة «الظهور فوق التطبيقات» مباشرة',
      onExecute: () => executePermissionRequest('overlay'),
    },
    {
      id: 'exact_alarm',
      title: 'إذن المنبهات الدقيقة (SCHEDULE_EXACT_ALARM)',
      subtitle: 'جدولة الأذان والنافذة العائمة في الدقيقة والثانية الصحيحة لمواقيت الصلاة',
      whyNeeded:
        'مطلوب في أنظمة أندرويد 12 فما فوق لضمان انطلاق الأذان والنافذة العائمة في وقت الصلاة الدقيق دون تأخير حتى عند إغلاق التطبيق.',
      isEssential: true,
      enabled: exactAlarmGranted,
      icon: Activity,
      actionLabel: exactAlarmGranted
        ? 'تم التفعيل ✓ • فتح إعدادات المنبهات الدقيقة'
        : 'فتح صفحة «المنبهات الدقيقة» مباشرة',
      onExecute: () => executePermissionRequest('exact_alarm'),
    },
    {
      id: 'lock_screen',
      title: 'إذن الظهور على شاشة القفل وإضاءة الشاشة (Full Screen Intent)',
      subtitle: 'عرض واجهة الأذان وعداد الإقامة وإضاءة الشاشة عند قفل الهاتف',
      whyNeeded:
        'يسمح بعرض واجهة الأذان التفاعلية وأزرار أذكار الصلاة والقرآن والقبلة وإضاءة الشاشة تلقائيًا عند دخول وقت الصلاة حتى لو كانت الشاشة مغلقة.',
      isEssential: false,
      enabled: lockScreenGranted,
      icon: Sparkles,
      actionLabel: lockScreenGranted
        ? 'تم التفعيل ✓ • فتح إعدادات الظهور على شاشة القفل'
        : 'فتح إعدادات «الظهور على شاشة القفل» مباشرة',
      onExecute: () => executePermissionRequest('lock_screen'),
    },
    {
      id: 'battery',
      title: 'إذن استثناء التطبيق من قيود توفير الطاقة وتحسين البطارية',
      subtitle: 'منع نظام أندرويد من إيقاف مؤقتات الأذان أثناء وضع توفير البطارية',
      whyNeeded:
        'تقوم بعض الهواتف بإيقاف التطبيقات في الخلفية لتوفير الطاقة مما قد يؤخر صوت الأذان. استثناء تطبيق رفيق المسلم من قيود البطارية يضمن انطلاق الأذان الكامل في ثوانيه الأولى دون أي تأخير.',
      isEssential: false,
      enabled: batteryGranted,
      icon: BatteryCharging,
      actionLabel: batteryGranted
        ? 'تم التفعيل ✓ • فتح صفحة استثناء البطارية'
        : 'فتح صفحة «استثناء تحسينات البطارية» مباشرة',
      onExecute: () => executePermissionRequest('battery'),
    },
    {
      id: 'background',
      title: 'إذن العمل والتشغيل في الخلفية',
      subtitle: 'استمرار عمل مؤقتات الأذان والإقامة والإشعار الدائم عند إغلاق التطبيق',
      whyNeeded:
        'يضمن هذا الإذن بقاء جدولة مواقيت الصلاة والأذان الكامل والإقامة والإشعار الدائم نشطة في خلفية الهاتف حتى بعد إغلاق واجهة التطبيق أو قفل الشاشة.',
      isEssential: true,
      enabled: backgroundGranted,
      icon: Activity,
      actionLabel: backgroundGranted
        ? 'تم التفعيل ✓ • تحديث العمل في الخلفية'
        : 'تفعيل العمل في الخلفية مباشرة',
      onExecute: () => executePermissionRequest('background'),
    },
  ];

  const grantedCount = permissionItems.filter((p) => p.enabled).length;

  return (
    <div className="fixed inset-0 z-50 bg-[#FAF9F5] flex flex-col select-none animate-fadeIn overflow-x-hidden">
      <div className="w-full h-full max-w-2xl mx-auto flex flex-col bg-[#FAF9F5] overflow-x-hidden">
        {/* Top Bar */}
        <div className="bg-white text-[#172A28] p-4 flex items-center justify-between border-b border-gray-100 shadow-xs shrink-0">
          <button
            onClick={handleFinish}
            className="flex items-center gap-1 text-xs font-bold bg-gray-100 hover:bg-gray-200 text-[#172A28] px-3 py-1.5 rounded-full transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
            <span>{isFirstRunWelcome ? 'تخطي واستكمال لاحقاً' : 'رجوع'}</span>
          </button>

          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#104B40]" />
            <h2 className="text-sm sm:text-base font-black font-quran text-[#172A28]">
              {isFirstRunWelcome ? 'مرحباً بك • إعداد أذونات التطبيق' : 'إدارة جميع الأذونات والصلاحيات'}
            </h2>
          </div>

          <button
            onClick={() => {
              refreshStates();
              setToastMsg('تم فحص وتحديث حالة جميع الأذونات تلقائياً بنجاح ✓');
              setTimeout(() => setToastMsg(null), 2500);
            }}
            className="p-2 rounded-full bg-gray-100 hover:bg-gray-200 text-[#104B40] transition-colors cursor-pointer"
            title="إعادة فحص حالة الأذونات"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {toastMsg && (
          <div className="bg-[#104B40] text-white text-xs font-bold py-2 px-4 text-center animate-fadeIn shrink-0">
            {toastMsg}
          </div>
        )}

        {locationResultMsg && (
          <div className="bg-emerald-50 border-b border-emerald-200 text-emerald-950 text-xs font-bold py-2 px-4 text-center animate-fadeIn shrink-0">
            {locationResultMsg}
          </div>
        )}

        <div className="flex-1 overflow-y-auto overflow-x-hidden p-3.5 sm:p-4 space-y-3">
          {/* Summary & Stepper Card */}
          <div className="moazen-widget rounded-2xl p-4 border border-gray-100 shadow-xs space-y-2.5 text-right">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-gray-100 text-[#104B40]">
                المفعّل حالياً: {grantedCount} من {permissionItems.length}
              </span>
              <div className="flex items-center gap-1.5">
                <h3 className="text-xs sm:text-sm font-black text-[#172A28]">
                  إدارة الأذونات المباشرة (توافق كامل مع أندرويد)
                </h3>
                <Sparkles className="w-4 h-4 text-amber-500" />
              </div>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed">
              عند الضغط على منح أي إذن، ينقلك التطبيق{' '}
              <strong className="text-[#104B40]">مباشرة إلى صفحة الإذن المطلوبة</strong> دون توجيهك
              إلى الصفحة الرئيسية لإعدادات الهاتف، مع التحقق التلقائي من حالة الإذن فور عودتك للتطبيق.
            </p>

            <div className="moazen-widget border border-[#C5A059]/35 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-black text-[#104B40]">
                  الخطوة التدريجية {Math.min(stepIdx + 1, permissionItems.length)} من{' '}
                  {permissionItems.length}: {permissionItems[stepIdx]?.title}
                </span>
                <div className="flex items-center gap-1">
                  {permissionItems.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setStepIdx(idx)}
                      className={`w-5 h-1.5 rounded-full transition-all cursor-pointer ${
                        item.enabled
                          ? 'bg-emerald-600'
                          : idx === stepIdx
                          ? 'bg-[#C5A059]'
                          : 'bg-gray-200'
                      }`}
                      title={item.title}
                    />
                  ))}
                </div>
              </div>

              <p className="text-[11px] text-gray-600 leading-relaxed">
                {permissionItems[stepIdx]?.whyNeeded}
              </p>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const current = permissionItems[stepIdx];
                    if (current) current.onExecute();
                    if (stepIdx < permissionItems.length - 1) {
                      setStepIdx((i) => i + 1);
                    }
                  }}
                  className="flex-1 py-2 px-3 rounded-xl bg-[#104B40] hover:bg-[#0B3D35] text-white text-xs font-black cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5 text-amber-300" />
                  <span>
                    {permissionItems[stepIdx]?.enabled
                      ? 'تم التفعيل ✓ • الانتقال للصلاحية التالية'
                      : 'منح الإذن مباشرة ثم التالي'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const current = permissionItems[stepIdx];
                    if (current) {
                      setSkippedMap((prev) => ({ ...prev, [current.id]: true }));
                    }
                    if (stepIdx < permissionItems.length - 1) {
                      setStepIdx((i) => i + 1);
                    }
                  }}
                  className="moazen-widget py-2 px-3 rounded-xl text-gray-700 border border-gray-200 text-xs font-bold cursor-pointer"
                >
                  تخطي
                </button>
              </div>
            </div>

            {lastCheckTime && (
              <div className="text-[10px] text-gray-400 flex items-center justify-end gap-1 pt-1">
                <span>آخر فحص تلقائي لحالة الأذونات: {lastCheckTime}</span>
              </div>
            )}
          </div>

          {/* Individual Permission Cards */}
          {permissionItems.map((item, idx) => {
            const IconComp = item.icon;
            const isConfirming = pendingConfirmKey === item.id;
            const wasAttempted = Boolean(attemptedMap[item.id]);
            const wasSkipped = Boolean(skippedMap[item.id]);

            return (
              <div
                key={item.id}
                className="moazen-widget rounded-2xl p-4 border border-gray-100 shadow-xs space-y-3 text-right transition-all"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="shrink-0">
                    {item.enabled ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                        <CircleCheck className="w-3.5 h-3.5 text-emerald-600" />
                        <span>تم التفعيل ✓</span>
                      </span>
                    ) : wasSkipped ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-600 bg-gray-100 px-2.5 py-1 rounded-full">
                        <span>تم التخطي</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                        <CircleAlert className="w-3.5 h-3.5 text-amber-600" />
                        <span>غير مفعّل</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-start gap-2.5">
                    <div>
                      <div className="flex items-center justify-end gap-1.5">
                        {!item.isEssential && (
                          <span className="text-[9px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full font-bold">
                            اختياري
                          </span>
                        )}
                        <h4 className="text-xs sm:text-sm font-black text-[#172A28]">
                          {idx + 1}. {item.title}
                        </h4>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-0.5">{item.subtitle}</p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-gray-50 border border-gray-100 text-[#104B40] flex items-center justify-center shrink-0">
                      <IconComp className="w-5 h-5" />
                    </div>
                  </div>
                </div>

                <div className="bg-gray-50/80 rounded-xl p-3 border border-gray-100 text-[11px] text-gray-700 leading-relaxed">
                  <span className="font-black text-[#104B40] block mb-0.5">
                    فائدة هذا الإذن ولماذا نحتاجه:
                  </span>
                  {item.whyNeeded}
                </div>

                {isConfirming ? (
                  <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 space-y-2.5 animate-fadeIn">
                    <p className="text-xs font-bold text-amber-950">
                      سيتم نقلك مباشرة إلى صفحة «{item.title}» لتفعيلها، ثم التحقق تلقائياً فور عودتك للتطبيق:
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={item.onExecute}
                        className="flex-1 bg-[#104B40] hover:bg-[#0B3D35] text-white text-xs font-black py-2.5 px-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
                      >
                        <Check className="w-4 h-4 text-[#C5A059]" />
                        <span>منح الإذن (فتح الصفحة مباشرة)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSkippedMap((prev) => ({ ...prev, [item.id]: true }));
                          setPendingConfirmKey(null);
                        }}
                        className="moazen-widget text-gray-700 border border-gray-200 text-xs font-bold py-2.5 px-3.5 rounded-xl cursor-pointer"
                      >
                        تخطي
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (!item.enabled && !wasAttempted) {
                          setPendingConfirmKey(item.id);
                        } else {
                          item.onExecute();
                        }
                      }}
                      className={`flex-1 py-2.5 px-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-2xs ${
                        item.enabled
                          ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200'
                          : 'bg-[#104B40] hover:bg-[#0B3D35] text-white'
                      }`}
                    >
                      {item.enabled ? (
                        <CircleCheck className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Settings className="w-4 h-4 text-[#C5A059]" />
                      )}
                      <span>
                        {!item.enabled && wasAttempted
                          ? 'إعادة المحاولة (فتح صفحة الإذن مباشرة)'
                          : item.actionLabel}
                      </span>
                    </button>

                    {!item.enabled && wasAttempted && (
                      <button
                        type="button"
                        onClick={() => setSkippedMap((prev) => ({ ...prev, [item.id]: true }))}
                        className="py-2.5 px-3.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold cursor-pointer shrink-0"
                      >
                        تخطي
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          <div className="moazen-widget rounded-2xl p-4 border border-gray-100 shadow-xs space-y-2.5">
            <button
              type="button"
              onClick={handleFinish}
              className="w-full py-3 rounded-xl bg-[#104B40] hover:bg-[#0B3D35] text-white text-xs sm:text-sm font-black shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <CircleCheck className="w-4 h-4 text-[#C5A059]" />
              <span>حفظ والعودة إلى التطبيق</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
