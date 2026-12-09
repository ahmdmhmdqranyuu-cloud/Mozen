package com.muslim.azan;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.util.Log;

import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;

import com.muslim.azan.service.AudioFocusStateMachine;
import com.muslim.azan.service.AzanAudioPolicy;
import com.muslim.azan.service.FifoAudioQueue;
import com.muslim.azan.service.NativeAudioPlayerManager;
import com.muslim.azan.service.VolumeKeyStopPolicy;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Standard Android Foreground Service:
 * - Plays Azan (USAGE_ALARM), Iqama, Salawat, and Azkar (USAGE_NOTIFICATION) audio safely in the background.
 * - Posts notifications on dedicated Prayer Alarm vs Ordinary Notification channels routing directly into MainActivity.
 * - Includes bounded MediaPlayer retry recovery, AudioFocus handling, Android 12-16 FGS guards, and structured diagnostics.
 */
public class AzkarAudioService extends Service implements MediaPlayer.OnCompletionListener, MediaPlayer.OnErrorListener {
    private static final String TAG = "AzkarAudioService";
    private static final String AUDIO_LOG_TAG = "RafeeqAudio";
    private static final String CHANNEL_ID = AzanAudioPolicy.CHANNEL_AZAN_PLAYBACK;
    private static final String ALERT_CHANNEL_ID = AzanAudioPolicy.CHANNEL_AZAN_ALERT;
    private static final String NOTIF_CHANNEL_ID = AzanAudioPolicy.CHANNEL_NOTIF_PLAYBACK;
    private static final String NOTIF_ALERT_CHANNEL_ID = AzanAudioPolicy.CHANNEL_NOTIF_ALERT;
    private static final int NOTIFICATION_ID = 1001;
    private static final int MAX_PLAYBACK_RETRIES = 2;

    public static final String ACTION_STOP_AUDIO = "com.muslim.azan.ACTION_STOP_AUDIO";
    public static final String ACTION_STOP_SECTION = "com.muslim.azan.ACTION_STOP_SECTION";
    public static final String ACTION_MUTE_AUDIO_ONLY = "com.muslim.azan.ACTION_MUTE_AUDIO_ONLY";
    public static final String ACTION_AUDIO_STATE_CHANGED = "com.muslim.azan.AUDIO_STATE_CHANGED";

    public static volatile boolean isPlayingNow = false;
    public static volatile String currentSection = "";
    public static volatile String activeTrackLabel = "";
    public static volatile String lastAudioError = null;

    public static boolean isAzanOrPrayerAlertPlaying() {
        return isPlayingNow && VolumeKeyStopPolicy.isAzanOrPrayerAlertSection(currentSection);
    }

    public static int getSectionPriority(String sec) {
        if (sec == null) return 0;
        switch (sec) {
            case "prayer_azan":
                return 5;
            case "iqama":
                return 4;
            case "prePrayerAlert":
            case "duha_prayer":
            case "sunrise_alert":
            case "sunset_alert":
                return 3;
            case "morningAzkar":
            case "eveningAzkar":
            case "friday_kahf":
            case "friday_grooming":
            case "friday_kahf_read":
            case "surah_mulk":
            case "musaharati":
            case "iftar":
            case "dua_after":
            case "qiyamFirstThird":
            case "qiyamMidnight":
            case "qiyamLastThird":
            case "qiyamCustom":
                return 2;
            case "salawat":
                return 1;
            default:
                return 0;
        }
    }

    public static boolean canPreemptCurrentPlayback(String incomingSection) {
        if (!isPlayingNow) return true;
        int incoming = getSectionPriority(incomingSection);
        int current = getSectionPriority(currentSection);
        // Active Azan (5) must NEVER be interrupted by a duplicate Azan or equal/lower alert
        if (current >= 5 && incoming <= current) {
            return false;
        }
        // Only strictly higher-priority triggers preempt running playback
        return incoming > current;
    }

    public static boolean shouldQueueWhenBlocked(String incomingSection) {
        if (incomingSection == null) return false;
        switch (incomingSection) {
            case "morningAzkar":
            case "eveningAzkar":
            case "salawat":
            case "musaharati":
            case "iftar":
            case "dua_after":
            case "prePrayerAlert":
            case "sunrise_alert":
            case "sunset_alert":
            case "friday_kahf":
            case "friday_grooming":
            case "friday_kahf_read":
            case "surah_mulk":
            case "duha_prayer":
            case "qiyamFirstThird":
            case "qiyamMidnight":
            case "qiyamLastThird":
            case "qiyamCustom":
                return true;
            default:
                return false;
        }
    }

    private static final AtomicInteger QUEUE_SEQ = new AtomicInteger(0);
    private final FifoAudioQueue<Intent> pendingAudioQueue = new FifoAudioQueue<>(20);
    private final AudioFocusStateMachine focusStateMachine = new AudioFocusStateMachine();
    private volatile boolean currentIsTestAlarm = false;
    private volatile boolean pendingDelayedAudioFocusStart = false;
    private volatile boolean pendingShortToneMode = false;
    private volatile String pendingTrackTitle = "";
    private volatile String pendingResolvedFileName = "";
    private volatile String pendingVolumeWarning = null;
    private volatile String currentAudioTrackId = "";
    private float currentScalarVolume = 1.0f;

    private boolean currentDuaAfterPrayerEnabled = false;
    private String currentDuaAfterVoice = "dua_after_azan";
    private int currentVolumePercent = 100;
    private String currentPrayerName = "";
    private String currentPrayerKey = "";
    private volatile Intent currentPlaybackIntentSnapshot = null;
    private volatile String pendingTrackBody = "";
    private volatile int retryAttempt = 0;

    private MediaPlayer mediaPlayer;
    private PowerManager.WakeLock wakeLock;
    private AudioManager audioManager;
    private AudioFocusRequest audioFocusRequest;

    private final Handler mainHandler =
            new Handler(Looper.getMainLooper());

    private final Runnable shortToneStopRunnable = this::handleShortToneTimeout;
    private final Runnable delayedFocusFallbackRunnable = this::handleDelayedFocusTimeout;
    private final Runnable retryPlaybackRunnable = this::executePlaybackRetry;

    private final AudioManager.OnAudioFocusChangeListener
            audioFocusChangeListener = this::handleAudioFocusChange;

    private void logPlaybackStage(String stage, String section, String detail) {
        logPlaybackStage(stage, section, detail, null);
    }

    private void logPlaybackStage(String stage, String section, String detail, Throwable error) {
        String safeStage = (stage != null && !stage.isEmpty()) ? stage : "UNKNOWN";
        String safeSection = (section != null && !section.isEmpty())
                ? section
                : ((currentSection != null && !currentSection.isEmpty()) ? currentSection : "unknown");
        String safePrayer = (currentPrayerKey != null && !currentPrayerKey.isEmpty()) ? currentPrayerKey : "-";
        String safeFile = (pendingResolvedFileName != null && !pendingResolvedFileName.isEmpty())
                ? pendingResolvedFileName
                : ((currentAudioTrackId != null && !currentAudioTrackId.isEmpty()) ? currentAudioTrackId : "-");
        String safeDetail = detail != null ? detail : "";
        String message = "AUDIO_PIPELINE | stage=" + safeStage
                + " | section=" + safeSection
                + " | prayerKey=" + safePrayer
                + " | file=" + safeFile
                + " | ts=" + System.currentTimeMillis()
                + " | detail=" + safeDetail;
        if (error != null) {
            Log.e(AUDIO_LOG_TAG, message, error);
        } else {
            Log.i(AUDIO_LOG_TAG, message);
        }
    }

    private void handleShortToneTimeout() {
        if (mediaPlayer != null) {
            stopServiceCleanly();
        }
    }

    private void executePlaybackRetry() {
        if (retryAttempt <= 0 || retryAttempt > MAX_PLAYBACK_RETRIES) {
            finishWithVisualFallback(pendingTrackTitle, pendingTrackBody, currentSection);
            return;
        }
        String nextTrack = (retryAttempt >= MAX_PLAYBACK_RETRIES)
                ? AzanAudioPolicy.defaultFallbackForSection(currentSection)
                : currentAudioTrackId;
        AlarmScheduleTracker.recordPipelineEvent(
                this,
                AlarmScheduleTracker.STAGE_RETRY_ATTEMPT,
                currentSection,
                currentPrayerKey,
                "attempt=" + retryAttempt + "/" + MAX_PLAYBACK_RETRIES + ", track=" + nextTrack,
                System.currentTimeMillis()
        );
        playAudioSafely(
                nextTrack,
                currentSection,
                pendingTrackTitle,
                pendingTrackBody,
                currentVolumePercent,
                pendingShortToneMode
        );
    }

    private boolean scheduleBoundedRetry(String reason) {
        if (retryAttempt >= MAX_PLAYBACK_RETRIES) {
            return false;
        }
        retryAttempt++;
        Log.w(TAG, "Scheduling bounded audio retry " + retryAttempt + "/" + MAX_PLAYBACK_RETRIES + " for " + currentSection + ": " + reason);
        AlarmScheduleTracker.recordPipelineEvent(
                this,
                AlarmScheduleTracker.STAGE_RETRY_ATTEMPT,
                currentSection,
                currentPrayerKey,
                "scheduledRetry=" + retryAttempt + "/" + MAX_PLAYBACK_RETRIES + ", reason=" + reason,
                System.currentTimeMillis()
        );
        stopAudioAndCleanUp();
        mainHandler.removeCallbacks(retryPlaybackRunnable);
        mainHandler.postDelayed(retryPlaybackRunnable, 650L);
        return true;
    }

