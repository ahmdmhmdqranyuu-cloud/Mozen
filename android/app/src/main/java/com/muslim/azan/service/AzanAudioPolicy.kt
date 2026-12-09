package com.muslim.azan.service

import android.media.AudioAttributes
import android.media.AudioManager
import androidx.core.app.NotificationCompat

/**
 * Pure JVM-testable audio policy covering:
 * - Audio track alias normalization and guaranteed section fallback resolution
 * - Non-abort policy for critical alarm/Azan audio when AudioFocus is denied
 * - Safe scalar volume normalization
 * - Strict audio stream & notification channel separation (Prayer Azan = ALARM stream;
 *   all other notifications including Salawat, Azkar, Pre-Prayer, Iqama = NOTIFICATION stream)
 */
object AzanAudioPolicy {

    const val CHANNEL_AZAN_PLAYBACK = "islamic_azan_playback_v2"
    const val CHANNEL_AZAN_ALERT = "islamic_azan_alert_v2"
    const val CHANNEL_AZAN_FALLBACK = "islamic_azan_fallback_v2"

    // Dedicated v3 channels so Android 8+ never reuses cached USAGE_ALARM channel metadata
    const val CHANNEL_NOTIF_PLAYBACK = "islamic_notif_playback_v3"
    const val CHANNEL_NOTIF_ALERT = "islamic_notif_alert_v3"
    const val CHANNEL_NOTIF_FALLBACK = "islamic_notif_fallback_v3"

    data class AudioResolution(
        val resolvedFileName: String,
        val usedFallback: Boolean,
        val diagnosticNote: String? = null
    )

    @JvmStatic
    fun shouldUseAlarmStream(section: String?): Boolean {
        return section == "prayer_azan"
    }

    @JvmStatic
    fun audioUsageForSection(section: String?): Int {
        return if (shouldUseAlarmStream(section)) {
            AudioAttributes.USAGE_ALARM
        } else {
            AudioAttributes.USAGE_NOTIFICATION
        }
    }

    @JvmStatic
    fun legacyStreamTypeForSection(section: String?): Int {
        return if (shouldUseAlarmStream(section)) {
            AudioManager.STREAM_ALARM
        } else {
            AudioManager.STREAM_NOTIFICATION
        }
    }

    @JvmStatic
    fun notificationCategoryForSection(section: String?): String {
        return if (shouldUseAlarmStream(section)) {
            NotificationCompat.CATEGORY_ALARM
        } else {
            NotificationCompat.CATEGORY_REMINDER
        }
    }

    @JvmStatic
    fun playbackChannelIdForSection(section: String?): String {
        return if (shouldUseAlarmStream(section)) CHANNEL_AZAN_PLAYBACK else CHANNEL_NOTIF_PLAYBACK
    }

    @JvmStatic
    fun alertChannelIdForSection(section: String?): String {
        return if (shouldUseAlarmStream(section)) CHANNEL_AZAN_ALERT else CHANNEL_NOTIF_ALERT
    }

    @JvmStatic
    fun fallbackChannelIdForSection(section: String?): String {
        return if (shouldUseAlarmStream(section)) CHANNEL_AZAN_FALLBACK else CHANNEL_NOTIF_FALLBACK
    }

    @JvmStatic
    fun defaultFallbackForSection(section: String?): String {
        return when (section) {
            "prayer_azan" -> "abdulbasit.mp3"
            "sunrise_alert" -> "sunrise_sunset_tasbih.mp3"
            "sunset_alert" -> "sunrise_sunset_tasbih.mp3"
            "friday_kahf" -> "kahf_1_3_friday.mp3"
            "friday_kahf_read" -> "kahf_1_3_friday.mp3"
            "friday_grooming" -> "friday_dosari_jumuah.mp3"
            "surah_mulk" -> "surah_mulk_9pm.mp3"
            "duha_prayer" -> "duha_surah.mp3"
            "iqama" -> "iqama_auto_default.mp3"
            "prePrayerAlert" -> "pre_prayer_15m.mp3"
            "morningAzkar" -> "azkar_sabah.mp3"
            "eveningAzkar" -> "azkar_massa.mp3"
            "salawat" -> "salawat_1.mp3"
            "musaharati" -> "musaharati_1.mp3"
            "iftar" -> "iftar_cannon.mp3"
            "qiyamFirstThird" -> "qiyam_first_third.mp3"
            "qiyamMidnight" -> "qiyam_first_third.mp3"
            "qiyamLastThird" -> "qiyam_last_third.mp3"
            "qiyamCustom" -> "qiyam_first_third.mp3"
            "dua_after" -> "salawat_1.mp3"
            else -> "abdulbasit.mp3"
        }
    }

