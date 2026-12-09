package com.muslim.azan

import com.muslim.azan.service.FifoAudioQueue
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class NotificationVisualAndPriorityTest {

    @Test
    fun notificationVisualResolver_mapsCategoriesAndRotatesWithoutUiControls() {
        val fajrImg0 = NotificationVisualResolver.selectImageKey("prayer_azan", "fajr", 0)
        val fajrImg1 = NotificationVisualResolver.selectImageKey("prayer_azan", "fajr", 1)
        assertNotEquals("Rotation seed must vary images for prayer_azan", fajrImg0, fajrImg1)

        val sabahImg = NotificationVisualResolver.selectImageKey("morningAzkar", "", 0)
        val massaImg = NotificationVisualResolver.selectImageKey("eveningAzkar", "", 0)
        val salawatImg = NotificationVisualResolver.selectImageKey("salawat", "", 0)
        val qiyamImg = NotificationVisualResolver.selectImageKey("qiyamLastThird", "", 0)
        val duhaImg = NotificationVisualResolver.selectImageKey("duha_prayer", "", 0)
        val sunriseImg = NotificationVisualResolver.selectImageKey("sunrise_alert", "", 0)
        val sunsetImg = NotificationVisualResolver.selectImageKey("sunset_alert", "", 0)
        val kahfImg = NotificationVisualResolver.selectImageKey("friday_kahf", "", 0)
        val kahfReadImg = NotificationVisualResolver.selectImageKey("friday_kahf_read", "", 0)
        val groomingImg = NotificationVisualResolver.selectImageKey("friday_grooming", "", 0)
        val mulkImg = NotificationVisualResolver.selectImageKey("surah_mulk", "", 0)

        assertEquals("notif_morning_azkar", sabahImg)
        assertEquals("notif_evening_azkar", massaImg)
        assertEquals("notif_salawat_light", salawatImg)
        assertEquals("notif_qiyam_night", qiyamImg)
        assertEquals("notif_duha_sunrise", duhaImg)
        assertEquals("notif_duha_sunrise", sunriseImg)
        assertEquals("notif_evening_azkar", sunsetImg)
        assertEquals("img_quran_mushaf", kahfImg)
        assertEquals("img_quran_mushaf", kahfReadImg)
        assertEquals("img_hadith_mosque", groomingImg)
        assertEquals("notif_qiyam_night", mulkImg)

        // All resolved drawables must map to valid non-zero R.drawable constants
        val allSections = listOf(
            "prayer_azan", "iqama", "morningAzkar", "eveningAzkar",
            "salawat", "qiyamFirstThird", "qiyamMidnight", "qiyamLastThird",
            "qiyamCustom", "duha_prayer", "sunrise_alert", "sunset_alert",
            "friday_kahf", "friday_grooming", "friday_kahf_read", "surah_mulk",
            "musaharati", "iftar", "prePrayerAlert",
            "custom_reminder", "did_you_pray"
        )
        allSections.forEach { sec ->
            val resId = NotificationVisualResolver.selectDrawableResId(sec, "fajr", 2)
            assertTrue("Missing drawable mapping for $sec", resId != 0)
        }
    }

    @Test
    fun strictThreeTierPriority_andPriorityQueueOrdering_enforceAdhanGtAzkarGtSalawat() {
        val azanP = AzkarAudioService.getSectionPriority("prayer_azan")
        val iqamaP = AzkarAudioService.getSectionPriority("iqama")
        val sunsetP = AzkarAudioService.getSectionPriority("sunset_alert")
        val azkarP = AzkarAudioService.getSectionPriority("morningAzkar")
        val kahfP = AzkarAudioService.getSectionPriority("friday_kahf")
        val qiyamP = AzkarAudioService.getSectionPriority("qiyamLastThird")
        val salawatP = AzkarAudioService.getSectionPriority("salawat")

        assertTrue("Priority 1 (Adhan/Iqama) > Priority 2 (Azkar/Qiyam)", azanP > azkarP && iqamaP > azkarP)
        assertTrue("Sunrise/Sunset (p=3) > Azkar/Kahf (p=2)", sunsetP > azkarP && sunsetP > kahfP)
        assertTrue("Priority 2 (Azkar/Kahf/Qiyam) > Priority 3 (Salawat)", azkarP > salawatP && kahfP > salawatP && qiyamP > salawatP)

        val queue = FifoAudioQueue<String>(maxCapacity = 5)
        queue.enqueuePrioritized("salawat_1", "salawat", salawatP)
        queue.enqueuePrioritized("azkar_1", "morningAzkar", azkarP)
        queue.enqueuePrioritized("azan_1", "prayer_azan", azanP)
        queue.enqueuePrioritized("salawat_2", "salawat_2", salawatP)

        assertEquals("prayer_azan", queue.pollNext())
        assertEquals("morningAzkar", queue.pollNext())
        assertEquals("salawat", queue.pollNext())
        assertEquals("salawat_2", queue.pollNext())
    }
}