    private void handleDelayedFocusTimeout() {
        if (!pendingDelayedAudioFocusStart || mediaPlayer == null) return;
        pendingDelayedAudioFocusStart = false;
        boolean useAlarm = AzanAudioPolicy.shouldUseAlarmStream(currentSection);
        String streamLabel = useAlarm ? "USAGE_ALARM" : "USAGE_NOTIFICATION";
        Log.w(TAG, "Delayed AudioFocus timeout reached; starting playback directly on " + streamLabel);
        String warn = mergeWarnings(pendingVolumeWarning, "تأخر التركيز الصوتي — تم تشغيل التنبيه على قناة (" + streamLabel + ")");
        try {
            mediaPlayer.setVolume(currentScalarVolume, currentScalarVolume);
            if (!mediaPlayer.isPlaying()) {
                mediaPlayer.start();
            }
            retryAttempt = 0;
            Log.i(TAG, "PLAYBACK_STARTED: " + pendingResolvedFileName + " (delayedFocusFallback)");
            logPlaybackStage("PLAYBACK_STARTED", currentSection, "mode=delayedFocusFallback, stream=" + streamLabel);
            AlarmScheduleTracker.recordPipelineEvent(
                    this,
                    AlarmScheduleTracker.STAGE_PLAYBACK_STARTED,
                    currentSection,
                    currentPrayerKey,
                    "delayedFocusFallback: " + pendingResolvedFileName,
                    System.currentTimeMillis()
            );
            if (pendingShortToneMode) {
                mainHandler.removeCallbacks(shortToneStopRunnable);
                mainHandler.postDelayed(shortToneStopRunnable, 12_000L);
            }
            publishAudioState(true, pendingTrackTitle + " (" + pendingResolvedFileName + ")", warn);
            AlarmScheduleTracker.saveAudioDiagnostic(
                    this,
                    new AlarmScheduleTracker.AudioPlaybackDiagnostic(
                            currentAudioTrackId,
                            pendingResolvedFileName,
                            currentSection,
                            AudioManager.AUDIOFOCUS_REQUEST_DELAYED,
                            warn,
                            false,
                            true,
                            true,
                            "",
                            System.currentTimeMillis()
                    )
            );
        } catch (Exception e) {
            Log.e(TAG, "Delayed focus fallback start failed", e);
            logPlaybackStage("PLAYBACK_FAILED", currentSection, "delayedFocusFallback error: " + e.getMessage(), e);
            AlarmScheduleTracker.recordPipelineEvent(
                    this,
                    AlarmScheduleTracker.STAGE_FAILED,
                    currentSection,
                    currentPrayerKey,
                    "delayedFocusFallback error: " + e.getMessage(),
                    System.currentTimeMillis()
            );
            stopServiceCleanly();
        }
    }

    private void handleAudioFocusChange(int focusChange) {
        if (focusChange == AudioManager.AUDIOFOCUS_GAIN && pendingDelayedAudioFocusStart) {
            pendingDelayedAudioFocusStart = false;
            mainHandler.removeCallbacks(delayedFocusFallbackRunnable);
            logPlaybackStage("AUDIO_FOCUS_GRANTED", currentSection, "delayedFocusGain");
            try {
                if (mediaPlayer != null) {
                    mediaPlayer.setVolume(currentScalarVolume, currentScalarVolume);
                    if (!mediaPlayer.isPlaying()) {
                        mediaPlayer.start();
                    }
                    Log.i(TAG, "PLAYBACK_STARTED: " + pendingResolvedFileName + " (focusGained)");
                    logPlaybackStage("PLAYBACK_STARTED", currentSection, "mode=focusGained");
                    AlarmScheduleTracker.recordPipelineEvent(
                            this,
                            AlarmScheduleTracker.STAGE_PLAYBACK_STARTED,
                            currentSection,
                            currentPrayerKey,
                            "focusGained: " + pendingResolvedFileName,
                            System.currentTimeMillis()
                    );
                    if (pendingShortToneMode) {
                        mainHandler.removeCallbacks(shortToneStopRunnable);
                        mainHandler.postDelayed(shortToneStopRunnable, 12_000L);
                    }
                    publishAudioState(true, pendingTrackTitle + " (" + pendingResolvedFileName + ")", pendingVolumeWarning);
                }
            } catch (Exception e) {
                Log.e(TAG, "Audio focus resume failed", e);
                logPlaybackStage("PLAYBACK_FAILED", currentSection, "focusResumeFailed: " + e.getMessage(), e);
                stopServiceCleanly();
            }
            return;
        }
        boolean playing = false;
        try {
            playing = mediaPlayer != null && mediaPlayer.isPlaying();
        } catch (Exception ignored) {}
        AudioFocusStateMachine.FocusAction action = focusStateMachine.onFocusChange(
                focusChange,
                playing,
                getSectionPriority(currentSection) >= 5
        );
        switch (action) {
            case STOP_PERMANENT:
                pendingDelayedAudioFocusStart = false;
                stopServiceCleanly();
                break;
            case PAUSE_TRANSIENT:
                try {
                    if (mediaPlayer != null && mediaPlayer.isPlaying()) {
                        mediaPlayer.pause();
                    }
                } catch (Exception ignored) {}
                break;
            case DUCK_VOLUME:
                try {
                    if (mediaPlayer != null) {
                        float ducked = Math.min(0.25f, currentScalarVolume);
                        mediaPlayer.setVolume(ducked, ducked);
                    }
                } catch (Exception ignored) {}
                break;
            case RESUME_AFTER_TRANSIENT:
                try {
                    if (mediaPlayer != null) {
                        mediaPlayer.setVolume(currentScalarVolume, currentScalarVolume);
                        if (!mediaPlayer.isPlaying()) {
                            mediaPlayer.start();
                        }
                    }
                } catch (Exception ignored) {}
                break;
            case RESTORE_VOLUME_ONLY:
                try {
                    if (mediaPlayer != null) {
                        mediaPlayer.setVolume(currentScalarVolume, currentScalarVolume);
                    }
                } catch (Exception ignored) {}
                break;
            case NONE:
            default:
                break;
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannels();

        Notification initialNotification = buildNotification("رفيق المسلم", "جاري تشغيل التنبيه...", "");
        startForegroundCompat(initialNotification, "");

        PowerManager powerManager = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (powerManager != null) {
            wakeLock = powerManager.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "AlMoazen::AudioPlaybackWakeLock");
            wakeLock.setReferenceCounted(false);
            wakeLock.acquire(5 * 60 * 1000L);
        }

        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        logPlaybackStage("SERVICE_CREATED", "", "foregroundNotificationAndWakeLockReady");
    }