    @JvmStatic
    fun normalizeRequestedTrackName(audioTrackId: String?): String? {
        val clean = audioTrackId?.trim().orEmpty()
        if (clean.isEmpty() || clean == "none") return null
        return when (clean) {
            "azkar_morning", "azkar_morning.mp3", "azkar_sabah_1", "azkar_sabah_1.mp3" -> "azkar_sabah.mp3"
            "azkar_evening", "azkar_evening.mp3", "azkar_massa_1", "azkar_massa_1.mp3" -> "azkar_massa.mp3"
            "azan_alert", "azan_alert.mp3",
            "makkah", "makkah.mp3",
            "madinah", "madinah.mp3",
            "alaqsa", "alaqsa.mp3",
            "cairo", "cairo.mp3",
            "ibrahim_madani", "ibrahim_madani.mp3",
            "mohamed_rifaat", "mohamed_rifaat.mp3",
            "mustafa_ismail", "mustafa_ismail.mp3" -> "abdulbasit.mp3"
            "madinah_fajr", "madinah_fajr.mp3",
            "fajr", "fajr.mp3" -> "abdulbasit_fajr.mp3"
            "iqama_auto_default", "iqama_auto_default.mp3",
            "iqama_auto", "iqama_auto.mp3" -> "iqama_auto_default.mp3"
            "kahf_1_3_friday", "kahf_1_3_friday.mp3",
            "friday_kahf", "friday_kahf.mp3" -> "kahf_1_3_friday.mp3"
            "friday_dosari_jumuah", "friday_dosari_jumuah.mp3",
            "friday_grooming", "friday_grooming.mp3" -> "friday_dosari_jumuah.mp3"
            "surah_mulk_9pm", "surah_mulk_9pm.mp3",
            "surah_mulk", "surah_mulk.mp3" -> "surah_mulk_9pm.mp3"
            "sunrise_sunset_tasbih", "sunrise_sunset_tasbih.mp3" -> "sunrise_sunset_tasbih.mp3"
            "iftar_cannon_1", "iftar_cannon_1.mp3" -> "iftar_cannon.mp3"
            "qiyam_last_third", "qiyam_last_third.mp3" -> "qiyam_last_third.mp3"
            "qiyam_midnight", "qiyam_midnight.mp3" -> "qiyam_first_third.mp3"
            else -> if (clean.endsWith(".mp3") || clean.endsWith(".wav")) clean else "$clean.mp3"
        }
    }

    @JvmStatic
    fun resolveAudioCandidate(
        audioTrackId: String?,
        section: String?,
        availableAssets: Set<String>
    ): AudioResolution {
        val sectionFallback = defaultFallbackForSection(section)
        val normalized = normalizeRequestedTrackName(audioTrackId)

        if (normalized != null) {
            if (normalized in availableAssets) {
                return AudioResolution(normalized, usedFallback = false, diagnosticNote = null)
            }
            if (normalized == "duha_surah.mp3" && "qiyam_first_third.mp3" in availableAssets) {
                return AudioResolution(
                    resolvedFileName = "qiyam_first_third.mp3",
                    usedFallback = true,
                    diagnosticNote = "تم التحويل للصوت البديل لصلاة الضحى (qiyam_first_third.mp3)"
                )
            }
            if (normalized == "qiyam_last_third.mp3" && "qiyam_first_third.mp3" in availableAssets) {
                return AudioResolution(
                    resolvedFileName = "qiyam_first_third.mp3",
                    usedFallback = true,
                    diagnosticNote = "تم التحويل للصوت البديل لقيام الليل (qiyam_first_third.mp3)"
                )
            }
            if (normalized == "dua_after_azan.mp3" && "salawat_1.mp3" in availableAssets) {
                return AudioResolution(
                    resolvedFileName = "salawat_1.mp3",
                    usedFallback = true,
                    diagnosticNote = "تم التحويل لصوت الذكر الافتراضي (salawat_1.mp3)"
                )
            }
            val effectiveFallback = if (sectionFallback in availableAssets) sectionFallback else "abdulbasit.mp3"
            return AudioResolution(
                resolvedFileName = effectiveFallback,
                usedFallback = true,
                diagnosticNote = "تعذر العثور على ($normalized) — تم استخدام البديل ($effectiveFallback)"
            )
        }

        val resolvedDefault = if (sectionFallback in availableAssets) sectionFallback else "abdulbasit.mp3"
        return AudioResolution(
            resolvedFileName = resolvedDefault,
            usedFallback = resolvedDefault != sectionFallback,
            diagnosticNote = if (resolvedDefault != sectionFallback) {
                "تم التحويل للافتراضي العام ($resolvedDefault)"
            } else {
                null
            }
        )
    }

    /**
     * Critical prayer Azan (USAGE_ALARM) and core Islamic reminders (USAGE_NOTIFICATION)
     * must NEVER be aborted silently when requestAudioFocus returns AUDIOFOCUS_REQUEST_FAILED.
     */
    @JvmStatic
    fun shouldAbortOnFocusDenied(section: String?, focusResult: Int): Boolean {
        if (focusResult == AudioManager.AUDIOFOCUS_REQUEST_GRANTED ||
            focusResult == AudioManager.AUDIOFOCUS_REQUEST_DELAYED
        ) {
            return false
        }
        return when (section) {
            "prayer_azan",
            "iqama",
            "prePrayerAlert",
            "sunrise_alert",
            "sunset_alert",
            "friday_kahf",
            "friday_kahf_read",
            "friday_grooming",
            "surah_mulk",
            "morningAzkar",
            "eveningAzkar",
            "salawat",
            "musaharati",
            "iftar",
            "duha_prayer",
            "qiyamFirstThird",
            "qiyamMidnight",
            "qiyamLastThird",
            "qiyamCustom",
            "dua_after" -> false
            else -> false
        }
    }

    @JvmStatic
    fun computeScalarVolume(volumePercent: Int): Float {
        return if (volumePercent <= 0) 0.0f
        else (volumePercent / 100.0f).coerceIn(0.05f, 1.0f)
    }
}
