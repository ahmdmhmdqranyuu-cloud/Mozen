package com.muslim.azan.service

import android.media.AudioAttributes
import android.media.AudioManager
import androidx.core.app.NotificationCompat
import com.muslim.azan.AzkarAudioService
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AzanAudioPolicyAndAssetsTest {

    private val packagedAudioAssets = setOf(
        "abdulbasit.mp3",
        "abdulbasit_fajr.mp3",
        "toubar_fajr.mp3",
        "hussary.mp3",
        "nasser_alqatami.mp3",
        "alafasy.mp3",
        "iqama_auto_default.mp3",
        "iqama_1.mp3",
        "iqama_2.mp3",
        "iqama_3.mp3",
        "sunrise_sunset_tasbih.mp3",
        "kahf_1_3_friday.mp3",
        "friday_dosari_jumuah.mp3",
        "surah_mulk_9pm.mp3",
        "pre_prayer_15m.mp3",
        "azkar_sabah.mp3",
        "azkar_massa.mp3",
        "salawat_1.mp3",
        "salawat_2.mp3",
        "salawat_3.mp3",
        "musaharati_1.mp3",
        "iftar_cannon.mp3",
        "qiyam_first_third.mp3",
        "qiyam_last_third.mp3",
        "asmaa_allah_al_husna.mp3",
        "ruqyah_shariah.mp3"
    )

    @Test
    fun resolveAudioCandidate_mapsAzkarSalawatPrePrayerIqamaAndSixAzanTracksCleanly() {
        assertEquals("azkar_sabah.mp3", AzanAudioPolicy.resolveAudioCandidate("azkar_morning", "morningAzkar", packagedAudioAssets).resolvedFileName)
        assertEquals("azkar_sabah.mp3", AzanAudioPolicy.resolveAudioCandidate(null, "morningAzkar", packagedAudioAssets).resolvedFileName)
        assertEquals("azkar_massa.mp3", AzanAudioPolicy.resolveAudioCandidate("azkar_evening", "eveningAzkar", packagedAudioAssets).resolvedFileName)
        assertEquals("azkar_massa.mp3", AzanAudioPolicy.resolveAudioCandidate(null, "eveningAzkar", packagedAudioAssets).resolvedFileName)
        assertEquals("salawat_1.mp3", AzanAudioPolicy.resolveAudioCandidate("salawat_1", "salawat", packagedAudioAssets).resolvedFileName)
        assertEquals("salawat_2.mp3", AzanAudioPolicy.resolveAudioCandidate("salawat_2", "salawat", packagedAudioAssets).resolvedFileName)
        assertEquals("salawat_3.mp3", AzanAudioPolicy.resolveAudioCandidate("salawat_3", "salawat", packagedAudioAssets).resolvedFileName)
        assertEquals("sunrise_sunset_tasbih.mp3", AzanAudioPolicy.resolveAudioCandidate(null, "sunrise_alert", packagedAudioAssets).resolvedFileName)
        assertEquals("sunrise_sunset_tasbih.mp3", AzanAudioPolicy.resolveAudioCandidate(null, "sunset_alert", packagedAudioAssets).resolvedFileName)
        assertEquals("kahf_1_3_friday.mp3", AzanAudioPolicy.resolveAudioCandidate(null, "friday_kahf", packagedAudioAssets).resolvedFileName)
        assertEquals("friday_dosari_jumuah.mp3", AzanAudioPolicy.resolveAudioCandidate(null, "friday_grooming", packagedAudioAssets).resolvedFileName)
        assertEquals("surah_mulk_9pm.mp3", AzanAudioPolicy.resolveAudioCandidate(null, "surah_mulk", packagedAudioAssets).resolvedFileName)
        assertEquals("pre_prayer_15m.mp3", AzanAudioPolicy.resolveAudioCandidate(null, "prePrayerAlert", packagedAudioAssets).resolvedFileName)
        assertEquals("iqama_auto_default.mp3", AzanAudioPolicy.resolveAudioCandidate(null, "iqama", packagedAudioAssets).resolvedFileName)
        assertEquals("iqama_1.mp3", AzanAudioPolicy.resolveAudioCandidate("iqama_1", "iqama", packagedAudioAssets).resolvedFileName)
        assertEquals("iqama_2.mp3", AzanAudioPolicy.resolveAudioCandidate("iqama_2", "iqama", packagedAudioAssets).resolvedFileName)

        // Default & all 6 retained Azan voices
        assertEquals("abdulbasit.mp3", AzanAudioPolicy.resolveAudioCandidate(null, "prayer_azan", packagedAudioAssets).resolvedFileName)
        assertEquals("abdulbasit.mp3", AzanAudioPolicy.resolveAudioCandidate("abdulbasit", "prayer_azan", packagedAudioAssets).resolvedFileName)
        assertEquals("abdulbasit_fajr.mp3", AzanAudioPolicy.resolveAudioCandidate("abdulbasit_fajr", "prayer_azan", packagedAudioAssets).resolvedFileName)
        assertEquals("toubar_fajr.mp3", AzanAudioPolicy.resolveAudioCandidate("toubar_fajr", "prayer_azan", packagedAudioAssets).resolvedFileName)
        assertEquals("hussary.mp3", AzanAudioPolicy.resolveAudioCandidate("hussary", "prayer_azan", packagedAudioAssets).resolvedFileName)
        assertEquals("nasser_alqatami.mp3", AzanAudioPolicy.resolveAudioCandidate("nasser_alqatami", "prayer_azan", packagedAudioAssets).resolvedFileName)
        assertEquals("alafasy.mp3", AzanAudioPolicy.resolveAudioCandidate("alafasy", "prayer_azan", packagedAudioAssets).resolvedFileName)

        // Deleted legacy Azan IDs normalize cleanly to retained defaults (never returning deleted files)
        val makkahNormalized = AzanAudioPolicy.resolveAudioCandidate("makkah", "prayer_azan", packagedAudioAssets)
        assertEquals("abdulbasit.mp3", makkahNormalized.resolvedFileName)
        assertFalse(makkahNormalized.usedFallback)

        val ibrahimMadaniNormalized = AzanAudioPolicy.resolveAudioCandidate("ibrahim_madani", "prayer_azan", packagedAudioAssets)
        assertEquals("abdulbasit.mp3", ibrahimMadaniNormalized.resolvedFileName)
        assertFalse(ibrahimMadaniNormalized.usedFallback)

        val madinahFajrNormalized = AzanAudioPolicy.resolveAudioCandidate("madinah_fajr", "prayer_azan", packagedAudioAssets)
        assertEquals("abdulbasit_fajr.mp3", madinahFajrNormalized.resolvedFileName)
        assertFalse(madinahFajrNormalized.usedFallback)

        assertEquals("azkar_sabah.mp3", AzanAudioPolicy.resolveAudioCandidate("azkar_sabah_1", "morningAzkar", packagedAudioAssets).resolvedFileName)
        assertEquals("azkar_massa.mp3", AzanAudioPolicy.resolveAudioCandidate("azkar_massa_1", "eveningAzkar", packagedAudioAssets).resolvedFileName)
        assertEquals("iftar_cannon.mp3", AzanAudioPolicy.resolveAudioCandidate("iftar_cannon_1", "iftar", packagedAudioAssets).resolvedFileName)

        assertEquals("qiyam_first_third.mp3", AzanAudioPolicy.resolveAudioCandidate(null, "qiyamFirstThird", packagedAudioAssets).resolvedFileName)
        assertEquals("qiyam_first_third.mp3", AzanAudioPolicy.resolveAudioCandidate(null, "qiyamMidnight", packagedAudioAssets).resolvedFileName)
        assertEquals("qiyam_last_third.mp3", AzanAudioPolicy.resolveAudioCandidate(null, "qiyamLastThird", packagedAudioAssets).resolvedFileName)
        assertEquals("qiyam_last_third.mp3", AzanAudioPolicy.resolveAudioCandidate("qiyam_last_third", "qiyamCustom", packagedAudioAssets).resolvedFileName)
    }

    @Test
    fun resolveAudioCandidate_fallsBackToGuaranteedSectionTrackWhenRequestedTrackMissing() {
        val azanRes = AzanAudioPolicy.resolveAudioCandidate("missing_custom_azan", "prayer_azan", packagedAudioAssets)
        assertEquals("abdulbasit.mp3", azanRes.resolvedFileName)
        assertTrue(azanRes.usedFallback)
        assertNotNull(azanRes.diagnosticNote)

        val iqamaRes = AzanAudioPolicy.resolveAudioCandidate("missing_iqama", "iqama", packagedAudioAssets)
        assertEquals("iqama_auto_default.mp3", iqamaRes.resolvedFileName)
        assertTrue(iqamaRes.usedFallback)

        val sabahRes = AzanAudioPolicy.resolveAudioCandidate("missing_sabah", "morningAzkar", packagedAudioAssets)
        assertEquals("azkar_sabah.mp3", sabahRes.resolvedFileName)
        assertTrue(sabahRes.usedFallback)

        val massaRes = AzanAudioPolicy.resolveAudioCandidate("missing_massa", "eveningAzkar", packagedAudioAssets)
        assertEquals("azkar_massa.mp3", massaRes.resolvedFileName)
        assertTrue(massaRes.usedFallback)

        val salawatRes = AzanAudioPolicy.resolveAudioCandidate("missing_salawat", "salawat", packagedAudioAssets)
        assertEquals("salawat_1.mp3", salawatRes.resolvedFileName)
        assertTrue(salawatRes.usedFallback)

        val sunriseRes = AzanAudioPolicy.resolveAudioCandidate("missing_sunrise", "sunrise_alert", packagedAudioAssets)
        assertEquals("sunrise_sunset_tasbih.mp3", sunriseRes.resolvedFileName)
        assertTrue(sunriseRes.usedFallback)

        val sunsetRes = AzanAudioPolicy.resolveAudioCandidate("missing_sunset", "sunset_alert", packagedAudioAssets)
        assertEquals("sunrise_sunset_tasbih.mp3", sunsetRes.resolvedFileName)
        assertTrue(sunsetRes.usedFallback)

        val kahfRes = AzanAudioPolicy.resolveAudioCandidate("missing_kahf", "friday_kahf", packagedAudioAssets)
        assertEquals("kahf_1_3_friday.mp3", kahfRes.resolvedFileName)
        assertTrue(kahfRes.usedFallback)

        val preRes = AzanAudioPolicy.resolveAudioCandidate("missing_pre", "prePrayerAlert", packagedAudioAssets)
        assertEquals("pre_prayer_15m.mp3", preRes.resolvedFileName)
        assertTrue(preRes.usedFallback)
    }

    @Test
    fun criticalAlarmsAndRemindersNeverAbortWhenAudioFocusIsDenied() {
        val sections = listOf(
            "prayer_azan",
            "iqama",
            "prePrayerAlert",
            "sunrise_alert",
            "sunset_alert",
            "friday_kahf",
            "friday_grooming",
            "friday_kahf_read",
            "surah_mulk",
            "duha_prayer",
            "qiyamFirstThird",
            "qiyamMidnight",
            "qiyamLastThird",
            "morningAzkar",
            "eveningAzkar",
            "salawat",
            "musaharati",
            "iftar"
        )
        sections.forEach { sec ->
            assertFalse(
                "Section $sec must never abort on AUDIOFOCUS_REQUEST_FAILED",
                AzanAudioPolicy.shouldAbortOnFocusDenied(sec, AudioManager.AUDIOFOCUS_REQUEST_FAILED)
            )
            assertFalse(
                "Section $sec must proceed when AUDIOFOCUS_REQUEST_DELAYED",
                AzanAudioPolicy.shouldAbortOnFocusDenied(sec, AudioManager.AUDIOFOCUS_REQUEST_DELAYED)
            )
        }
    }

    @Test
    fun volumeScaling_clampsCorrectlyWithoutSilencingLowNonZeroPercent() {
        assertEquals(0.0f, AzanAudioPolicy.computeScalarVolume(0), 0.001f)
        assertEquals(0.05f, AzanAudioPolicy.computeScalarVolume(1), 0.001f)
        assertEquals(0.85f, AzanAudioPolicy.computeScalarVolume(85), 0.001f)
        assertEquals(1.0f, AzanAudioPolicy.computeScalarVolume(100), 0.001f)
        assertEquals(1.0f, AzanAudioPolicy.computeScalarVolume(140), 0.001f)
    }

    @Test
    fun sectionPriorityAndQueuePolicy_protectsAzanAndDefersAzkarAndSalawat() {
        assertTrue(
            AzkarAudioService.getSectionPriority("prayer_azan") >
                AzkarAudioService.getSectionPriority("iqama")
        )
        assertTrue(
            AzkarAudioService.getSectionPriority("iqama") >
                AzkarAudioService.getSectionPriority("prePrayerAlert")
        )
        assertTrue(
            AzkarAudioService.getSectionPriority("morningAzkar") >
                AzkarAudioService.getSectionPriority("salawat")
        )
        assertTrue(
            AzkarAudioService.getSectionPriority("sunset_alert") >
                AzkarAudioService.getSectionPriority("friday_kahf")
        )
        assertTrue(
            AzkarAudioService.getSectionPriority("friday_kahf") >
                AzkarAudioService.getSectionPriority("salawat")
        )
        assertTrue(AzkarAudioService.shouldQueueWhenBlocked("morningAzkar"))
        assertTrue(AzkarAudioService.shouldQueueWhenBlocked("eveningAzkar"))
        assertTrue(AzkarAudioService.shouldQueueWhenBlocked("sunset_alert"))
        assertTrue(AzkarAudioService.shouldQueueWhenBlocked("friday_kahf"))
        assertTrue(AzkarAudioService.shouldQueueWhenBlocked("salawat"))
        assertTrue(AzkarAudioService.shouldQueueWhenBlocked("prePrayerAlert"))
    }

    @Test
    fun streamAndChannelRouting_usesAlarmStreamOnlyForPrayerAzanAndNotificationStreamForAllReminders() {
        assertTrue(AzanAudioPolicy.shouldUseAlarmStream("prayer_azan"))
        assertEquals(AudioAttributes.USAGE_ALARM, AzanAudioPolicy.audioUsageForSection("prayer_azan"))
        assertEquals(AudioManager.STREAM_ALARM, AzanAudioPolicy.legacyStreamTypeForSection("prayer_azan"))
        assertEquals(NotificationCompat.CATEGORY_ALARM, AzanAudioPolicy.notificationCategoryForSection("prayer_azan"))
        assertEquals(AzanAudioPolicy.CHANNEL_AZAN_PLAYBACK, AzanAudioPolicy.playbackChannelIdForSection("prayer_azan"))
        assertEquals(AzanAudioPolicy.CHANNEL_AZAN_ALERT, AzanAudioPolicy.alertChannelIdForSection("prayer_azan"))
        assertEquals(AzanAudioPolicy.CHANNEL_AZAN_FALLBACK, AzanAudioPolicy.fallbackChannelIdForSection("prayer_azan"))

        val ordinaryReminderSections = listOf(
            "salawat",
            "morningAzkar",
            "eveningAzkar",
            "prePrayerAlert",
            "sunrise_alert",
            "sunset_alert",
            "friday_kahf",
            "friday_grooming",
            "friday_kahf_read",
            "surah_mulk",
            "iqama",
            "duha_prayer",
            "musaharati",
            "iftar",
            "qiyamCustom",
            "qiyamFirstThird",
            "qiyamMidnight",
            "qiyamLastThird",
            "dua_after",
            "custom_reminder",
            "did_you_pray"
        )
        ordinaryReminderSections.forEach { section ->
            assertFalse("Section $section must NOT use alarm stream", AzanAudioPolicy.shouldUseAlarmStream(section))
            assertEquals(AudioAttributes.USAGE_NOTIFICATION, AzanAudioPolicy.audioUsageForSection(section))
            assertEquals(AudioManager.STREAM_NOTIFICATION, AzanAudioPolicy.legacyStreamTypeForSection(section))
            assertEquals(NotificationCompat.CATEGORY_REMINDER, AzanAudioPolicy.notificationCategoryForSection(section))
            assertEquals(AzanAudioPolicy.CHANNEL_NOTIF_PLAYBACK, AzanAudioPolicy.playbackChannelIdForSection(section))
            assertEquals(AzanAudioPolicy.CHANNEL_NOTIF_ALERT, AzanAudioPolicy.alertChannelIdForSection(section))
            assertEquals(AzanAudioPolicy.CHANNEL_NOTIF_FALLBACK, AzanAudioPolicy.fallbackChannelIdForSection(section))
        }
    }

    @Test
    fun downloadedAdhanLibraryTracks_resolveNormalizedNameAndUseAlarmStream() {
        val downloadedId = "lib_haram_makki_classic"
        val normalized = AzanAudioPolicy.normalizeRequestedTrackName(downloadedId)
        assertEquals("lib_haram_makki_classic.mp3", normalized)

        val localAndPackaged = packagedAudioAssets + "lib_haram_makki_classic.mp3"
        val resolved = AzanAudioPolicy.resolveAudioCandidate(downloadedId, "prayer_azan", localAndPackaged)
        assertEquals("lib_haram_makki_classic.mp3", resolved.resolvedFileName)
        assertFalse(resolved.usedFallback)
        assertTrue(AzanAudioPolicy.shouldUseAlarmStream("prayer_azan"))
    }
}