    private boolean startForegroundCompat(Notification notification, String section) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(NOTIFICATION_ID, notification);
            }
            return true;
        } catch (Exception e) {
            boolean isFgsRestricted = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                    && e instanceof android.app.ForegroundServiceStartNotAllowedException;
            Log.e(TAG, "startForegroundCompat blocked (fgsRestricted=" + isFgsRestricted + ")", e);
            AlarmScheduleTracker.recordPipelineEvent(
                    this,
                    AlarmScheduleTracker.STAGE_PERMISSION_FAILURE,
                    (section != null && !section.isEmpty()) ? section : currentSection,
                    currentPrayerKey,
                    "startForegroundCompat failed: " + (e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName()),
                    System.currentTimeMillis()
            );
            return false;
        }
    }

    private void ensureWakeLockHeld() {
        if (wakeLock != null && !wakeLock.isHeld()) {
            try {
                wakeLock.acquire(5 * 60 * 1000L);
            } catch (Exception ignored) {}
        }
    }

    private void publishAudioState(boolean playing, String label, String error) {
        isPlayingNow = playing;
        activeTrackLabel = label != null ? label : "";
        lastAudioError = error;
        try {
            Intent b = new Intent(ACTION_AUDIO_STATE_CHANGED);
            b.setPackage(getPackageName());
            b.putExtra("playing", playing);
            b.putExtra("label", activeTrackLabel);
            b.putExtra("error", error);
            sendBroadcast(b);
        } catch (Exception ignored) {}
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            stopServiceCleanly();
            return START_NOT_STICKY;
        }

        String action = intent.getAction();
        if (ACTION_STOP_AUDIO.equals(action) || ACTION_MUTE_AUDIO_ONLY.equals(action)) {
            stopServiceCleanly();
            return START_NOT_STICKY;
        }
        if (ACTION_STOP_SECTION.equals(action)) {
            String targetSection = intent.getStringExtra("section");
            if (targetSection != null && !targetSection.isEmpty()) {
                int purged = pendingAudioQueue.removeWhere(queued -> targetSection.equals(queued.getStringExtra("section")));
                AlarmScheduleTracker.recordPipelineEvent(
                        this,
                        AlarmScheduleTracker.STAGE_SERVICE_STOPPED,
                        targetSection,
                        "manual_stop",
                        "ACTION_STOP_SECTION purgedQueued=" + purged + ", activeSection=" + currentSection,
                        System.currentTimeMillis()
                );
                if (targetSection.equals(currentSection)) {
                    stopServiceCleanly();
                } else if (!isPlayingNow) {
                    stopSelf();
                }
            }
            return START_NOT_STICKY;
        }

        mainHandler.removeCallbacks(shortToneStopRunnable);
        ensureWakeLockHeld();

        String section = intent.getStringExtra("section");
        boolean isTestAlarm = intent.getBooleanExtra("isTestAlarm", false);
        String pKeyExtra = intent.getStringExtra("prayerKey");
        String trackPreview = intent.getStringExtra("audioTrackId");

        Log.i(TAG, "SERVICE_STARTED: section=" + (section != null ? section : "unknown")
                + ", prayer=" + (pKeyExtra != null ? pKeyExtra : "")
                + ", track=" + (trackPreview != null ? trackPreview : "")
                + ", isTest=" + isTestAlarm);
        logPlaybackStage(
                "SERVICE_STARTED",
                section,
                "prayer=" + (pKeyExtra != null ? pKeyExtra : "")
                        + ", track=" + (trackPreview != null ? trackPreview : "")
                        + ", isTest=" + isTestAlarm
        );

        AlarmScheduleTracker.recordPipelineEvent(
                this,
                AlarmScheduleTracker.STAGE_SERVICE_STARTED,
                section != null ? section : "unknown",
                pKeyExtra != null ? pKeyExtra : "",
                isTestAlarm ? "testAlarm" : "scheduled",
                System.currentTimeMillis()
        );

        if (!isTestAlarm && !canPreemptCurrentPlayback(section)) {
            int currentPriority = getSectionPriority(currentSection);
            int incomingPriority = getSectionPriority(section);
            logPlaybackStage(
                    "AUDIO_PRIORITY_DENIED",
                    section,
                    "blockedBy=" + currentSection + "(p=" + currentPriority + "), incomingPriority=" + incomingPriority
            );
            if (shouldQueueWhenBlocked(section)) {
                String pKey = pKeyExtra;
                String queueKey = (section != null ? section : "unknown") + "_"
                        + (pKey != null ? pKey : "") + "_"
                        + System.currentTimeMillis() + "_"
                        + QUEUE_SEQ.incrementAndGet();
                pendingAudioQueue.enqueuePrioritized(queueKey, new Intent(intent), incomingPriority);
                logPlaybackStage(
                        "AUDIO_RESCHEDULED",
                        section,
                        "deferredPriority=" + incomingPriority + ", queueSize=" + pendingAudioQueue.size()
                );
                Log.d(TAG, "Priority-queued deferred audio trigger (" + section + "), queueSize=" + pendingAudioQueue.size());
            } else {
                Log.d(TAG, "Ignoring lower/equal-priority audio trigger (" + section + ") while " + currentSection + " is active");
            }
            return START_NOT_STICKY;
        }

        // Strict 3-Tier Arbitration: when preempting a running lower-priority sound (e.g. Salawat/Azkar),
        // preserve eligible interrupted playback in pendingAudioQueue so it resumes/reschedules after higher priority ends.
        String prevSection = currentSection;
        Intent prevIntent = currentPlaybackIntentSnapshot;
        boolean wasPreemptingActive = isPlayingNow && prevSection != null && !prevSection.isEmpty()
                && getSectionPriority(section) > getSectionPriority(prevSection);
        if (wasPreemptingActive) {
            logPlaybackStage(
                    "AUDIO_INTERRUPTED",
                    prevSection,
                    "preemptedBy=" + (section != null ? section : "unknown") + "(p=" + getSectionPriority(section) + ")"
            );
            if (!currentIsTestAlarm && prevIntent != null && shouldQueueWhenBlocked(prevSection)
                    && !prevIntent.getBooleanExtra("resumedAfterInterrupt", false)) {
                Intent resumeIntent = new Intent(prevIntent);
                resumeIntent.putExtra("resumedAfterInterrupt", true);
                int prevPriority = getSectionPriority(prevSection);
                String resumeKey = "resume_" + prevSection + "_"
                        + (currentPrayerKey != null ? currentPrayerKey : "") + "_"
                        + System.currentTimeMillis() + "_"
                        + QUEUE_SEQ.incrementAndGet();
                pendingAudioQueue.enqueuePrioritized(resumeKey, resumeIntent, prevPriority);
                logPlaybackStage(
                        "AUDIO_RESCHEDULED",
                        prevSection,
                        "queuedResumeAfterHigherPriorityFinish queueSize=" + pendingAudioQueue.size()
                );
            }
        }

        currentIsTestAlarm = isTestAlarm;
        currentPlaybackIntentSnapshot = new Intent(intent);
        retryAttempt = 0;
        mainHandler.removeCallbacks(retryPlaybackRunnable);
        logPlaybackStage(
                "AUDIO_PRIORITY_GRANTED",
                section,
                "priority=" + getSectionPriority(section) + ", resumed=" + intent.getBooleanExtra("resumedAfterInterrupt", false)
        );
        String incomingTrackId = intent.getStringExtra("audioTrackId");
        currentAudioTrackId = incomingTrackId != null ? incomingTrackId : "";
        currentSection = section != null ? section : "";
        currentPrayerKey = pKeyExtra != null ? pKeyExtra : "";
        String title = intent.getStringExtra("title");
        String body = intent.getStringExtra("body");
        String audioTrackId = incomingTrackId;
        String prayerName = intent.getStringExtra("prayerName");
        String cityName = intent.getStringExtra("cityName");
        int iqamaDurationMinutes = intent.getIntExtra("iqamaDurationMinutes", 15);
        int volumePercent = intent.getIntExtra("volumePercent", 100);
        String alertMode = intent.getStringExtra("alertMode");
        if (alertMode == null || alertMode.isEmpty()) alertMode = "full_azan";
        boolean silentDuringPrayer = intent.getBooleanExtra("silentDuringPrayer", false);
        boolean duaAfterPrayerEnabled = intent.getBooleanExtra("duaAfterPrayerEnabled", false);
        String duaAfterVoice = intent.getStringExtra("duaAfterVoice");
        boolean notificationOnlyExtra = intent.getBooleanExtra("notificationOnly", false);
        boolean autoPlay = intent.getBooleanExtra("autoPlay", !notificationOnlyExtra);
        if (notificationOnlyExtra) {
            autoPlay = false;
        }

        currentVolumePercent = volumePercent;
        currentDuaAfterVoice = (duaAfterVoice != null && !duaAfterVoice.trim().isEmpty()) ? duaAfterVoice.trim() : "dua_after_azan";
        currentDuaAfterPrayerEnabled = duaAfterPrayerEnabled && ("prayer_azan".equals(section) || "iqama".equals(section));
        currentPrayerName = prayerName != null ? prayerName : "";

        if (title == null || title.isEmpty()) {
            if ("prayer_azan".equals(section) && prayerName != null) {
                title = "حان الآن موعد أذان " + prayerName;
            } else if ("iqama".equals(section) && prayerName != null) {
                title = "حان وقت إقامة صلاة " + prayerName;
            } else if ("prePrayerAlert".equals(section) && prayerName != null) {
                title = "اقتربت صلاة " + prayerName;
            } else if ("sunrise_alert".equals(section)) {
                title = "حان الآن وقت شروق الشمس";
            } else if ("sunset_alert".equals(section)) {
                title = "تذكير الغروب والتسبيح";
            } else if ("friday_kahf".equals(section)) {
                title = "سورة الكهف – الآيات ١ إلى ٣";
            } else if ("friday_grooming".equals(section)) {
                title = "سنن يوم الجمعة • التطيب والغسل والتبكير";
            } else if ("friday_kahf_read".equals(section)) {
                title = "تذكير قراءة سورة الكهف يوم الجمعة";
            } else if ("surah_mulk".equals(section)) {
                title = "ورد سورة الملك اليومي • المنجية من عذاب القبر";
            } else if ("morningAzkar".equals(section)) {
                title = "أذكار الصباح المباركة";
            } else if ("eveningAzkar".equals(section)) {
                title = "أذكار المساء المباركة";
            } else if ("salawat".equals(section)) {
                title = "الصلاة والسلام على رسول الله ﷺ";
            } else if ("musaharati".equals(section)) {
                title = "نداء المسحراتي المبارك";
            } else if ("iftar".equals(section)) {
                title = "موعد أذان المغرب والإفطار";
            } else if ("duha_prayer".equals(section)) {
                title = "حان الآن وقت صلاة الضحى";
            } else if ("qiyamFirstThird".equals(section)) {
                title = "قيام الليل • الثلث الأول من الليل";
            } else if ("qiyamMidnight".equals(section)) {
                title = "قيام الليل • منتصف الليل الشرعي";
            } else if ("qiyamLastThird".equals(section)) {
                title = "قيام الليل والأسحار • الثلث الأخير";
            } else if ("qiyamCustom".equals(section)) {
                title = "تنبيه قيام الليل • ورد المناجاة";
            } else if ("dua_after".equals(section)) {
                title = "الدعاء القصير بعد الأذان";
            } else {
                title = "رفيق المسلم";
            }
        }

        if (body == null || body.isEmpty()) {
            if (cityName != null && !cityName.isEmpty()) {
                body = "حسب التوقيت المحلي لمدينة " + cityName;
            } else {
                body = "«أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ»";
            }
        }

        SharedPreferences prefs = getSharedPreferences("azan_reminders_prefs", Context.MODE_PRIVATE);
        boolean azanSoundEnabled = prefs.getBoolean("azanSoundEnabled", true);
        boolean fajrSoundEnabled = prefs.getBoolean("fajr_sound_enabled", azanSoundEnabled);
        boolean azkarSoundEnabled = prefs.getBoolean("azkar_sound_enabled", true);
        boolean iqamaEnabled = prefs.getBoolean("iqama_enabled", true);
        boolean prePrayerAlertEnabled = prefs.getBoolean("pre_prayer_alert_enabled", true);

        if (silentDuringPrayer && !isTestAlarm && ("prayer_azan".equals(section) || "prePrayerAlert".equals(section))) {
            int durationMin = iqamaDurationMinutes > 0 ? iqamaDurationMinutes : 15;
            RingerRestoreCoordinator.beginSilentDuringPrayer(this, durationMin, System.currentTimeMillis());
        }

        boolean modePlaysSound = !"silent".equals(alertMode) && !"vibrate_only".equals(alertMode);
        String incomingPrayerKey = intent.getStringExtra("prayerKey");
        Boolean perPrayerSoundOverride = null;
        Boolean perPrayerPreAlertOverride = null;
        Boolean perPrayerIqamaOverride = null;
        String perPrayerIqamaVoiceOverride = null;
        String perPrayerAlertModeOverride = null;
        if (incomingPrayerKey != null && !incomingPrayerKey.isEmpty()) {
            String cfgRaw = prefs.getString("prayer_config_" + incomingPrayerKey, null);
            if (cfgRaw != null && !cfgRaw.isEmpty()) {
                try {
                    org.json.JSONObject cfgObj = new org.json.JSONObject(cfgRaw);
                    if (cfgObj.has("soundEnabled")) {
                        perPrayerSoundOverride = cfgObj.optBoolean("soundEnabled");
                    }
                    if (cfgObj.has("preAlertEnabled")) {
                        perPrayerPreAlertOverride = cfgObj.optBoolean("preAlertEnabled");
                    }
                    if (cfgObj.has("iqamaEnabled")) {
                        perPrayerIqamaOverride = cfgObj.optBoolean("iqamaEnabled");
                    }
                    if (cfgObj.has("iqamaVoice")) {
                        perPrayerIqamaVoiceOverride = cfgObj.optString("iqamaVoice", null);
                    }
                    if (cfgObj.has("alertMode")) {
                        perPrayerAlertModeOverride = cfgObj.optString("alertMode", null);
                    }
                } catch (Exception ignored) {}
            }
        }
        boolean sectionGlobalAllowed = true;
        if ("prayer_azan".equals(section)) {
            if ("silent".equals(perPrayerAlertModeOverride) || "vibrate_only".equals(perPrayerAlertModeOverride)) {
                modePlaysSound = false;
            }
            if (perPrayerSoundOverride != null) {
                sectionGlobalAllowed = perPrayerSoundOverride.booleanValue();
            } else {
                sectionGlobalAllowed = "fajr".equals(incomingPrayerKey) ? fajrSoundEnabled : azanSoundEnabled;
            }
        } else if ("sunrise_alert".equals(section)) {
            if (prefs.getBoolean("sunrise_alert_notification_only", false)) {
                sectionGlobalAllowed = false;
            }
        } else if ("sunset_alert".equals(section)) {
            if (prefs.getBoolean("sunset_alert_notification_only", false)) {
                sectionGlobalAllowed = false;
            }
        } else if ("friday_kahf".equals(section)) {
            sectionGlobalAllowed = azkarSoundEnabled && !prefs.getBoolean("friday_kahf_notification_only", false);
        } else if ("friday_grooming".equals(section)) {
            sectionGlobalAllowed = azkarSoundEnabled && !prefs.getBoolean("friday_grooming_notification_only", false);
        } else if ("friday_kahf_read".equals(section)) {
            sectionGlobalAllowed = false;
        } else if ("surah_mulk".equals(section)) {
            sectionGlobalAllowed = azkarSoundEnabled && !prefs.getBoolean("surah_mulk_notification_only", false);
        } else if ("duha_prayer".equals(section)) {
            if (prefs.getBoolean("duha_alert_notification_only", false)) {
                sectionGlobalAllowed = false;
            } else if (perPrayerSoundOverride != null) {
                sectionGlobalAllowed = perPrayerSoundOverride.booleanValue();
            }
        } else if ("morningAzkar".equals(section)) {
            sectionGlobalAllowed = azkarSoundEnabled && !prefs.getBoolean("morning_azkar_notification_only", false);
        } else if ("eveningAzkar".equals(section)) {
            sectionGlobalAllowed = azkarSoundEnabled && !prefs.getBoolean("evening_azkar_notification_only", false);
        } else if ("salawat".equals(section)) {
            sectionGlobalAllowed = !prefs.getBoolean("salawat_notification_only", false);
        } else if ("qiyamFirstThird".equals(section)) {
            sectionGlobalAllowed = prefs.getBoolean("qiyam_auto_play_sound", true)
                    && !prefs.getBoolean("qiyam_first_third_notification_only", false);
        } else if ("qiyamMidnight".equals(section)) {
            sectionGlobalAllowed = prefs.getBoolean("qiyam_auto_play_sound", true)
                    && !prefs.getBoolean("qiyam_midnight_notification_only", false);
        } else if ("qiyamLastThird".equals(section)) {
            sectionGlobalAllowed = prefs.getBoolean("qiyam_auto_play_sound", true)
                    && !prefs.getBoolean("qiyam_last_third_notification_only", false);
        } else if ("iqama".equals(section)) {
            boolean perPrayerIqAllowed = (perPrayerIqamaOverride == null || perPrayerIqamaOverride.booleanValue())
                    && (perPrayerIqamaVoiceOverride == null || !"none".equals(perPrayerIqamaVoiceOverride))
                    && (!"silent".equals(perPrayerAlertModeOverride) && !"vibrate_only".equals(perPrayerAlertModeOverride));
            sectionGlobalAllowed = iqamaEnabled && perPrayerIqAllowed;
        } else if ("prePrayerAlert".equals(section)) {
            sectionGlobalAllowed = (perPrayerPreAlertOverride != null)
                    ? perPrayerPreAlertOverride.booleanValue()
                    : prePrayerAlertEnabled;
        }
        // Explicit user sound tests ALWAYS play even when a scheduled mute switch is off
        boolean suppressedByDevicePolicy = shouldSuppressAudioForDeviceSilentOrDnd(section, isTestAlarm);
        boolean shouldPlayAudio = isTestAlarm || (autoPlay && modePlaysSound && sectionGlobalAllowed && !suppressedByDevicePolicy);

        pendingTrackTitle = title != null ? title : "";
        pendingTrackBody = body != null ? body : "";

        if (shouldPlayAudio) {
            Notification notification = buildNotification(title, body, section);
            boolean fgOk = startForegroundCompat(notification, section);
            if (!fgOk) {
                finishWithVisualFallback(title, body, section);
                return START_NOT_STICKY;
            }
            if (hasNotificationPermission()) {
                NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (manager != null) {
                    manager.notify(NOTIFICATION_ID, notification);
                    AlarmScheduleTracker.recordPipelineEvent(
                            this,
                            AlarmScheduleTracker.STAGE_NOTIFICATION_DELIVERED,
                            section != null ? section : "unknown",
                            currentPrayerKey,
                            "channel=" + AzanAudioPolicy.playbackChannelIdForSection(section),
                            System.currentTimeMillis()
                    );
                }
            } else {
                AlarmScheduleTracker.recordPipelineEvent(
                        this,
                        AlarmScheduleTracker.STAGE_PERMISSION_FAILURE,
                        section != null ? section : "unknown",
                        currentPrayerKey,
                        "POST_NOTIFICATIONS denied; foreground notification suppressed by system",
                        System.currentTimeMillis()
                );
            }
            playAudioSafely(audioTrackId, section, title, body, volumePercent, "short_tone".equals(alertMode));
        } else {
            boolean isDeviceVibrateMode = audioManager != null && audioManager.getRingerMode() == AudioManager.RINGER_MODE_VIBRATE;
            if ("vibrate_only".equals(alertMode) || (suppressedByDevicePolicy && isDeviceVibrateMode)) {
                triggerShortVibration();
            }
            if (suppressedByDevicePolicy) {
                AlarmScheduleTracker.recordPipelineEvent(
                        this,
                        AlarmScheduleTracker.STAGE_FAILED,
                        section != null ? section : "unknown",
                        currentPrayerKey,
                        "SUPPRESSED_BY_SILENT_DND",
                        System.currentTimeMillis()
                );
                AlarmScheduleTracker.saveAudioDiagnostic(
                        this,
                        new AlarmScheduleTracker.AudioPlaybackDiagnostic(
                                audioTrackId, "", section, AudioManager.AUDIOFOCUS_REQUEST_FAILED,
                                "تم كتم الصوت احتراماً لوضع الصامت / عدم الإزعاج في الهاتف",
                                false, false, false, "SUPPRESSED_BY_SILENT_DND", System.currentTimeMillis()
                        )
                );
            }
            postVisualOnlyNotification(title, body, section);
            if (currentDuaAfterPrayerEnabled) {
                postDuaAfterPrayerNotification(currentPrayerName);
            }
            stopServiceCleanly();
        }

        return START_NOT_STICKY;
    }

    private boolean shouldSuppressAudioForDeviceSilentOrDnd(String section, boolean isTestAlarm) {
        if (isTestAlarm) return false;
        SharedPreferences prefs = getSharedPreferences("azan_reminders_prefs", Context.MODE_PRIVATE);
        if (!prefs.getBoolean("respect_silent_dnd", true)) {
            return false;
        }
        try {
            if (audioManager == null) {
                audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            }
            if (audioManager != null) {
                int ringerMode = audioManager.getRingerMode();
                if (ringerMode == AudioManager.RINGER_MODE_SILENT || ringerMode == AudioManager.RINGER_MODE_VIBRATE) {
                    Log.i(TAG, "Suppressing audio for section=" + section + " due to device ringerMode=" + ringerMode);
                    return true;
                }
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) {
                    int filter = nm.getCurrentInterruptionFilter();
                    if (filter == NotificationManager.INTERRUPTION_FILTER_NONE) {
                        Log.i(TAG, "Suppressing audio due to DND INTERRUPTION_FILTER_NONE");
                        return true;
                    }
                    if (filter == NotificationManager.INTERRUPTION_FILTER_PRIORITY) {
                        NotificationManager.Policy policy = nm.getNotificationPolicy();
                        if (policy == null || (policy.priorityCategories & NotificationManager.Policy.PRIORITY_CATEGORY_ALARMS) == 0) {
                            Log.i(TAG, "Suppressing audio due to DND PRIORITY filter without ALARMS allowed");
                            return true;
                        }
                    }
                }
            }
        } catch (Exception ex) {
            Log.w(TAG, "Unable to query Silent/DND state; proceeding carefully", ex);
        }
        return false;
    }

    private void publishTestFailureIfNeeded(String reason) {
        if (!currentIsTestAlarm) return;
        AlarmScheduleTracker.BackgroundTestStatus prevTest = AlarmScheduleTracker.loadBackgroundTestStatus(this);
        AlarmScheduleTracker.saveBackgroundTestStatus(
                this,
                new AlarmScheduleTracker.BackgroundTestStatus(
                        "failed",
                        prevTest != null ? prevTest.scheduleMode : AlarmScheduleTracker.ScheduleMode.FAILED,
                        prevTest != null && prevTest.exactPermissionGranted,
                        prevTest != null ? prevTest.scheduledAtMs : 0L,
                        prevTest != null ? prevTest.triggerAtMs : 0L,
                        prevTest != null && prevTest.firedAtMs > 0L ? prevTest.firedAtMs : System.currentTimeMillis(),
                        currentAudioTrackId,
                        "تعذر تشغيل صوت الاختبار في الخلفية",
                        reason != null ? reason : "فشل غير معروف في المشغل"
                )
        );
    }

    private void triggerShortVibration() {
        try {
            Vibrator v;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                v = vm != null ? vm.getDefaultVibrator() : null;
            } else {
                v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (v == null || !v.hasVibrator()) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                v.vibrate(VibrationEffect.createWaveform(new long[]{0, 400, 200, 400}, -1));
            } else {
                @SuppressWarnings("deprecation")
                long[] pattern = {0, 400, 200, 400};
                v.vibrate(pattern, -1);
            }
        } catch (Exception ignored) {}
    }

    private void playAudioSafely(String audioTrackId, String section, String title, String body, int volumePercent, boolean shortToneMode) {
        stopAudioAndCleanUp();
        try {
            NativeAudioPlayerManager.INSTANCE.stop();
        } catch (Exception ignored) {}

        boolean[] usedFallbackFlag = new boolean[1];
        String[] resolutionWarn = new String[1];
        String resolvedFileName = resolveVerifiedAudioFileName(audioTrackId, section, usedFallbackFlag, resolutionWarn);
        if (resolvedFileName == null) {
            Log.e(TAG, "PLAYBACK_FAILED: No audio file resolved for track=" + audioTrackId);
            logPlaybackStage("PLAYBACK_FAILED", section, "noAudioFileResolvedForTrack=" + audioTrackId);
            String missingErr = "تعذر العثور على الملف الصوتي المحدد";
            AlarmScheduleTracker.saveAudioDiagnostic(
                    this,
                    new AlarmScheduleTracker.AudioPlaybackDiagnostic(
                            audioTrackId, "", section, AudioManager.AUDIOFOCUS_REQUEST_FAILED,
                            "", usedFallbackFlag[0], false, false, missingErr, System.currentTimeMillis()
                    )
            );
            publishAudioState(false, title, missingErr);
            publishTestFailureIfNeeded(missingErr);
            finishWithVisualFallback(title, body, section);
            return;
        }
        pendingResolvedFileName = resolvedFileName;
        Log.i(TAG, "AUDIO_FILE_RESOLVED: " + resolvedFileName + " (requested=" + audioTrackId + ", fallback=" + usedFallbackFlag[0] + ")");
        logPlaybackStage("AUDIO_FILE_RESOLVED", section, "requested=" + audioTrackId + ", fallback=" + usedFallbackFlag[0]);

        String volumeWarning = null;
        boolean useAlarmStream = AzanAudioPolicy.shouldUseAlarmStream(section);
        int targetStream = AzanAudioPolicy.legacyStreamTypeForSection(section);
        int targetUsage = AzanAudioPolicy.audioUsageForSection(section);
        String streamName = useAlarmStream ? "USAGE_ALARM" : "USAGE_NOTIFICATION";
        if (audioManager != null && audioManager.getStreamVolume(targetStream) == 0) {
            volumeWarning = useAlarmStream
                    ? "تنبيه: مستوى صوت المنبه في الهاتف مضبوط على صفر، ارفع صوت المنبه لسماع الأذان"
                    : "تنبيه: مستوى صوت الإشعارات في الهاتف مضبوط على صفر، ارفع صوت الإشعارات لسماع التنبيه";
        }
        if (resolutionWarn[0] != null) {
            volumeWarning = mergeWarnings(volumeWarning, resolutionWarn[0]);
        }

        logPlaybackStage("AUDIO_FOCUS_REQUESTED", section, "usage=" + streamName);
        int focusResult = requestAudioFocusResult(section);
        if (focusResult == AudioManager.AUDIOFOCUS_REQUEST_GRANTED) {
            Log.i(TAG, "AUDIO_FOCUS_GRANTED: section=" + section);
            logPlaybackStage("AUDIO_FOCUS_GRANTED", section, "immediateFocusGranted");
        }
        String focusWarning = null;
        if (focusResult == AudioManager.AUDIOFOCUS_REQUEST_FAILED) {
            focusWarning = "لم يُمنح التركيز الصوتي من النظام — جارٍ التشغيل على قناة (" + streamName + ")";
            logPlaybackStage("AUDIO_FOCUS_DENIED", section, "result=AUDIOFOCUS_REQUEST_FAILED");
            if (AzanAudioPolicy.shouldAbortOnFocusDenied(section, focusResult)) {
                Log.e(TAG, "PLAYBACK_FAILED: Audio focus denied and policy aborted track for section=" + section);
                logPlaybackStage("PLAYBACK_FAILED", section, "abortedOnFocusDenied");
                AlarmScheduleTracker.saveAudioDiagnostic(
                        this,
                        new AlarmScheduleTracker.AudioPlaybackDiagnostic(
                                audioTrackId, resolvedFileName, section, focusResult,
                                focusWarning, usedFallbackFlag[0], false, false, focusWarning, System.currentTimeMillis()
                        )
                );
                publishAudioState(false, title, focusWarning);
                publishTestFailureIfNeeded(focusWarning);
                finishWithVisualFallback(title, body, section);
                return;
            }
            Log.w(TAG, "Audio focus denied; proceeding cleanly for section=" + section + " on " + streamName);
            volumeWarning = mergeWarnings(volumeWarning, focusWarning);
        }
        boolean delayedFocus = (focusResult == AudioManager.AUDIOFOCUS_REQUEST_DELAYED);
        pendingTrackTitle = title != null ? title : "";
        pendingTrackBody = body != null ? body : "";
        pendingResolvedFileName = resolvedFileName;
        pendingVolumeWarning = volumeWarning;
        pendingShortToneMode = shortToneMode;

        try {
            AlarmScheduleTracker.recordPipelineEvent(
                    this,
                    AlarmScheduleTracker.STAGE_PLAYBACK_INIT,
                    section != null ? section : "unknown",
                    currentPrayerKey,
                    "track=" + resolvedFileName + ", stream=" + streamName + ", retryAttempt=" + retryAttempt,
                    System.currentTimeMillis()
            );
            float scalarVol = AzanAudioPolicy.computeScalarVolume(volumePercent);
            currentScalarVolume = scalarVol;
            MediaPlayer player = new MediaPlayer();
            mediaPlayer = player;
            logPlaybackStage("MEDIA_PLAYER_CREATED", section, "volumePercent=" + volumePercent + ", stream=" + streamName);
            player.setAudioAttributes(
                    new AudioAttributes.Builder()
                            .setUsage(targetUsage)
                            .setContentType(useAlarmStream
                                    ? AudioAttributes.CONTENT_TYPE_SPEECH
                                    : AudioAttributes.CONTENT_TYPE_SONIFICATION)
                            .build()
            );
            player.setVolume(scalarVol, scalarVol);

            boolean assetLoaded = false;
            String[] assetPaths = {
                    "audio/" + resolvedFileName,
                    resolvedFileName,
                    "webapp/audio/" + resolvedFileName,
                    "webapp/assets/aistudio/" + resolvedFileName
            };
            for (String candidatePath : assetPaths) {
                AssetFileDescriptor afd = null;
                try {
                    afd = getAssets().openFd(candidatePath);
                    player.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
                    assetLoaded = true;
                    break;
                } catch (Exception ignored) {
                } finally {
                    if (afd != null) {
                        try {
                            afd.close();
                        } catch (Exception ignored) {}
                    }
                }
            }

            if (!assetLoaded) {
                InputStream is = null;
                FileOutputStream fos = null;
                try {
                    for (String candidatePath : assetPaths) {
                        try {
                            is = getAssets().open(candidatePath);
                            break;
                        } catch (Exception ignored) {}
                    }

                    if (is != null) {
                        File tempFile = new File(getCacheDir(), "azan_" + resolvedFileName);
                        fos = new FileOutputStream(tempFile);
                        byte[] buffer = new byte[8192];
                        int bytesRead;
                        while ((bytesRead = is.read(buffer)) != -1) {
                            fos.write(buffer, 0, bytesRead);
                        }
                        fos.flush();

                        if (tempFile.exists() && tempFile.length() > 0) {
                            player.setDataSource(tempFile.getAbsolutePath());
                            assetLoaded = true;
                        }
                    }
                } catch (Exception streamEx) {
                    Log.w(TAG, "Asset stream extraction failed for " + resolvedFileName, streamEx);
                } finally {
                    try { if (fos != null) fos.close(); } catch (Exception ignored) {}
                    try { if (is != null) is.close(); } catch (Exception ignored) {}
                }
            }

            if (!assetLoaded) {
                File downloadedAzanFile = new File(getFilesDir(), "media/azan/" + resolvedFileName);
                if (downloadedAzanFile.exists() && downloadedAzanFile.length() >= 4096L) {
                    player.setDataSource(downloadedAzanFile.getAbsolutePath());
                    assetLoaded = true;
                }
            }

            if (!assetLoaded) {
                File localFile = new File(getFilesDir(), "media/audio/" + resolvedFileName);
                if (!localFile.exists()) {
                    localFile = new File(getFilesDir(), "audio/" + resolvedFileName);
                }
                if (localFile.exists()) {
                    player.setDataSource(localFile.getAbsolutePath());
                    assetLoaded = true;
                }
            }

            if (assetLoaded) {
                player.setOnCompletionListener(this);
                player.setOnErrorListener(this);
                player.prepare();
                logPlaybackStage("MEDIA_PLAYER_PREPARED", section, "delayedFocus=" + delayedFocus);
                AlarmScheduleTracker.recordPipelineEvent(
                        this,
                        AlarmScheduleTracker.STAGE_AUDIO_LOADED,
                        section,
                        currentPrayerKey,
                        resolvedFileName + (usedFallbackFlag[0] ? " (fallback)" : ""),
                        System.currentTimeMillis()
                );
                if (delayedFocus) {
                    pendingDelayedAudioFocusStart = true;
                    mainHandler.removeCallbacks(delayedFocusFallbackRunnable);
                    mainHandler.postDelayed(delayedFocusFallbackRunnable, 2_500L);
                    Log.d(TAG, "Audio focus delayed; MediaPlayer prepared and waiting for AUDIOFOCUS_GAIN: " + resolvedFileName);
                    publishAudioState(false, title + " (بانتظار التركيز الصوتي)", volumeWarning);
                    AlarmScheduleTracker.saveAudioDiagnostic(
                            this,
                            new AlarmScheduleTracker.AudioPlaybackDiagnostic(
                                    audioTrackId, resolvedFileName, section, focusResult,
                                    volumeWarning, usedFallbackFlag[0], true, false, "", System.currentTimeMillis()
                            )
                    );
                } else {
                    pendingDelayedAudioFocusStart = false;
                    player.start();
                    Log.i(TAG, "PLAYBACK_STARTED: " + resolvedFileName);
                    logPlaybackStage("PLAYBACK_STARTED", section, "mode=immediate");
                    AlarmScheduleTracker.recordPipelineEvent(
                            this,
                            AlarmScheduleTracker.STAGE_PLAYBACK_STARTED,
                            section,
                            currentPrayerKey,
                            resolvedFileName,
                            System.currentTimeMillis()
                    );
                    if (shortToneMode) {
                        mainHandler.postDelayed(shortToneStopRunnable, 12_000L);
                    }
                    publishAudioState(true, title + " (" + resolvedFileName + ")", volumeWarning);
                    AlarmScheduleTracker.saveAudioDiagnostic(
                            this,
                            new AlarmScheduleTracker.AudioPlaybackDiagnostic(
                                    audioTrackId, resolvedFileName, section, focusResult,
                                    volumeWarning, usedFallbackFlag[0], true, true, "", System.currentTimeMillis()
                            )
                    );
                }
                if (currentIsTestAlarm) {
                    AlarmScheduleTracker.BackgroundTestStatus prevTest = AlarmScheduleTracker.loadBackgroundTestStatus(this);
                    AlarmScheduleTracker.saveBackgroundTestStatus(
                            this,
                            new AlarmScheduleTracker.BackgroundTestStatus(
                                    "playing",
                                    prevTest != null ? prevTest.scheduleMode : AlarmScheduleTracker.ScheduleMode.INEXACT_WHILE_IDLE,
                                    prevTest != null && prevTest.exactPermissionGranted,
                                    prevTest != null ? prevTest.scheduledAtMs : System.currentTimeMillis(),
                                    prevTest != null ? prevTest.triggerAtMs : System.currentTimeMillis(),
                                    prevTest != null ? prevTest.firedAtMs : System.currentTimeMillis(),
                                    resolvedFileName,
                                    "بدأ تشغيل صوت الاختبار (" + resolvedFileName + ") في الخلفية",
                                    volumeWarning != null ? volumeWarning : ""
                            )
                    );
                }
            } else {
                Log.e(TAG, "PLAYBACK_FAILED: Audio file not found: " + resolvedFileName);
                logPlaybackStage("PLAYBACK_FAILED", section, "assetNotFound=" + resolvedFileName);
                String notFoundErr = "لم يتم العثور على الملف الصوتي: " + resolvedFileName;
                AlarmScheduleTracker.recordPipelineEvent(
                        this,
                        AlarmScheduleTracker.STAGE_FAILED,
                        section,
                        currentPrayerKey,
                        notFoundErr,
                        System.currentTimeMillis()
                );
                AlarmScheduleTracker.saveAudioDiagnostic(
                        this,
                        new AlarmScheduleTracker.AudioPlaybackDiagnostic(
                                audioTrackId, resolvedFileName, section, focusResult,
                                volumeWarning, usedFallbackFlag[0], false, false, notFoundErr, System.currentTimeMillis()
                        )
                );
                publishAudioState(false, title, notFoundErr);
                publishTestFailureIfNeeded(notFoundErr);
                finishWithVisualFallback(title, body, section);
            }

        } catch (Exception e) {
            Log.e(TAG, "PLAYBACK_FAILED: Failed playing audio file: " + resolvedFileName, e);
            logPlaybackStage("PLAYBACK_FAILED", section, "exception=" + e.getMessage(), e);
            String playErr = "تعذر تشغيل الصوت: " + e.getMessage();
            AlarmScheduleTracker.recordPipelineEvent(
                    this,
                    AlarmScheduleTracker.STAGE_FAILED,
                    section,
                    currentPrayerKey,
                    playErr,
                    System.currentTimeMillis()
            );
            AlarmScheduleTracker.saveAudioDiagnostic(
                    this,
                    new AlarmScheduleTracker.AudioPlaybackDiagnostic(
                            audioTrackId, resolvedFileName, section, focusResult,
                            volumeWarning, usedFallbackFlag[0], false, false, playErr, System.currentTimeMillis()
                    )
            );
            if (scheduleBoundedRetry(playErr)) {
                return;
            }
            publishAudioState(false, title, playErr);
            publishTestFailureIfNeeded(playErr);
            finishWithVisualFallback(title, body, section);
        }
    }

    private boolean hasNotificationPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            return true;
        }
        return ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED;
    }

    private void finishWithVisualFallback(String title, String body, String section) {
        stopAudioAndCleanUp();
        postVisualOnlyNotification(title, body, section);
        releaseWakeLock();
        currentIsTestAlarm = false;
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    private void stopServiceCleanly() {
        String stoppingSection = currentSection;
        mainHandler.removeCallbacksAndMessages(null);
        retryAttempt = 0;
        currentSection = "";
        currentIsTestAlarm = false;
        currentAudioTrackId = "";
        currentPlaybackIntentSnapshot = null;
        pendingAudioQueue.clear();
        stopAudioAndCleanUp();
        releaseWakeLock();
        publishAudioState(false, "", null);
        if (stoppingSection != null && !stoppingSection.isEmpty()) {
            AlarmScheduleTracker.recordPipelineEvent(
                    this,
                    AlarmScheduleTracker.STAGE_SERVICE_STOPPED,
                    stoppingSection,
                    currentPrayerKey,
                    "stopServiceCleanly",
                    System.currentTimeMillis()
            );
        }
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    private boolean assetExistsInAudio(String fileName) {
        if (fileName == null || fileName.isEmpty()) return false;
        String[] candidates = {"audio/" + fileName, fileName, "webapp/audio/" + fileName, "webapp/assets/aistudio/" + fileName};
        for (String path : candidates) {
            try {
                InputStream is = getAssets().open(path);
                is.close();
                return true;
            } catch (Exception ignored) {}
        }
        return false;
    }

    private static String mergeWarnings(String a, String b) {
        if (a == null || a.isEmpty()) return b;
        if (b == null || b.isEmpty()) return a;
        if (a.contains(b)) return a;
        return a + " • " + b;
    }

    private boolean audioSourceExists(String fileName) {
        if (fileName == null || fileName.isEmpty()) return false;
        File azanDownloaded = new File(getFilesDir(), "media/azan/" + fileName);
        if (azanDownloaded.exists() && azanDownloaded.length() >= 4096L) return true;
        if (assetExistsInAudio(fileName)) return true;
        File f1 = new File(getFilesDir(), "media/audio/" + fileName);
        if (f1.exists() && f1.length() > 0) return true;
        File f2 = new File(getFilesDir(), "audio/" + fileName);
        return f2.exists() && f2.length() > 0;
    }

    private String resolveVerifiedAudioFileName(
            String audioTrackId,
            String section,
            boolean[] usedFallbackOut,
            String[] warnOut
    ) {
        String candidate = resolveAudioFileName(audioTrackId, section);
        if (audioSourceExists(candidate)) {
            return candidate;
        }
        String sectionDefault = AzanAudioPolicy.defaultFallbackForSection(section);
        if (!sectionDefault.equals(candidate) && audioSourceExists(sectionDefault)) {
            usedFallbackOut[0] = true;
            warnOut[0] = "تعذر العثور على (" + candidate + ") — تم التشغيل بالبديل المضمون (" + sectionDefault + ")";
            return sectionDefault;
        }
        if (audioSourceExists("abdulbasit.mp3")) {
            usedFallbackOut[0] = true;
            warnOut[0] = "تم التحويل للأذان الافتراضي المضمون (abdulbasit.mp3)";
            return "abdulbasit.mp3";
        }
        return null;
    }

    private String resolveAudioFileName(String audioTrackId, String section) {
        String effectiveId = audioTrackId;
        if ((effectiveId == null || effectiveId.trim().isEmpty()) && "musaharati".equals(section)) {
            SharedPreferences sp = getSharedPreferences("azan_reminders_prefs", Context.MODE_PRIVATE);
            effectiveId = sp.getString("musaharati_audio", "musaharati_1");
        }
        String normalized = AzanAudioPolicy.normalizeRequestedTrackName(effectiveId);
        if (normalized != null) {
            if (audioSourceExists(normalized)) {
                return normalized;
            }
            if ("duha_surah.mp3".equals(normalized)) {
                if (audioSourceExists("AudioCutter__48k__3__809214b6.mp3")) {
                    return "AudioCutter__48k__3__809214b6.mp3";
                }
                if (audioSourceExists("qiyam_first_third.mp3")) {
                    return "qiyam_first_third.mp3";
                }
            }
            if ("dua_after_azan.mp3".equals(normalized)) {
                if (audioSourceExists("AudioCutter__48k__4__6d73c073.mp3")) {
                    return "AudioCutter__48k__4__6d73c073.mp3";
                }
                if (audioSourceExists("salawat_1.mp3")) {
                    return "salawat_1.mp3";
                }
            }
            return normalized;
        }
        return AzanAudioPolicy.defaultFallbackForSection(section);
    }

    private Notification buildNotification(String title, String body, String section) {
        Intent openAppIntent = new Intent(this, MainActivity.class);
        openAppIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if ("prayer_azan".equals(section) || "iqama".equals(section) || "prePrayerAlert".equals(section)) {
            openAppIntent.putExtra("open_route", "prayer_times");
        }
        PendingIntent pendingOpenIntent = PendingIntent.getActivity(
                this,
                0,
                openAppIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent stopIntent = new Intent(this, AzkarAudioService.class);
        stopIntent.setAction(ACTION_STOP_AUDIO);
        PendingIntent pendingStopIntent = PendingIntent.getService(
                this,
                1,
                stopIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String channelId = AzanAudioPolicy.playbackChannelIdForSection(section);
        String category = AzanAudioPolicy.notificationCategoryForSection(section);
        boolean isAzan = AzanAudioPolicy.shouldUseAlarmStream(section) || section == null || section.isEmpty();
        String stopLabel = isAzan ? "إيقاف الأذان" : "إيقاف التنبيه";

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, channelId)
                .setSmallIcon(R.drawable.ic_notification_muslim_plus)
                .setContentTitle(title)
                .setContentText(body)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(category)
                .setOngoing(true)
                .setSilent(true)
                .setContentIntent(pendingOpenIntent)
                .addAction(android.R.drawable.ic_menu_close_clear_cancel, stopLabel, pendingStopIntent);
        NotificationVisualResolver.applyRichVisualNotification(
                this, builder, section, currentPrayerKey, title, body
        );
        return builder.build();
    }

    private void postVisualOnlyNotification(String title, String body, String section) {
        if (!hasNotificationPermission()) {
            AlarmScheduleTracker.recordPipelineEvent(
                    this,
                    AlarmScheduleTracker.STAGE_PERMISSION_FAILURE,
                    section != null ? section : "unknown",
                    currentPrayerKey,
                    "POST_NOTIFICATIONS denied; visual alert skipped",
                    System.currentTimeMillis()
            );
            return;
        }
        NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;

        Intent openAppIntent = new Intent(this, MainActivity.class);
        openAppIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if ("prayer_azan".equals(section) || "iqama".equals(section) || "prePrayerAlert".equals(section) || "duha_prayer".equals(section) || "sunrise_alert".equals(section) || "sunset_alert".equals(section)) {
            openAppIntent.putExtra("open_route", "prayer_times");
        }
        PendingIntent pendingOpenIntent = PendingIntent.getActivity(
                this,
                2,
                openAppIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String alertChannel = AzanAudioPolicy.alertChannelIdForSection(section);
        String category = AzanAudioPolicy.notificationCategoryForSection(section);
        int notifId = 2000 + Math.abs((section != null ? section : "alert").hashCode() % 100);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, alertChannel)
                .setSmallIcon(R.drawable.ic_notification_muslim_plus)
                .setContentTitle(title)
                .setContentText(body)
                .setPriority(AzanAudioPolicy.shouldUseAlarmStream(section) ? NotificationCompat.PRIORITY_HIGH : NotificationCompat.PRIORITY_DEFAULT)
                .setCategory(category)
                .setAutoCancel(true)
                .setContentIntent(pendingOpenIntent);
        NotificationVisualResolver.applyRichVisualNotification(
                this, builder, section, currentPrayerKey, title, body
        );
        Notification notification = builder.build();

        manager.notify(notifId, notification);
        AlarmScheduleTracker.recordPipelineEvent(
                this,
                AlarmScheduleTracker.STAGE_NOTIFICATION_DELIVERED,
                section != null ? section : "unknown",
                currentPrayerKey,
                "visualAlert channel=" + alertChannel + ", category=" + category,
                System.currentTimeMillis()
        );
    }

    private void createNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager == null) return;

            NotificationChannel playbackChannel = new NotificationChannel(
                    CHANNEL_ID,
                    "تشغيل الأذان",
                    NotificationManager.IMPORTANCE_HIGH
            );
            playbackChannel.setDescription("عرض إشعار الأذان أثناء التشغيل الصوتي على قناة المنبه");
            playbackChannel.setSound(null, null);
            playbackChannel.enableVibration(true);
            manager.createNotificationChannel(playbackChannel);

            NotificationChannel alertChannel = new NotificationChannel(
                    ALERT_CHANNEL_ID,
                    "تنبيهات مواقيت الصلاة",
                    NotificationManager.IMPORTANCE_HIGH
            );
            alertChannel.setDescription("تنبيهات مرئية للأذان عند كتم الصوت");
            alertChannel.enableVibration(true);
            alertChannel.setSound(
                    RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
                    new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_ALARM)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                            .build()
            );
            manager.createNotificationChannel(alertChannel);

            NotificationChannel notifPlaybackChannel = new NotificationChannel(
                    NOTIF_CHANNEL_ID,
                    "تشغيل الأذكار والصلاة على النبي ﷺ",
                    NotificationManager.IMPORTANCE_DEFAULT
            );
            notifPlaybackChannel.setDescription("عرض إشعارات الأذكار والإقامة والصلاة على النبي ﷺ أثناء التشغيل");
            notifPlaybackChannel.setSound(null, null);
            notifPlaybackChannel.enableVibration(true);
            manager.createNotificationChannel(notifPlaybackChannel);

            NotificationChannel notifAlertChannel = new NotificationChannel(
                    NOTIF_ALERT_CHANNEL_ID,
                    "إشعارات الأذكار والعبادات",
                    NotificationManager.IMPORTANCE_DEFAULT
            );
            notifAlertChannel.setDescription("تنبيهات الأذكار والصلاة على النبي ﷺ والإقامة بصوت الإشعارات");
            notifAlertChannel.enableVibration(true);
            notifAlertChannel.setSound(
                    RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION),
                    new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                            .build()
            );
            manager.createNotificationChannel(notifAlertChannel);
        }
    }

    private int requestAudioFocusResult(String section) {
        if (audioManager == null) {
            audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        }
        if (audioManager == null) return AudioManager.AUDIOFOCUS_REQUEST_FAILED;
        focusStateMachine.reset();
        boolean useAlarm = AzanAudioPolicy.shouldUseAlarmStream(section);
        int usage = AzanAudioPolicy.audioUsageForSection(section);
        int streamType = AzanAudioPolicy.legacyStreamTypeForSection(section);
        int focusGain = useAlarm
                ? AudioManager.AUDIOFOCUS_GAIN_TRANSIENT
                : AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            audioFocusRequest = new AudioFocusRequest.Builder(focusGain)
                    .setAudioAttributes(
                            new AudioAttributes.Builder()
                                    .setUsage(usage)
                                    .setContentType(useAlarm
                                            ? AudioAttributes.CONTENT_TYPE_SPEECH
                                            : AudioAttributes.CONTENT_TYPE_SONIFICATION)
                                    .build()
                    )
                    .setAcceptsDelayedFocusGain(true)
                    .setOnAudioFocusChangeListener(audioFocusChangeListener, mainHandler)
                    .build();
            return audioManager.requestAudioFocus(audioFocusRequest);
        } else {
            @SuppressWarnings("deprecation")
            int legacyResult = audioManager.requestAudioFocus(
                    audioFocusChangeListener,
                    streamType,
                    focusGain
            );
            return legacyResult;
        }
    }

    private void abandonAudioFocus() {
        if (audioManager == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && audioFocusRequest != null) {
                audioManager.abandonAudioFocusRequest(audioFocusRequest);
                audioFocusRequest = null;
            } else {
                @SuppressWarnings("deprecation")
                int ignored = audioManager.abandonAudioFocus(audioFocusChangeListener);
            }
        } catch (Exception e) {
            Log.w(TAG, "Error abandoning audio focus", e);
            audioFocusRequest = null;
        }
        focusStateMachine.reset();
    }

    private synchronized void stopAudioAndCleanUp() {
        pendingDelayedAudioFocusStart = false;
        mainHandler.removeCallbacks(delayedFocusFallbackRunnable);
        mainHandler.removeCallbacks(shortToneStopRunnable);
        mainHandler.removeCallbacks(retryPlaybackRunnable);
        MediaPlayer mp = mediaPlayer;
        mediaPlayer = null;
        if (mp != null) {
            try {
                mp.setOnCompletionListener(null);
                mp.setOnErrorListener(null);
            } catch (Exception ignored) {}
            try {
                if (mp.isPlaying()) {
                    mp.stop();
                }
            } catch (IllegalStateException ise) {
                Log.w(TAG, "MediaPlayer already in invalid state while stopping", ise);
            } catch (Exception e) {
                Log.e(TAG, "Error stopping MediaPlayer", e);
            }
            try {
                mp.reset();
            } catch (Exception e) {
                Log.w(TAG, "Error resetting MediaPlayer", e);
            }
            try {
                mp.release();
                logPlaybackStage("MEDIA_PLAYER_RELEASED", currentSection, "releasedSafely");
            } catch (Exception e) {
                Log.w(TAG, "Error releasing MediaPlayer", e);
            }
        }
        abandonAudioFocus();
    }

    private void releaseWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) {
            try {
                wakeLock.release();
            } catch (Exception ignored) {}
        }
    }

    private void postDuaAfterPrayerNotification(String prayerName) {
        String label = (prayerName != null && !prayerName.isEmpty()) ? " (" + prayerName + ")" : "";
        postVisualOnlyNotification(
                "دعاء بعد الأذان والصلاة" + label,
                "اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ وَالصَّلَاةِ الْقَائِمَةِ آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ وَابْعَثْهُ مَقَامًا مَحْمُودًا الَّذِي وَعَدْتَهُ.",
                "duaAfterPrayer"
        );
    }

    @Override
    public void onCompletion(MediaPlayer mp) {
        if (mp != null && mediaPlayer != null && mp != mediaPlayer) {
            Log.w(TAG, "Ignoring stale MediaPlayer onCompletion callback");
            return;
        }
        Log.i(TAG, "PLAYBACK_COMPLETED: " + pendingResolvedFileName);
        logPlaybackStage("PLAYBACK_COMPLETED", currentSection, pendingResolvedFileName);
        AlarmScheduleTracker.recordPipelineEvent(
                this,
                AlarmScheduleTracker.STAGE_PLAYBACK_COMPLETED,
                currentSection,
                currentPrayerKey,
                pendingResolvedFileName,
                System.currentTimeMillis()
        );
        if (currentIsTestAlarm) {
            AlarmScheduleTracker.BackgroundTestStatus prevTest = AlarmScheduleTracker.loadBackgroundTestStatus(this);
            if (prevTest != null && !"failed".equals(prevTest.state)) {
                AlarmScheduleTracker.saveBackgroundTestStatus(
                        this,
                        new AlarmScheduleTracker.BackgroundTestStatus(
                                "completed",
                                prevTest.scheduleMode,
                                prevTest.exactPermissionGranted,
                                prevTest.scheduledAtMs,
                                prevTest.triggerAtMs,
                                prevTest.firedAtMs,
                                prevTest.audioTrackId,
                                "اكتمل تشغيل تنبيه الاختبار بنجاح",
                                prevTest.failureReason
                        )
                );
            }
            currentIsTestAlarm = false;
        }
        if (currentDuaAfterPrayerEnabled) {
            postDuaAfterPrayerNotification(currentPrayerName);
            currentDuaAfterPrayerEnabled = false;
            if ("prayer_azan".equals(currentSection)
                    && !currentIsTestAlarm
                    && currentDuaAfterVoice != null
                    && !currentDuaAfterVoice.isEmpty()
                    && !"none".equals(currentDuaAfterVoice)) {
                Intent duaIntent = new Intent(this, AzkarAudioService.class);
                duaIntent.putExtra("section", "dua_after");
                duaIntent.putExtra("prayerKey", currentPrayerKey);
                duaIntent.putExtra("prayerName", currentPrayerName);
                duaIntent.putExtra("audioTrackId", currentDuaAfterVoice);
                duaIntent.putExtra("volumePercent", currentVolumePercent);
                duaIntent.putExtra("autoPlay", true);
                pendingAudioQueue.enqueuePrioritized(
                        "dua_after_" + currentPrayerKey + "_" + System.currentTimeMillis() + "_" + QUEUE_SEQ.incrementAndGet(),
                        duaIntent,
                        getSectionPriority("dua_after")
                );
            }
        }
        Intent nextQueued = pendingAudioQueue.pollNext();
        if (nextQueued != null) {
            String nextSec = nextQueued.getStringExtra("section");
            boolean wasResumed = nextQueued.getBooleanExtra("resumedAfterInterrupt", false);
            logPlaybackStage(
                    wasResumed ? "AUDIO_RESUMED" : "AUDIO_DEFERRED_STARTED",
                    nextSec,
                    "drainingQueueRemaining=" + pendingAudioQueue.size()
            );
            isPlayingNow = false;
            currentSection = "";
            currentPlaybackIntentSnapshot = null;
            stopAudioAndCleanUp();
            mainHandler.post(() -> onStartCommand(nextQueued, 0, 0));
            return;
        }
        currentPlaybackIntentSnapshot = null;
        stopServiceCleanly();
    }

    @Override
    public boolean onError(MediaPlayer mp, int what, int extra) {
        if (mp != null && mediaPlayer != null && mp != mediaPlayer) {
            Log.w(TAG, "Ignoring stale MediaPlayer onError callback");
            return true;
        }
        Log.e(TAG, "PLAYBACK_FAILED: MediaPlayer error what=" + what + ", extra=" + extra);
        logPlaybackStage("PLAYBACK_FAILED", currentSection, "what=" + what + ", extra=" + extra);
        String errText = "خطأ في مشغل الصوت (what=" + what + ", extra=" + extra + ")";
        AlarmScheduleTracker.recordPipelineEvent(
                this,
                AlarmScheduleTracker.STAGE_FAILED,
                currentSection,
                currentPrayerKey,
                errText,
                System.currentTimeMillis()
        );
        if (scheduleBoundedRetry(errText)) {
            return true;
        }
        publishAudioState(false, "", errText);
        publishTestFailureIfNeeded(errText);
        finishWithVisualFallback(pendingTrackTitle, pendingTrackBody, currentSection);
        return true;
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // Swiping the UI from Recents must never terminate active Azan playback or clear alarms
        Log.d(TAG, "App UI task removed from Recents; keeping AzkarAudioService active while audio plays");
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        mainHandler.removeCallbacksAndMessages(null);
        pendingAudioQueue.clear();
        stopAudioAndCleanUp();
        releaseWakeLock();
        isPlayingNow = false;
        currentIsTestAlarm = false;
        logPlaybackStage("SERVICE_DESTROYED", currentSection, "serviceDestroyed");
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
