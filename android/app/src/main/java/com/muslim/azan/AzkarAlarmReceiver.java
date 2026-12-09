package com.muslim.azan;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;
import android.os.PowerManager;
import android.util.Log;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import com.muslim.azan.service.AzanAudioPolicy;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Triggered by Android AlarmManager even when the app is completely closed or screen is locked.
 * Uses goAsync() to safely keep execution alive until AzkarAudioService starts and rolling
 * 7-day / 48-hour schedules are maintained under Android 15 & 16 background limits.
 */
public class AzkarAlarmReceiver extends BroadcastReceiver {
    private static final String TAG = "AzkarAlarmReceiver";
    private static final String FALLBACK_CHANNEL_ID = AzanAudioPolicy.CHANNEL_AZAN_FALLBACK;
    private static final String FALLBACK_NOTIF_CHANNEL_ID = AzanAudioPolicy.CHANNEL_NOTIF_FALLBACK;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;

        if (RingerRestoreCoordinator.ACTION_RESTORE_RINGER.equals(intent.getAction())) {
            RingerRestoreCoordinator.handleRestoreTrigger(context, System.currentTimeMillis());
            return;
        }

        String section = intent.getStringExtra("section");
        if ("custom_reminder".equals(section)) {
            postPoliteCustomReminderNotification(
                    context,
                    intent.getStringExtra("reminderId"),
                    intent.getStringExtra("title"),
                    intent.getStringExtra("body")
            );
            return;
        }
        if ("did_you_pray".equals(section)) {
            postDidYouPrayReminderNotification(context, intent.getStringExtra("prayerKey"));
            return;
        }

        String prayerKey = intent.getStringExtra("prayerKey");
        String title = intent.getStringExtra("title");
        String body = intent.getStringExtra("body");
        String audioTrackId = intent.getStringExtra("audioTrackId");
        String prayerName = intent.getStringExtra("prayerName");
        String cityName = intent.getStringExtra("cityName");
        int iqamaDurationMinutes = intent.getIntExtra("iqamaDurationMinutes", 15);
        int volumePercent = intent.getIntExtra("volumePercent", 100);
        String alertMode = intent.getStringExtra("alertMode");
        boolean silentDuringPrayer = intent.getBooleanExtra("silentDuringPrayer", false);
        boolean duaAfterPrayerEnabled = intent.getBooleanExtra("duaAfterPrayerEnabled", false);
        String duaAfterVoice = intent.getStringExtra("duaAfterVoice");
        boolean notificationOnly = intent.getBooleanExtra("notificationOnly", false);
        boolean autoPlay = intent.getBooleanExtra("autoPlay", !notificationOnly);
        boolean isTestAlarm = intent.getBooleanExtra("isTestAlarm", false);

        long triggerEpochMs = intent.getLongExtra("triggerEpochMs", 0L);
        long nowMs = System.currentTimeMillis();
        Log.d(TAG, "Alarm triggered for section: " + section + ", prayer: " + prayerName + ", isTest: " + isTestAlarm);

        AlarmScheduleTracker.recordPipelineEvent(
                context,
                AlarmScheduleTracker.STAGE_RECEIVER_ARRIVED,
                section != null ? section : "unknown",
                prayerKey != null ? prayerKey : "",
                (isTestAlarm ? "testAlarm " : "") + "delayMs=" + (triggerEpochMs > 0L ? (nowMs - triggerEpochMs) : 0L),
                nowMs
        );

        // Guard against firing an expired Azan/Iqama/Pre-prayer audio long after its scheduled time
        if (!isTestAlarm && triggerEpochMs > 0L) {
            long delayMs = nowMs - triggerEpochMs;
            long maxAllowedDelayMs = -1L;
            if ("prayer_azan".equals(section)) {
                maxAllowedDelayMs = 15L * 60_000L;
            } else if ("iqama".equals(section) || "prePrayerAlert".equals(section)) {
                maxAllowedDelayMs = 10L * 60_000L;
            }
            if (maxAllowedDelayMs > 0L && delayMs > maxAllowedDelayMs) {
                Log.w(TAG, "Skipping expired/stale alarm (" + section + ", " + prayerKey + ") delayed by " + delayMs + "ms");
                AlarmScheduleTracker.recordPipelineEvent(
                        context,
                        AlarmScheduleTracker.STAGE_FAILED,
                        section,
                        prayerKey != null ? prayerKey : "",
                        "EXPIRED_STALE: delayMs=" + delayMs,
                        nowMs
                );
                return;
            }
        }

