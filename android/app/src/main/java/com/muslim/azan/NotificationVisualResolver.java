package com.muslim.azan;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Log;

import androidx.core.app.NotificationCompat;

import java.util.Locale;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Automatic, zero-UI offline visual resolver for Rafiq Al-Muslim notifications.
 * Maps notification category and prayer/content metadata to bundled high-resolution
 * Islamic drawable assets, rotating automatically across category-appropriate pools
 * and applying Android BigPictureStyle safely within Binder IPC memory limits.
 */
public final class NotificationVisualResolver {
    private static final String TAG = "NotificationVisual";
    private static final int MAX_PICTURE_WIDTH = 1024;
    private static final int MAX_PICTURE_HEIGHT = 576;
    private static final AtomicLong ROTATION_SEQUENCE = new AtomicLong(0L);

    private NotificationVisualResolver() {}

    public static String[] candidateImageKeysFor(String section, String prayerKey) {
        String sec = section != null ? section.trim().toLowerCase(Locale.US) : "";
        String pKey = prayerKey != null ? prayerKey.trim().toLowerCase(Locale.US) : "";

        if ("prayer_azan".equals(sec) || "iqama".equals(sec)) {
            if ("fajr".equals(pKey)) {
                return new String[]{"notif_morning_azkar", "notif_azan_mosque", "img_hadith_mosque"};
            }
            if ("maghrib".equals(pKey)) {
                return new String[]{"notif_azan_mosque", "notif_evening_azkar", "img_hadith_mosque"};
            }
            if ("isha".equals(pKey)) {
                return new String[]{"notif_evening_azkar", "notif_qiyam_night", "notif_azan_mosque"};
            }
            return new String[]{"notif_azan_mosque", "notif_salawat_light", "img_hadith_mosque"};
        }

        if ("morningazkar".equals(sec)) {
            return new String[]{"notif_morning_azkar", "img_azkar_tasbih", "notif_duha_sunrise"};
        }

        if ("eveningazkar".equals(sec)) {
            return new String[]{"notif_evening_azkar", "img_azkar_tasbih", "notif_qiyam_night"};
        }

        if ("dua_after".equals(sec) || "duaafterprayer".equals(sec)) {
            return new String[]{"img_azkar_tasbih", "notif_salawat_light", "notif_azan_mosque"};
        }

        if ("salawat".equals(sec)) {
            return new String[]{"notif_salawat_light", "notif_azan_mosque", "img_azkar_tasbih"};
        }

        if ("qiyamfirstthird".equals(sec) || "qiyammidnight".equals(sec)
                || "qiyamlastthird".equals(sec) || "qiyamcustom".equals(sec)) {
            return new String[]{"notif_qiyam_night", "notif_evening_azkar", "img_quran_mushaf"};
        }

        if ("sunset_alert".equals(sec)) {
            return new String[]{"notif_evening_azkar", "notif_duha_sunrise", "img_hadith_mosque"};
        }

        if ("friday_kahf".equals(sec) || "friday_kahf_read".equals(sec)) {
            return new String[]{"img_quran_mushaf", "notif_azan_mosque", "notif_salawat_light"};
        }

        if ("friday_grooming".equals(sec)) {
            return new String[]{"img_hadith_mosque", "notif_azan_mosque", "notif_salawat_light"};
        }

        if ("surah_mulk".equals(sec)) {
            return new String[]{"notif_qiyam_night", "img_quran_mushaf", "notif_evening_azkar"};
        }

        if ("sunrise_alert".equals(sec) || "duha_prayer".equals(sec)) {
            return new String[]{"notif_duha_sunrise", "notif_morning_azkar", "img_hadith_mosque"};
        }

        if ("musaharati".equals(sec)) {
            return new String[]{"notif_qiyam_night", "ic_settings_ramadan", "notif_evening_azkar"};
        }

        if ("iftar".equals(sec) || "iftarcannon".equals(sec)) {
            return new String[]{"notif_azan_mosque", "ic_settings_ramadan", "notif_evening_azkar"};
        }

        if ("preprayeralert".equals(sec) || "did_you_pray".equals(sec)) {
            return new String[]{"notif_azan_mosque", "notif_duha_sunrise", "img_hadith_mosque"};
        }

        if ("custom_reminder".equals(sec)) {
            return new String[]{"img_quran_mushaf", "notif_salawat_light", "bg_rafeeq_banner_widget"};
        }

        return new String[]{"notif_azan_mosque", "notif_salawat_light", "img_hadith_mosque"};
    }

