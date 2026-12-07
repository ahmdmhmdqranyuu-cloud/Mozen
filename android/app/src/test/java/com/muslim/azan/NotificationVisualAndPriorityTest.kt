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

        assertEquals("notif_morning_azkar", sabahImg)
        assertEquals("notif_evening_azkar", massaImg)
        assertEquals("notif_salawat_light", salawatImg)
        assertEquals("notif_qiyam_night", qiyamImg)
        assertEquals("notif_duha_sunrise", duhaImg)
        assertEquals("notif_duha_sunrise", sunriseImg)

        // All resolved drawables must map to valid non-zero R.drawable constants
        val allSections = listOf(
            "prayer_azan", "iqama", "morningAzkar", "eveningAzkar",
            "salawat", "qiyamFirstThird", "qiyamMidnight", "qiyamLastThird",
            "qiyamCustom", "duha_prayer", "sunrise_alert", "musaharati",
            "iftar", "prePrayerAlert", "custom_reminder", "did_you_pray"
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
        val azkarP = AzkarAudioService.getSectionPriority("morningAzkar")
        val qiyamP = AzkarAudioService.getSectionPriority("qiyamLastThird")
        val salawatP = AzkarAudioService.getSectionPriority("salawat")

        assertTrue("Priority 1 (Adhan/Iqama) > Priority 2 (Azkar/Qiyam)", azanP > azkarP && iqamaP > azkarP)
        assertTrue("Priority 2 (Azkar/Qiyam) > Priority 3 (Salawat)", azkarP > salawatP && qiyamP > salawatP)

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