        if (isTestAlarm) {
            AlarmScheduleTracker.BackgroundTestStatus prevTest = AlarmScheduleTracker.loadBackgroundTestStatus(context);
            AlarmScheduleTracker.ScheduleMode prevMode = prevTest != null
                    ? prevTest.scheduleMode
                    : AlarmScheduleTracker.ScheduleMode.INEXACT_WHILE_IDLE;
            boolean exactAllowed = prevTest != null && prevTest.exactPermissionGranted;
            long schedAt = prevTest != null ? prevTest.scheduledAtMs : nowMs;
            long trigAt = prevTest != null ? prevTest.triggerAtMs : nowMs;
            AlarmScheduleTracker.saveBackgroundTestStatus(
                    context,
                    new AlarmScheduleTracker.BackgroundTestStatus(
                            "receiver_fired",
                            prevMode,
                            exactAllowed,
                            schedAt,
                            trigAt,
                            nowMs,
                            audioTrackId != null ? audioTrackId : "",
                            "استلم النظام إشارة المنبه في الخلفية",
                            ""
                    )
            );
        }

        SharedPreferences prefs = context.getSharedPreferences("azan_reminders_prefs", Context.MODE_PRIVATE);

        if (!isTestAlarm) {
            if ("salawat".equals(section) && !prefs.getBoolean("salawat_enabled", true)) {
                return;
            }
            if ("morningAzkar".equals(section) && !prefs.getBoolean("morning_azkar_enabled", true)) {
                return;
            }
            if ("eveningAzkar".equals(section) && !prefs.getBoolean("evening_azkar_enabled", true)) {
                return;
            }
            if ("sunrise_alert".equals(section) && !prefs.getBoolean("sunrise_alert_enabled", true)) {
                return;
            }
            if ("sunset_alert".equals(section) && !prefs.getBoolean("sunset_alert_enabled", true)) {
                return;
            }
            if ("friday_kahf".equals(section)
                    || "friday_grooming".equals(section)
                    || "friday_kahf_read".equals(section)) {
                String enabledPrefKey = "friday_kahf".equals(section)
                        ? "friday_kahf_enabled"
                        : ("friday_grooming".equals(section)
                                ? "friday_grooming_enabled"
                                : "friday_kahf_read_enabled");
                if (!prefs.getBoolean(enabledPrefKey, true)) {
                    return;
                }
                String cityTzId = prefs.getString("city_timezone_id", "Africa/Cairo");
                java.util.TimeZone calTz = (cityTzId != null && !cityTzId.trim().isEmpty())
                        ? java.util.TimeZone.getTimeZone(cityTzId.trim())
                        : java.util.TimeZone.getDefault();
                java.util.Calendar cal = java.util.Calendar.getInstance(calTz);
                cal.setTimeInMillis(triggerEpochMs > 0L ? triggerEpochMs : nowMs);
                if (cal.get(java.util.Calendar.DAY_OF_WEEK) != java.util.Calendar.FRIDAY) {
                    return;
                }
            }
            if ("surah_mulk".equals(section) && !prefs.getBoolean("surah_mulk_enabled", true)) {
                return;
            }
            if ("duha_prayer".equals(section) && !prefs.getBoolean("duha_alert_enabled", true)) {
                return;
            }
            if ("qiyamFirstThird".equals(section) && !prefs.getBoolean("qiyam_first_third_enabled", false)) {
                return;
            }
            if ("qiyamMidnight".equals(section) && !prefs.getBoolean("qiyam_midnight_enabled", false)) {
                return;
            }
            if ("qiyamLastThird".equals(section) && !prefs.getBoolean("qiyam_last_third_enabled", true)) {
                return;
            }
        }