    public static String selectImageKey(String section, String prayerKey, long rotationSeed) {
        String[] keys = candidateImageKeysFor(section, prayerKey);
        if (keys.length == 0) {
            return "notif_azan_mosque";
        }
        long absSeed = rotationSeed == Long.MIN_VALUE ? 0L : Math.abs(rotationSeed);
        int idx = (int) (absSeed % keys.length);
        return keys[idx];
    }

    public static int resolveDrawableResIdByKey(String imageKey) {
        if (imageKey == null) return R.drawable.notif_azan_mosque;
        switch (imageKey) {
            case "notif_morning_azkar":
                return R.drawable.notif_morning_azkar;
            case "notif_evening_azkar":
                return R.drawable.notif_evening_azkar;
            case "notif_salawat_light":
                return R.drawable.notif_salawat_light;
            case "notif_qiyam_night":
                return R.drawable.notif_qiyam_night;
            case "notif_duha_sunrise":
                return R.drawable.notif_duha_sunrise;
            case "img_azkar_tasbih":
                return R.drawable.img_azkar_tasbih;
            case "img_hadith_mosque":
                return R.drawable.img_hadith_mosque;
            case "img_quran_mushaf":
                return R.drawable.img_quran_mushaf;
            case "ic_settings_ramadan":
                return R.drawable.ic_settings_ramadan;
            case "bg_rafeeq_banner_widget":
                return R.drawable.bg_rafeeq_banner_widget;
            case "notif_azan_mosque":
            default:
                return R.drawable.notif_azan_mosque;
        }
    }

    public static int selectDrawableResId(String section, String prayerKey, long rotationSeed) {
        return resolveDrawableResIdByKey(selectImageKey(section, prayerKey, rotationSeed));
    }

    public static long nextRotationSeed() {
        return ROTATION_SEQUENCE.getAndIncrement();
    }

    public static Bitmap decodeBoundedBitmap(Context context, int resId) {
        if (context == null || resId == 0) return null;
        try {
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeResource(context.getResources(), resId, bounds);

            int srcW = bounds.outWidth;
            int srcH = bounds.outHeight;
            int inSampleSize = 1;
            if (srcW > MAX_PICTURE_WIDTH || srcH > MAX_PICTURE_HEIGHT) {
                int halfW = srcW / 2;
                int halfH = srcH / 2;
                while ((halfW / inSampleSize) >= MAX_PICTURE_WIDTH
                        && (halfH / inSampleSize) >= MAX_PICTURE_HEIGHT) {
                    inSampleSize *= 2;
                }
            }

            BitmapFactory.Options decodeOpts = new BitmapFactory.Options();
            decodeOpts.inSampleSize = Math.max(1, inSampleSize);
            decodeOpts.inPreferredConfig = Bitmap.Config.RGB_565;
            Bitmap raw = BitmapFactory.decodeResource(context.getResources(), resId, decodeOpts);
            if (raw == null) return null;

            if (raw.getWidth() > MAX_PICTURE_WIDTH || raw.getHeight() > MAX_PICTURE_HEIGHT) {
                float scale = Math.min(
                        (float) MAX_PICTURE_WIDTH / raw.getWidth(),
                        (float) MAX_PICTURE_HEIGHT / raw.getHeight()
                );
                int targetW = Math.max(1, Math.round(raw.getWidth() * scale));
                int targetH = Math.max(1, Math.round(raw.getHeight() * scale));
                Bitmap scaled = Bitmap.createScaledBitmap(raw, targetW, targetH, true);
                if (scaled != raw) {
                    raw.recycle();
                }
                return scaled;
            }
            return raw;
        } catch (Throwable t) {
            Log.w(TAG, "Failed decoding offline notification visual asset resId=" + resId, t);
            return null;
        }
    }

    public static void applyRichVisualNotification(
            Context context,
            NotificationCompat.Builder builder,
            String section,
            String prayerKey,
            String title,
            String body
    ) {
        if (builder == null) return;
        String safeTitle = title != null ? title : "";
        String safeBody = body != null ? body : "";
        int resId = selectDrawableResId(section, prayerKey, 0L);
        Bitmap bitmap = decodeBoundedBitmap(context, resId);
        if (bitmap != null) {
            builder.setLargeIcon(bitmap)
                    .setStyle(
                            new NotificationCompat.BigPictureStyle()
                                    .bigPicture(bitmap)
                                    .bigLargeIcon((Bitmap) null)
                                    .setBigContentTitle(safeTitle)
                                    .setSummaryText(safeBody)
                    );
        } else {
            builder.setStyle(new NotificationCompat.BigTextStyle().bigText(safeBody));
        }
    }
}
