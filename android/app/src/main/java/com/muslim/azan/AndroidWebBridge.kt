package com.muslim.azan

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.view.HapticFeedbackConstants
import android.webkit.JavascriptInterface
import androidx.core.app.NotificationCompat
import com.muslim.azan.data.NativePreferences
import com.muslim.azan.data.SystemPermissionHelper
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.Executors

/**
 * Unified @JavascriptInterface bridge connecting the React PWA WebView to Android Native
 * capabilities: permissions, exact AlarmManager scheduling, background Audio service,
 * persistent/ongoing notifications, Scoped Storage MediaStore saving, haptics, and diagnostics.
 *
 * Registered on WebView as "AndroidBridge", "Android", and "AndroidPrayerBridge".
 */
class AndroidWebBridge(
    private val activity: MainActivity,
    private val prefs: NativePreferences
) {
    private val appContext: Context = activity.applicationContext
    private val schedulerExecutor = Executors.newSingleThreadExecutor()
    private val audioManager = appContext.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
    private var webAudioFocusRequest: AudioFocusRequest? = null
    private val webAudioFocusListener = AudioManager.OnAudioFocusChangeListener { focusChange ->
        activity.dispatchWebAudioFocusChange(focusChange)
    }

    @JavascriptInterface
    fun isNativeAndroid(): Boolean = true

    @JavascriptInterface
    fun getOnboardingCompleted(): Boolean = prefs.onboardingCompleted

    @JavascriptInterface
    fun requestLocationPermission() {
        activity.runOnUiThread {
            activity.requestLocationPermissionFromBridge()
        }
    }

    @JavascriptInterface
    fun openLocationPermissionSettings() {
        activity.runOnUiThread {
            if (!SystemPermissionHelper.isDeviceLocationEnabled(activity)) {
                SystemPermissionHelper.openLocationSourceSettings(activity)
            } else {
                SystemPermissionHelper.openAppDetailsSettings(activity)
            }
        }
    }

    @JavascriptInterface
    fun requestNotificationPermission() {
        activity.runOnUiThread {
            activity.requestNotificationPermissionFromBridge()
        }
    }

    @JavascriptInterface
    fun openNotificationPermissionSettings() {
        activity.runOnUiThread {
            SystemPermissionHelper.openNotificationSettings(activity)
        }
    }

    @JavascriptInterface
    fun openBatteryOptimizationSettings() {
        activity.runOnUiThread {
            SystemPermissionHelper.openBatteryOptimizationSettings(activity)
        }
    }

    @JavascriptInterface
    fun requestIgnoreBatteryOptimizations() {
        activity.runOnUiThread {
            SystemPermissionHelper.openBatteryOptimizationSettings(activity)
        }
    }

    @JavascriptInterface
    fun openBackgroundRunSettings() {
        activity.runOnUiThread {
            SystemPermissionHelper.openBatteryOptimizationSettings(activity)
        }
    }

    @JavascriptInterface
    fun openExactAlarmSettings() {
        activity.runOnUiThread {
            SystemPermissionHelper.openExactAlarmSettings(activity)
        }
    }

    @JavascriptInterface
    fun openAppDetailsSettings() {
        activity.runOnUiThread {
            SystemPermissionHelper.openAppDetailsSettings(activity)
        }
    }

    @JavascriptInterface
    fun getPermissionsStatusJson(): String {
        val status = SystemPermissionHelper.checkPermissions(appContext)
        return JSONObject().apply {
            put("location", status.locationGranted)
            put("notifications", status.notificationsGranted)
            put("battery", status.batteryUnrestricted)
            put("background", status.batteryUnrestricted)
            put("exact_alarm", status.exactAlarmsGranted)
            put("microphone", status.microphoneGranted)
        }.toString()
    }

    @JavascriptInterface
    fun scheduleAlarm(jsonString: String?) {
        if (jsonString.isNullOrBlank()) return
        schedulerExecutor.execute {
            try {
                val arr = JSONArray(jsonString)
                val mainBatch = JSONArray()
                for (i in 0 until arr.length()) {
                    val obj = arr.optJSONObject(i) ?: continue
                    if ("custom_reminder" == obj.optString("section", "")) {
                        AlarmScheduler.scheduleSingleCustomReminder(
                            appContext,
                            obj.optString("reminderId", "custom_$i"),
                            obj.optString("title", "تذكير رفيق المسلم"),
                            obj.optString("body", ""),
                            obj.optLong("triggerEpochMs", 0L)
                        )
                    } else {
                        mainBatch.put(obj)
                    }
                }
                if (mainBatch.length() > 0) {
                    AlarmScheduler.rescheduleFromJson(appContext, mainBatch.toString())
                    prefs.lastWebScheduleSyncMs = System.currentTimeMillis()
                }
            } catch (_: Exception) {
            }
        }
    }

    @JavascriptInterface
    fun cancelCustomReminder(reminderId: String?) {
        if (reminderId.isNullOrBlank()) return
        schedulerExecutor.execute {
            AlarmScheduler.cancelSingleCustomReminder(appContext, reminderId)
        }
    }

    @JavascriptInterface
    fun syncNativePrayerConfig(jsonString: String?) {
        if (jsonString.isNullOrBlank()) return
        schedulerExecutor.execute {
            prefs.applyWebSyncConfigJson(jsonString)
        }
    }

    @JavascriptInterface
    fun syncAzanDisplayConfig(jsonString: String?) {
        if (jsonString.isNullOrBlank()) return
        try {
            val o = JSONObject(jsonString)
            if (o.has("volumeDownStopsAzan")) {
                prefs.volumeKeyStopsAzan = o.optBoolean("volumeDownStopsAzan", true)
            }
            if (o.has("respectSilentAndDnd")) {
                prefs.respectSilentAndDnd = o.optBoolean("respectSilentAndDnd", true)
            }
            if (o.has("wakeScreenOnAzanEnabled")) {
                prefs.wakeScreenOnAzanEnabled = o.optBoolean("wakeScreenOnAzanEnabled", true)
            }
            if (o.has("azanSoundEnabled")) {
                prefs.azanSoundEnabled = o.optBoolean("azanSoundEnabled", true)
            }
            if (o.has("language")) {
                prefs.language = o.optString("language", "ar")
            }
            if (o.has("onboardingCompleted")) {
                prefs.onboardingCompleted = o.optBoolean("onboardingCompleted", false)
            }
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun stopActiveAzanPlayback() {
        try {
            val intent = Intent(appContext, AzkarAudioService::class.java).apply {
                action = AzkarAudioService.ACTION_MUTE_AUDIO_ONLY
            }
            appContext.startService(intent)
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun stopSectionPlayback(section: String?) {
        if (section.isNullOrBlank()) return
        try {
            val intent = Intent(appContext, AzkarAudioService::class.java).apply {
                action = AzkarAudioService.ACTION_STOP_SECTION
                putExtra("section", section)
            }
            appContext.startService(intent)
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun showPermissionReminderNotification(permissionKey: String?, title: String?, body: String?) {
        val status = SystemPermissionHelper.checkPermissions(appContext)
        if (!status.notificationsGranted) return
        val nm = appContext.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        val key = permissionKey ?: "general"

        ensureChannel(
            nm = nm,
            channelId = CHANNEL_PERMISSION_WEB,
            name = "تنبيهات الأذونات والاستقرار",
            importance = NotificationManager.IMPORTANCE_DEFAULT,
            silent = false
        )

        val openIntent = Intent(appContext, MainActivity::class.java).apply {
            putExtra("open_route", "settings")
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pi = PendingIntent.getActivity(
            appContext,
            7200 + Math.abs(key.hashCode() % 100),
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification = NotificationCompat.Builder(appContext, CHANNEL_PERMISSION_WEB)
            .setSmallIcon(R.drawable.ic_notification_muslim_plus)
            .setContentTitle(title ?: "تذكير صلاحيات التطبيق")
            .setContentText(body ?: "")
            .setStyle(NotificationCompat.BigTextStyle().bigText(body ?: ""))
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setOnlyAlertOnce(true)
            .setAutoCancel(true)
            .setContentIntent(pi)
            .build()

        nm.notify(NOTIF_ID_PERMISSION_BASE + Math.abs(key.hashCode() % 90), notification)
    }

    @JavascriptInterface
    fun cancelPermissionReminderNotification(permissionKey: String?) {
        val nm = appContext.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        val key = permissionKey ?: "general"
        nm.cancel(NOTIF_ID_PERMISSION_BASE + Math.abs(key.hashCode() % 90))
    }

    @JavascriptInterface
    fun showPersistentPrayerNotification(title: String?, body: String?) {
        val status = SystemPermissionHelper.checkPermissions(appContext)
        if (!status.notificationsGranted) return
        val nm = appContext.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return

        ensureChannel(
            nm = nm,
            channelId = CHANNEL_PERSISTENT_PRAYER,
            name = "إشعار الصلاة القادمة المستمر",
            importance = NotificationManager.IMPORTANCE_LOW,
            silent = true
        )

        val openIntent = Intent(appContext, MainActivity::class.java).apply {
            putExtra("open_route", "prayer_times")
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pi = PendingIntent.getActivity(
            appContext,
            7301,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification = NotificationCompat.Builder(appContext, CHANNEL_PERSISTENT_PRAYER)
            .setSmallIcon(R.drawable.ic_notification_muslim_plus)
            .setContentTitle(title ?: "مواقيت الصلاة")
            .setContentText(body ?: "")
            .setOngoing(true)
            .setSilent(true)
            .setOnlyAlertOnce(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(pi)
            .build()

        nm.notify(NOTIF_ID_PERSISTENT_PRAYER, notification)
    }

    @JavascriptInterface
    fun cancelPersistentPrayerNotification() {
        val nm = appContext.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        nm.cancel(NOTIF_ID_PERSISTENT_PRAYER)
    }

    @JavascriptInterface
    fun showOngoingIqamaNotification(title: String?, body: String?, remainingSeconds: Int) {
        val status = SystemPermissionHelper.checkPermissions(appContext)
        if (!status.notificationsGranted) return
        val nm = appContext.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return

        ensureChannel(
            nm = nm,
            channelId = CHANNEL_ONGOING_IQAMA,
            name = "العد التنازلي للإقامة",
            importance = NotificationManager.IMPORTANCE_LOW,
            silent = true
        )

        val openIntent = Intent(appContext, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pi = PendingIntent.getActivity(
            appContext,
            7302,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification = NotificationCompat.Builder(appContext, CHANNEL_ONGOING_IQAMA)
            .setSmallIcon(R.drawable.ic_notification_muslim_plus)
            .setContentTitle(title ?: "العد التنازلي للإقامة")
            .setContentText(body ?: "")
            .setStyle(NotificationCompat.BigTextStyle().bigText(body ?: ""))
            .setOngoing(remainingSeconds > 0)
            .setAutoCancel(remainingSeconds <= 0)
            .setSilent(true)
            .setOnlyAlertOnce(true)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setContentIntent(pi)
            .build()

        nm.notify(NOTIF_ID_ONGOING_IQAMA, notification)
    }

    @JavascriptInterface
    fun cancelOngoingIqamaNotification() {
        val nm = appContext.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        nm.cancel(NOTIF_ID_ONGOING_IQAMA)
    }

    @JavascriptInterface
    fun requestAudioFocus(category: String?): Boolean {
        val am = audioManager ?: return true
        val clean = category?.trim().orEmpty()
        val isAlarmCategory = clean == "azan" || clean == "prayer_azan" || clean == "alarm"
        val isNotificationCategory = clean == "prePrayer" || clean == "prePrayerAlert" ||
            clean == "sunrise_alert" || clean == "sunrise" ||
            clean == "sunset_alert" || clean == "sunset" ||
            clean == "friday_kahf" || clean == "fridayKahf" ||
            clean == "salawat" || clean == "azkar" || clean == "azkar_morning" ||
            clean == "azkar_evening" || clean == "iqama" || clean == "musaharati" ||
            clean == "iftar" || clean == "duha" || clean == "duha_prayer" ||
            clean == "qiyam" || clean == "qiyamFirstThird" || clean == "qiyamMidnight" ||
            clean == "qiyamLastThird" || clean == "qiyamCustom" ||
            clean == "dua_after" || clean == "notification"

        val usage = when {
            isAlarmCategory -> AudioAttributes.USAGE_ALARM
            isNotificationCategory -> AudioAttributes.USAGE_NOTIFICATION
            else -> AudioAttributes.USAGE_MEDIA
        }
        val contentType = when {
            isAlarmCategory || isNotificationCategory -> AudioAttributes.CONTENT_TYPE_SONIFICATION
            else -> AudioAttributes.CONTENT_TYPE_SPEECH
        }
        val focusGain = when {
            isAlarmCategory -> AudioManager.AUDIOFOCUS_GAIN_TRANSIENT
            isNotificationCategory -> AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK
            else -> AudioManager.AUDIOFOCUS_GAIN
        }

        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val req = AudioFocusRequest.Builder(focusGain)
                .setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(usage)
                        .setContentType(contentType)
                        .build()
                )
                .setAcceptsDelayedFocusGain(true)
                .setOnAudioFocusChangeListener(webAudioFocusListener)
                .build()
            webAudioFocusRequest = req
            am.requestAudioFocus(req) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
        } else {
            @Suppress("DEPRECATION")
            val stream = when {
                isAlarmCategory -> AudioManager.STREAM_ALARM
                isNotificationCategory -> AudioManager.STREAM_NOTIFICATION
                else -> AudioManager.STREAM_MUSIC
            }
            @Suppress("DEPRECATION")
            am.requestAudioFocus(
                webAudioFocusListener,
                stream,
                focusGain
            ) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
        }
    }

    @JavascriptInterface
    fun abandonAudioFocus() {
        val am = audioManager ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            webAudioFocusRequest?.let { am.abandonAudioFocusRequest(it) }
            webAudioFocusRequest = null
        } else {
            @Suppress("DEPRECATION")
            am.abandonAudioFocus(webAudioFocusListener)
        }
    }

    @JavascriptInterface
    fun saveImageToGallery(base64DataUrl: String?, fileName: String?): Boolean {
        if (base64DataUrl.isNullOrBlank()) return false
        return try {
            val cleanBase64 = if (base64DataUrl.contains(",")) {
                base64DataUrl.substringAfter(",")
            } else {
                base64DataUrl
            }
            val bytes = Base64.decode(cleanBase64, Base64.DEFAULT)
            val safeName = (fileName ?: "rafeeq_card_${System.currentTimeMillis()}.png")
                .replace(Regex("[^a-zA-Z0-9._-]"), "_")
                .let { if (it.endsWith(".png", ignoreCase = true) || it.endsWith(".jpg", ignoreCase = true)) it else "$it.png" }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Images.Media.DISPLAY_NAME, safeName)
                    put(MediaStore.Images.Media.MIME_TYPE, "image/png")
                    put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/AlMuadhin")
                    put(MediaStore.Images.Media.IS_PENDING, 1)
                }
                val resolver = appContext.contentResolver
                val uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values) ?: return false
                resolver.openOutputStream(uri)?.use { out ->
                    out.write(bytes)
                    out.flush()
                } ?: return false
                values.clear()
                values.put(MediaStore.Images.Media.IS_PENDING, 0)
                resolver.update(uri, values, null, null)
                true
            } else {
                @Suppress("DEPRECATION")
                val dir = File(
                    Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES),
                    "AlMuadhin"
                )
                if (!dir.exists()) dir.mkdirs()
                val file = File(dir, safeName)
                FileOutputStream(file).use { out ->
                    out.write(bytes)
                    out.flush()
                }
                true
            }
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun requestMediaWritePermission(): Boolean {
        return hasMediaWritePermission()
    }

    @JavascriptInterface
    fun hasMediaWritePermission(): Boolean {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
    }

    @JavascriptInterface
    fun performLightHaptic() {
        activity.runOnUiThread {
            try {
                activity.window?.decorView?.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
            } catch (_: Exception) {
            }
        }
    }

    @JavascriptInterface
    fun finishApp() {
        activity.runOnUiThread {
            activity.finish()
        }
    }

    @JavascriptInterface
    fun getAzanDiagnosticsJson(): String {
        return AlarmScheduleTracker.getPipelineDiagnosticsJson(appContext)
    }

    @JavascriptInterface
    fun triggerBackgroundTestAlarm(audioTrackId: String?, cityName: String?, delaySeconds: Int): String {
        val status = AlarmScheduler.scheduleBackgroundTestAlarmDetailed(
            appContext,
            audioTrackId ?: prefs.azanVoice,
            cityName ?: prefs.cityName,
            delaySeconds.coerceIn(3, 60)
        )
        return status.toJson().toString()
    }

    @JavascriptInterface
    fun downloadAzanLibraryTrack(id: String?, url: String?): Boolean {
        return com.muslim.azan.data.MediaFileManager.startAzanLibraryDownload(appContext, id, url)
    }

    @JavascriptInterface
    fun cancelAzanLibraryDownload(id: String?): Boolean {
        return com.muslim.azan.data.MediaFileManager.cancelAzanLibraryDownload(appContext, id)
    }

    @JavascriptInterface
    fun deleteAzanLibraryTrack(id: String?): Boolean {
        return com.muslim.azan.data.MediaFileManager.deleteAzanLibraryTrack(appContext, id)
    }

    @JavascriptInterface
    fun getDownloadedAzansJson(): String {
        return com.muslim.azan.data.MediaFileManager.getDownloadedAzansJson(appContext)
    }

    @JavascriptInterface
    fun getAzanLibraryDownloadProgressJson(id: String?): String {
        return com.muslim.azan.data.MediaFileManager.getAzanLibraryDownloadProgressJson(appContext, id)
    }

    @JavascriptInterface
    fun hasNativeMicPermission(): Boolean {
        return com.muslim.azan.service.QuranRecitationManager.hasMicrophonePermission(appContext)
    }

    @JavascriptInterface
    fun requestNativeMicPermission() {
        activity.runOnUiThread {
            activity.requestMicrophonePermissionFromBridge()
        }
    }

    @JavascriptInterface
    fun startNativeRecitationRecording(sensitivity: Float, noiseGateLevel: String?): String {
        val res = com.muslim.azan.service.QuranRecitationManager.startRecording(
            context = appContext,
            sensitivityMultiplier = sensitivity,
            noiseGateLevel = noiseGateLevel ?: "medium",
            preferStandardMic = false
        )
        return JSONObject().apply {
            if (res.isSuccess) {
                put("ok", true)
            } else {
                put("ok", false)
                put("error", res.exceptionOrNull()?.message ?: "تعذر بدء التسجيل من الميكروفون")
            }
        }.toString()
    }

    @JavascriptInterface
    fun getNativeRecordingStateJson(): String {
        val mgr = com.muslim.azan.service.QuranRecitationManager
        val state = mgr.uploadState.value
        return JSONObject().apply {
            put("isRecording", state == com.muslim.azan.service.NativeUploadState.RECORDING)
            put("micLevel", mgr.micLevel.value.toDouble())
            put("recordingSeconds", mgr.recordingSeconds.value)
            put("limitReached", mgr.recordingLimitReached.value)
            put("uploadState", state.name)
        }.toString()
    }

    @JavascriptInterface
    fun stopNativeRecitationRecordingJson(): String {
        val result = kotlinx.coroutines.runBlocking {
            com.muslim.azan.service.QuranRecitationManager.stopAndFinalizeRecording()
        }
        return JSONObject().apply {
            val clip = result.getOrNull()
            if (result.isSuccess && clip != null) {
                put("ok", true)
                put("audioBase64", Base64.encodeToString(clip.wavBytes, Base64.NO_WRAP))
                put("mimeType", clip.mimeType)
                put("byteLength", clip.wavBytes.size)
                put("durationMs", clip.durationMs)
                put("peakRms", clip.peakRms)
                put("hasSpeechEnergy", clip.hasSpeechEnergy)
            } else {
                put("ok", false)
                put("error", result.exceptionOrNull()?.message ?: "تعذر حفظ التسجيل الصوتي")
            }
        }.toString()
    }

    @JavascriptInterface
    fun abortNativeRecitationRecording() {
        com.muslim.azan.service.QuranRecitationManager.abortRecording()
    }

    private fun ensureChannel(
        nm: NotificationManager,
        channelId: String,
        name: String,
        importance: Int,
        silent: Boolean
    ) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm.getNotificationChannel(channelId) == null) {
            val ch = NotificationChannel(channelId, name, importance).apply {
                setShowBadge(false)
                if (silent) setSound(null, null)
            }
            nm.createNotificationChannel(ch)
        }
    }

    companion object {
        private const val CHANNEL_PERMISSION_WEB = "muslim_plus_web_permission_alerts"
        private const val CHANNEL_PERSISTENT_PRAYER = "muslim_plus_persistent_prayer_bar"
        private const val CHANNEL_ONGOING_IQAMA = "muslim_plus_ongoing_iqama"
        private const val NOTIF_ID_PERMISSION_BASE = 7200
        private const val NOTIF_ID_PERSISTENT_PRAYER = 7301
        private const val NOTIF_ID_ONGOING_IQAMA = 7302
    }
}
