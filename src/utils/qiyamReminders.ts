export interface QiyamReminderPreset {
  id: string;
  category: 'quran' | 'hadith';
  titleAr: string;
  titleEn: string;
  sourceAr: string;
  sourceEn: string;
  textAr: string;
  textEn: string;
}

export const QIYAM_REMINDER_PRESETS: QiyamReminderPreset[] = [
  {
    id: 'surah_sajdah_quran',
    category: 'quran',
    titleAr: 'آية السجدة • تتجافى جنوبهم',
    titleEn: 'Surah As-Sajdah • Forsaking Their Beds',
    sourceAr: 'القرآن الكريم • سورة السجدة (١٦)',
    sourceEn: 'Quran • Surah As-Sajdah (32:16)',
    textAr:
      '«تَتَجَافَىٰ جُنُوبُهُمْ عَنِ الْمَضَاجِعِ يَدْعُونَ رَبَّهُمْ خَوْفًا وَطَمَعًا وَمِمَّا رَزَقْنَاهُمْ يُنفِقُونَ» — حان وقت المناجاة وقيام الليل.',
    textEn:
      '"Their sides part from [their] beds; they supplicate their Lord in fear and aspiration..." (32:16) — Time for Qiyam al-Layl.',
  },
  {
    id: 'surah_muzzammil_quran',
    category: 'quran',
    titleAr: 'سورة المزمل • قم الليل إلا قليلا',
    titleEn: 'Surah Al-Muzzammil • Stand in Prayer',
    sourceAr: 'القرآن الكريم • سورة المزمل (١-٢)',
    sourceEn: 'Quran • Surah Al-Muzzammil (73:1-2)',
    textAr:
      '«يَا أَيُّهَا الْمُزَّمِّلُ ۝ قُمِ اللَّيْلَ إِلَّا قَلِيلًا» — قُم وصلِّ ركعتين في سكون الليل تغنم سكينة القلب ورفعة الدرجات.',
    textEn:
      '"O you who wraps himself, arise [to pray] the night, except for a little." (73:1-2) — Stand in quiet devotion tonight.',
  },
  {
    id: 'surah_dhariyat_quran',
    category: 'quran',
    titleAr: 'سورة الذاريات • وبالأسحار هم يستغفرون',
    titleEn: 'Surah Adh-Dhariyat • Seeking Forgiveness at Dawn',
    sourceAr: 'القرآن الكريم • سورة الذاريات (١٧-١٨)',
    sourceEn: 'Quran • Surah Adh-Dhariyat (51:17-18)',
    textAr:
      '«كَانُوا قَلِيلًا مِّنَ اللَّيْلِ مَا يَهْجَعُونَ ۝ وَبِالْأَسْحَارِ هُمْ يَسْتَغْفِرُونَ» — ساعة الأسحار المباركة، أكثر فيها من الاستغفار والدعاء.',
    textEn:
      '"They used to sleep but little of the night, and in the hours before dawn they would ask forgiveness." (51:17-18)',
  },
  {
    id: 'hadith_last_third',
    category: 'hadith',
    titleAr: 'حديث النزول الإلهي في الثلث الأخير',
    titleEn: 'Hadith • The Last Third of the Night',
    sourceAr: 'حديث صحيح • متفق عليه (البخاري ومسلم)',
    sourceEn: 'Sahih al-Bukhari & Sahih Muslim',
    textAr:
      'قال ﷺ: «يَنْزِلُ رَبُّنَا تَبَارَكَ وَتَعَالَى كُلَّ لَيْلَةٍ إِلَى السَّمَاءِ الدُّنْيَا حِينَ يَبْقَى ثُلُثُ اللَّيْلِ الآخِرُ يَقُولُ: مَنْ يَدْعُونِي فَأَسْتَجِيبَ لَهُ، مَنْ يَسْأَلُنِي فَأُعْطِيَهُ، مَنْ يَسْتَغْفِرُنِي فَأَغْفِرَ لَهُ».',
    textEn:
      'The Prophet (ﷺ) said: "Our Lord descends every night to the lowest heaven in the last third of the night and says: Who will call upon Me so I may answer?"',
  },
  {
    id: 'hadith_best_prayer',
    category: 'hadith',
    titleAr: 'حديث أفضل الصلاة بعد الفريضة',
    titleEn: 'Hadith • Best Prayer After Obligatory Prayers',
    sourceAr: 'حديث صحيح • رواه مسلم',
    sourceEn: 'Sahih Muslim',
    textAr:
      'قال ﷺ: «أَفْضَلُ الصِّيَامِ بَعْدَ رَمَضَانَ شَهْرُ اللَّهِ الْمُحَرَّمُ، وَأَفْضَلُ الصَّلَاةِ بَعْدَ الْفَرِيضَةِ صَلَاةُ اللَّيْلِ».',
    textEn:
      'The Prophet (ﷺ) said: "The best prayer after the obligatory prayers is the night prayer (Qiyam al-Layl)." (Muslim)',
  },
  {
    id: 'hadith_close_to_lord',
    category: 'hadith',
    titleAr: 'حديث أقرب ما يكون الرب من العبد',
    titleEn: 'Hadith • Closest to the Lord in the Late Night',
    sourceAr: 'حديث صحيح • رواه الترمذي والنسائي',
    sourceEn: 'Jami` at-Tirmidhi',
    textAr:
      'قال ﷺ: «أَقْرَبُ مَا يَكُونُ الرَّبُّ مِنَ الْعَبْدِ فِي جَوْفِ اللَّيْلِ الْآخِرِ، فَإِنِ اسْتَطَعْتَ أَنْ تَكُونَ مِمَّنْ يَذْكُرُ اللَّهَ فِي تِلْكَ السَّاعَةِ فَكُنْ».',
    textEn:
      'The Prophet (ﷺ) said: "The closest the Lord is to His servant is in the last part of the night; if you can be among those who remember Allah at that hour, then be so."',
  },
];

export const DEFAULT_QIYAM_REMINDER_ID = QIYAM_REMINDER_PRESETS[0].id;
export const DEFAULT_QIYAM_REMINDER_TEXT = QIYAM_REMINDER_PRESETS[0].textAr;

export function getQiyamPresetById(id?: string | null): QiyamReminderPreset {
  return QIYAM_REMINDER_PRESETS.find((p) => p.id === id) || QIYAM_REMINDER_PRESETS[0];
}

export function normalizeQiyamTime(raw: string | undefined | null, fallback = '02:30'): string {
  const trimmed = String(raw || '').trim();
  const match = /^(\d{1,2}):(\d{1,2})$/.exec(trimmed);
  if (!match) return fallback;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return fallback;
  }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function formatTime24FromDate(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}