        if (!isTestAlarm
                && !AzkarAudioService.canPreemptCurrentPlayback(section)
                && !AzkarAudioService.shouldQueueWhenBlocked(section)) {
            Log.d(TAG, "Skipping duplicate/lower trigger (" + section + ") while active: " + AzkarAudioService.currentSection);
            return;
        }

        // Cooldown deduplication check only (skip for explicit user background tests so repeated tests always fire).
        // For Qiyam periods, enforce once-per-night deduplication anchored to the Islamic night start date.
        // Timestamp/marker is persisted ONLY AFTER startForegroundService/startService succeeds so failed starts
        // never suppress valid retries.
        String dedupKey = null;
        String nightOnceKey = null;
        if (!isTestAlarm) {
            long cooldownMs;
            boolean isNightPeriod = "qiyamFirstThird".equals(section)
                    || "qiyamMidnight".equals(section)
                    || "qiyamLastThird".equals(section);
            if (isNightPeriod) {
                java.util.Calendar anchorCal = java.util.Calendar.getInstance();
                anchorCal.setTimeInMillis(triggerEpochMs > 0L ? triggerEpochMs : nowMs);
                if (anchorCal.get(java.util.Calendar.HOUR_OF_DAY) < 12) {
                    anchorCal.add(java.util.Calendar.DAY_OF_YEAR, -1);
                }
                String nightDateStr = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(anchorCal.getTime());
                nightOnceKey = "last_fired_qiyam_" + section + "_" + nightDateStr;
                if (prefs.getBoolean(nightOnceKey, false)) {
                    Log.d(TAG, "Night-anchored Qiyam period already fired tonight: " + nightOnceKey);
                    return;
                }
            }
            if ("friday_kahf".equals(section)
                    || "friday_grooming".equals(section)
                    || "friday_kahf_read".equals(section)
                    || "surah_mulk".equals(section)) {
                java.util.Calendar secCal = java.util.Calendar.getInstance();
                secCal.setTimeInMillis(triggerEpochMs > 0L ? triggerEpochMs : nowMs);
                String secDateStr = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(secCal.getTime());
                nightOnceKey = "last_fired_" + section + "_" + secDateStr;
                if (prefs.getBoolean(nightOnceKey, false)) {
                    Log.d(TAG, section + " already fired today: " + nightOnceKey);
                    return;
                }
            }
            if ("prayer_azan".equals(section) && prayerName != null) {
                dedupKey = "last_trigger_azan_" + prayerName;
                cooldownMs = 180_000L; // 3 minutes
            } else if ("morningAzkar".equals(section) || "eveningAzkar".equals(section)
                    || "musaharati".equals(section) || "sunrise_alert".equals(section)
                    || "sunset_alert".equals(section) || "duha_prayer".equals(section)
                    || "friday_kahf".equals(section) || "friday_grooming".equals(section)
                    || "friday_kahf_read".equals(section) || "surah_mulk".equals(section)) {
                dedupKey = "last_trigger_" + section;
                cooldownMs = 180_000L; // 3 minutes
            } else if ("salawat".equals(section)) {
                dedupKey = "last_trigger_salawat";
                cooldownMs = 45_000L; // 45 seconds
            } else {
                dedupKey = "last_trigger_" + (section != null ? section : "general") + "_" + (prayerName != null ? prayerName : "");
                cooldownMs = 60_000L;
            }

            long lastFiredMs = prefs.getLong(dedupKey, 0L);
            if (nowMs - lastFiredMs < cooldownMs) {
                Log.d(TAG, "Duplicate rapid trigger skipped for " + dedupKey);
                return;
            }
        }

        PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        final PowerManager.WakeLock wakeLock;
        if (pm != null) {
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "AlMoazen::AlarmReceiverWakeLock");
            wakeLock.setReferenceCounted(false);
            wakeLock.acquire(20_000L);
        } else {
            wakeLock = null;
        }

        Intent serviceIntent = new Intent(context, AzkarAudioService.class);
        serviceIntent.putExtra("section", section);
        serviceIntent.putExtra("prayerKey", prayerKey);
        serviceIntent.putExtra("title", title);
        serviceIntent.putExtra("body", body);
        serviceIntent.putExtra("audioTrackId", audioTrackId);
        serviceIntent.putExtra("prayerName", prayerName);
        serviceIntent.putExtra("cityName", cityName);
        serviceIntent.putExtra("iqamaDurationMinutes", iqamaDurationMinutes);
        serviceIntent.putExtra("volumePercent", volumePercent);
        serviceIntent.putExtra("alertMode", alertMode);
        serviceIntent.putExtra("silentDuringPrayer", silentDuringPrayer);
        serviceIntent.putExtra("duaAfterPrayerEnabled", duaAfterPrayerEnabled);
        serviceIntent.putExtra("duaAfterVoice", duaAfterVoice);
        serviceIntent.putExtra("notificationOnly", notificationOnly);
        serviceIntent.putExtra("autoPlay", autoPlay && !notificationOnly);
        serviceIntent.putExtra("isTestAlarm", isTestAlarm);

        boolean serviceStartSucceeded = false;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(serviceIntent);
            } else {
                context.startService(serviceIntent);
            }
            serviceStartSucceeded = true;
            Log.i(TAG, "Audio service start request accepted for section: " + section);
        } catch (Exception e) {
            serviceStartSucceeded = false;
            boolean isFgsRestricted = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                    && e instanceof android.app.ForegroundServiceStartNotAllowedException;
            boolean isSecurityRestricted = e instanceof SecurityException;
            Log.e(TAG, "Failed to start foreground service from receiver (fgsRestricted=" + isFgsRestricted + "), posting fallback notification", e);
            AlarmScheduleTracker.recordPipelineEvent(
                    context,
                    (isFgsRestricted || isSecurityRestricted)
                            ? AlarmScheduleTracker.STAGE_PERMISSION_FAILURE
                            : AlarmScheduleTracker.STAGE_FAILED,
                    section != null ? section : "unknown",
                    prayerKey != null ? prayerKey : "",
                    "startForegroundService failed (fgsRestricted=" + isFgsRestricted + "): "
                            + (e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName()),
                    nowMs
            );
            if (isTestAlarm) {
                AlarmScheduleTracker.BackgroundTestStatus prevTest = AlarmScheduleTracker.loadBackgroundTestStatus(context);
                AlarmScheduleTracker.saveBackgroundTestStatus(
                        context,
                        new AlarmScheduleTracker.BackgroundTestStatus(
                                "failed",
                                prevTest != null ? prevTest.scheduleMode : AlarmScheduleTracker.ScheduleMode.INEXACT_WHILE_IDLE,
                                prevTest != null && prevTest.exactPermissionGranted,
                                prevTest != null ? prevTest.scheduledAtMs : nowMs,
                                prevTest != null ? prevTest.triggerAtMs : nowMs,
                                nowMs,
                                audioTrackId != null ? audioTrackId : "",
                                "فشل تشغيل خدمة الصوت في الخلفية",
                                "تعذر بدء ForegroundService: " + (e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName())
                        )
                );
            }
            postFallbackNotification(
                    context,
                    section,
                    prayerName,
                    cityName,
                    audioTrackId,
                    volumePercent,
                    title,
                    body
            );
        }

        if (serviceStartSucceeded && !isTestAlarm) {
            SharedPreferences.Editor dedupEd = prefs.edit();
            if (dedupKey != null) {
                dedupEd.putLong(dedupKey, System.currentTimeMillis());
            }
            if (nightOnceKey != null) {
                dedupEd.putBoolean(nightOnceKey, true);
            }
            dedupEd.apply();
        }

        // Rolling schedule maintenance protected by goAsync() on a bounded executor so Android 12-16 does not kill work prematurely
        final PendingResult pendingResult = goAsync();
        final Context appContext = context.getApplicationContext();
        final String triggeredSection = section;
        final ExecutorService executor = Executors.newSingleThreadExecutor();
        try {
            executor.execute(() -> {
                try {
                    long lastRecalc = prefs.getLong("last_recalculated_epoch_ms", 0L);
                    boolean needsPeriodicRecalc = (nowMs - lastRecalc > 6 * 3600 * 1000L);
                    boolean needsSalawatReplenish = false;
                    if ("salawat".equals(triggeredSection) && prefs.getBoolean("salawat_enabled", true)) {
                        int remainingSalawat = countRemainingSalawatAlarms(prefs, nowMs);
                        if (remainingSalawat < 15) {
                            needsSalawatReplenish = true;
                            Log.i(TAG, "Salawat low-water mark reached (" + remainingSalawat + " remaining); replenishing 48h schedule");
                        }
                    }
                    if (needsPeriodicRecalc || needsSalawatReplenish) {
                        Log.d(TAG, "Rolling schedule recalculation triggered by alarm receiver (periodic="
                                + needsPeriodicRecalc + ", salawatReplenish=" + needsSalawatReplenish + ")");
                        BootReceiver.recalculateAndScheduleAll(appContext);
                    }
                } catch (Throwable e) {
                    Log.e(TAG, "Error in rolling schedule maintenance", e);
                } finally {
                    if (wakeLock != null && wakeLock.isHeld()) {
                        try {
                            wakeLock.release();
                        } catch (Exception ignored) {}
                    }
                    if (pendingResult != null) {
                        try {
                            pendingResult.finish();
                        } catch (Exception ignored) {}
                    }
                }
            });
        } catch (Throwable submitEx) {
            Log.e(TAG, "Failed submitting rolling maintenance task", submitEx);
            if (wakeLock != null && wakeLock.isHeld()) {
                try {
                    wakeLock.release();
                } catch (Exception ignored) {}
            }
            if (pendingResult != null) {
                try {
                    pendingResult.finish();
                } catch (Exception ignored) {}
            }
        } finally {
            executor.shutdown();
        }
    }

    private int countRemainingSalawatAlarms(SharedPreferences prefs, long nowMs) {
        if (prefs == null) return 0;
        String raw = prefs.getString("active_schedule_json", null);
        if (raw == null || raw.trim().isEmpty()) return 0;
        try {
            JSONArray arr = new JSONArray(raw);
            int count = 0;
            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.optJSONObject(i);
                if (obj == null) continue;
                if ("salawat".equals(obj.optString("section", "")) && obj.optLong("triggerEpochMs", 0L) > nowMs) {
                    count++;
                }
            }
            return count;
        } catch (Exception ignored) {
            return 0;
        }
    }

    private void postFallbackNotification(
            Context context,
            String section,
            String prayerName,
            String cityName,
            String audioTrackId,
            int volumePercent,
            String title,
            String body
    ) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                AlarmScheduleTracker.recordPipelineEvent(
                        context,
                        AlarmScheduleTracker.STAGE_PERMISSION_FAILURE,
                        section != null ? section : "unknown",
                        "",
                        "POST_NOTIFICATIONS denied; fallback notification skipped",
                        System.currentTimeMillis()
                );
                return;
            }
        }
        try {
            NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager == null) return;

            boolean useAlarmStream = AzanAudioPolicy.shouldUseAlarmStream(section);
            String channelId = useAlarmStream ? FALLBACK_CHANNEL_ID : FALLBACK_NOTIF_CHANNEL_ID;
            int ringtoneType = useAlarmStream ? RingtoneManager.TYPE_ALARM : RingtoneManager.TYPE_NOTIFICATION;
            int audioUsage = AzanAudioPolicy.audioUsageForSection(section);
            String category = AzanAudioPolicy.notificationCategoryForSection(section);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationChannel channel = new NotificationChannel(
                        channelId,
                        useAlarmStream ? "تنبيهات الأذان الاحتياطية" : "تنبيهات الأذكار والصلوات",
                        useAlarmStream ? NotificationManager.IMPORTANCE_HIGH : NotificationManager.IMPORTANCE_DEFAULT
                );
                channel.enableVibration(true);
                channel.setSound(
                        RingtoneManager.getDefaultUri(ringtoneType),
                        new AudioAttributes.Builder()
                                .setUsage(audioUsage)
                                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                                .build()
                );
                manager.createNotificationChannel(channel);
            }

            boolean isPrayerOrIqama = "prayer_azan".equals(section)
                    || "iqama".equals(section)
                    || "prePrayerAlert".equals(section)
                    || "iftar".equals(section);

            String resolvedTitle = title != null && !title.isEmpty() ? title : "رفيق المسلم";
            String resolvedBody = body != null && !body.isEmpty() ? body : "حان موعد الصلاة والأذكار";

            Intent targetIntent = new Intent(context, MainActivity.class);
            if (isPrayerOrIqama) {
                targetIntent.putExtra("open_route", "prayer_times");
            }
            targetIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);

            PendingIntent pendingOpenIntent = PendingIntent.getActivity(
                    context,
                    isPrayerOrIqama ? 4011 : 0,
                    targetIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            int notifId = 3000 + Math.abs((section != null ? section : "fallback").hashCode() % 100);
            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channelId)
                    .setSmallIcon(R.drawable.ic_notification_muslim_plus)
                    .setContentTitle(resolvedTitle)
                    .setContentText(resolvedBody)
                    .setPriority(useAlarmStream ? NotificationCompat.PRIORITY_MAX : NotificationCompat.PRIORITY_HIGH)
                    .setCategory(category)
                    .setSound(RingtoneManager.getDefaultUri(ringtoneType), AzanAudioPolicy.legacyStreamTypeForSection(section))
                    .setAutoCancel(true)
                    .setContentIntent(pendingOpenIntent);
            NotificationVisualResolver.applyRichVisualNotification(
                    context, builder, section, prayerName, resolvedTitle, resolvedBody
            );

            manager.notify(notifId, builder.build());
            AlarmScheduleTracker.recordPipelineEvent(
                    context,
                    AlarmScheduleTracker.STAGE_NOTIFICATION_DELIVERED,
                    section != null ? section : "unknown",
                    "",
                    "fallbackChannel=" + channelId + ", usage=" + (useAlarmStream ? "USAGE_ALARM" : "USAGE_NOTIFICATION"),
                    System.currentTimeMillis()
            );
        } catch (Exception ex) {
            Log.e(TAG, "Failed posting fallback notification", ex);
        }
    }

    private void postPoliteCustomReminderNotification(
            Context context,
            String reminderId,
            String title,
            String body
    ) {
        if (context == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                return;
            }
        }
        try {
            NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager == null) return;

            String channelId = "muslim_plus_gentle_reminders";
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (manager.getNotificationChannel(channelId) == null) {
                    NotificationChannel channel = new NotificationChannel(
                            channelId,
                            "تذكيرات العبادات والمناسك",
                            NotificationManager.IMPORTANCE_DEFAULT
                    );
                    channel.setDescription("تذكيرات لطيفة اختيارية لمتتبع العبادات وقائمة مناسك الحج");
                    manager.createNotificationChannel(channel);
                }
            }

            Intent openIntent = new Intent(context, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(
                    context,
                    7500 + Math.abs((reminderId != null ? reminderId : "custom").hashCode() % 400),
                    openIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            String resolvedTitle = (title != null && !title.isEmpty()) ? title : "تذكير رفيق المسلم";
            String resolvedBody = (body != null && !body.isEmpty()) ? body : "حان موعد التذكير الذي حددته";

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channelId)
                    .setSmallIcon(R.drawable.ic_notification_muslim_plus)
                    .setContentTitle(resolvedTitle)
                    .setContentText(resolvedBody)
                    .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                    .setAutoCancel(true)
                    .setContentIntent(pi);
            NotificationVisualResolver.applyRichVisualNotification(
                    context, builder, "custom_reminder", reminderId, resolvedTitle, resolvedBody
            );

            int notifId = 7600 + Math.abs((reminderId != null ? reminderId : "custom").hashCode() % 400);
            manager.notify(notifId, builder.build());
        } catch (Exception ex) {
            Log.e(TAG, "Failed posting custom reminder notification", ex);
        }
    }

    private void postDidYouPrayReminderNotification(Context context, String prayerKey) {
        if (context == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                return;
            }
        }
        String key = (prayerKey != null && !prayerKey.isEmpty()) ? prayerKey : "fajr";
        SharedPreferences prefs = context.getSharedPreferences("azan_reminders_prefs", Context.MODE_PRIVATE);

        // Respect live per-prayer toggle
        String cfgRaw = prefs.getString("prayer_config_" + key, null);
        if (cfgRaw != null && !cfgRaw.isEmpty()) {
            try {
                JSONObject cfg = new JSONObject(cfgRaw);
                if (!cfg.optBoolean("didYouPrayEnabled", true)) {
                    return;
                }
            } catch (Exception ignored) {}
        }

        // Daily once-per-day per-prayer deduplication
        String dateStr = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        String dedupPrefKey = "did_pray_reminded_" + dateStr + "_" + key;
        if (prefs.getBoolean(dedupPrefKey, false)) {
            return;
        }
        prefs.edit().putBoolean(dedupPrefKey, true).apply();

        String lang = prefs.getString("app_language", "ar");
        boolean isEnglish = "en".equals(lang);

        String title;
        String body;
        if (isEnglish) {
            title = "Have you prayed?";
            String enName;
            switch (key) {
                case "fajr": enName = "Fajr"; break;
                case "sunrise": enName = "Sunrise"; break;
                case "duha": enName = "Duha"; break;
                case "dhuhr": enName = "Dhuhr"; break;
                case "asr": enName = "Asr"; break;
                case "maghrib": enName = "Maghrib"; break;
                case "isha": enName = "Isha"; break;
                default: enName = "this prayer"; break;
            }
            body = "Have you prayed " + enName + "?";
        } else {
            title = "هل صليت؟";
            String arName;
            switch (key) {
                case "fajr": arName = "الفجر"; break;
                case "sunrise": arName = "الشروق"; break;
                case "duha": arName = "الضحى"; break;
                case "dhuhr": arName = "الظهر"; break;
                case "asr": arName = "العصر"; break;
                case "maghrib": arName = "المغرب"; break;
                case "isha": arName = "العشاء"; break;
                default: arName = "الصلاة"; break;
            }
            body = "هل صليت " + arName + "؟";
        }

        try {
            NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager == null) return;

            String channelId = "muslim_plus_prayer_checkin";
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (manager.getNotificationChannel(channelId) == null) {
                    NotificationChannel channel = new NotificationChannel(
                            channelId,
                            isEnglish ? "Prayer Check-in Reminders" : "تذكير «هل صليت؟»",
                            NotificationManager.IMPORTANCE_DEFAULT
                    );
                    channel.setDescription(
                            isEnglish
                                    ? "Gentle post-prayer check-in reminders"
                                    : "تذكير لطيف للتحقق من أداء الصلاة في وقتها"
                    );
                    manager.createNotificationChannel(channel);
                }
            }

            Intent openIntent = new Intent(context, MainActivity.class);
            openIntent.putExtra("open_route", "prayer_times");
            openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(
                    context,
                    8100 + Math.abs(key.hashCode() % 50),
                    openIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channelId)
                    .setSmallIcon(R.drawable.ic_notification_muslim_plus)
                    .setContentTitle(title)
                    .setContentText(body)
                    .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                    .setAutoCancel(true)
                    .setContentIntent(pi);
            NotificationVisualResolver.applyRichVisualNotification(
                    context, builder, "did_you_pray", key, title, body
            );

            int notifId = 8200 + Math.abs(key.hashCode() % 50);
            manager.notify(notifId, builder.build());
        } catch (Exception ex) {
            Log.e(TAG, "Failed posting did-you-pray notification", ex);
        }
    }
}
