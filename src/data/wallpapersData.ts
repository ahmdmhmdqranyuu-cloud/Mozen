export interface WallpaperItem {
  id: string;
  title: string;
  category: string;
  categoryName: string;
  url: string;
  thumbUrl: string;
  resolution: string;
  description: string;
  islamicPhrase: string;
  phraseSubtext: string;
  likesCount: number;
  tags: string[];
}

export interface SavedWallpaperMeta {
  id: string;
  title: string;
  categoryName: string;
  url: string;
  thumbUrl: string;
  islamicPhrase: string;
  phraseSubtext: string;
  savedAtMs: number;
}

const FAVORITE_WALLPAPERS_KEY = 'moazen_favorite_wallpapers_v1';
const SAVED_WALLPAPERS_KEY = 'moazen_saved_wallpapers_v1';

export function getFavoriteWallpapers(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITE_WALLPAPERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function toggleFavoriteWallpaper(id: string): string[] {
  const current = getFavoriteWallpapers();
  const next = current.includes(id)
    ? current.filter((x) => x !== id)
    : [...current, id];
  try {
    localStorage.setItem(FAVORITE_WALLPAPERS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function getSavedWallpapers(): SavedWallpaperMeta[] {
  try {
    const raw = localStorage.getItem(SAVED_WALLPAPERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveWallpaperLocally(item: WallpaperItem): SavedWallpaperMeta[] {
  const filtered = getSavedWallpapers().filter((x) => x.id !== item.id);
  const next: SavedWallpaperMeta[] = [
    {
      id: item.id,
      title: item.title,
      categoryName: item.categoryName,
      url: item.url,
      thumbUrl: item.thumbUrl,
      islamicPhrase: item.islamicPhrase,
      phraseSubtext: item.phraseSubtext,
      savedAtMs: Date.now(),
    },
    ...filtered,
  ];
  try {
    localStorage.setItem(SAVED_WALLPAPERS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function removeSavedWallpaper(id: string): SavedWallpaperMeta[] {
  const next = getSavedWallpapers().filter((x) => x.id !== id);
  try {
    localStorage.setItem(SAVED_WALLPAPERS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export const WALLPAPERS_DATA: WallpaperItem[] = [
  {
    "id": "wp_makkah_1",
    "title": "المسجد الحرام والكعبة المشرفة في ليلة روحانية",
    "category": "makkah",
    "categoryName": "الحرمين والأقصى",
    "url": "https://images.pexels.com/photos/2291004/pexels-photo-2291004.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/2291004/pexels-photo-2291004.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "المسجد الحرام والكعبة المشرفة في ليلة روحانية — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ إِنَّ أَوَّلَ بَيْتٍ وُضِعَ لِلنَّاسِ لَلَّذِي بِبَكَّةَ مُبَارَكًا وَهُدًى لِلْعَالَمِينَ ﴾",
    "phraseSubtext": "سورة آل عمران • الآية ٩٦",
    "likesCount": 482,
    "tags": [
      "الحرمين والأقصى",
      "المسجد الحرام والكعبة المشرفة في ليلة روحانية",
      "﴿ إِنَّ أَوَّلَ بَيْتٍ وُضِعَ لِلنَّاسِ لَلَّذِي بِبَكَّةَ مُبَارَكًا وَهُدًى لِلْعَالَمِينَ ﴾"
    ]
  },
  {
    "id": "wp_madinah_1",
    "title": "المسجد النبوي الشريف والقبة الخضراء المباركة",
    "category": "makkah",
    "categoryName": "الحرمين والأقصى",
    "url": "https://images.pexels.com/photos/18274181/pexels-photo-18274181.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/18274181/pexels-photo-18274181.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "المسجد النبوي الشريف والقبة الخضراء المباركة — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "اللَّهُمَّ صَلِّ وَسَلِّمْ وَبَارِكْ عَلَى سَيِّدِنَا مُحَمَّدٍ ﷺ",
    "phraseSubtext": "طيبة الطيبة • المدينة المنورة",
    "likesCount": 519,
    "tags": [
      "الحرمين والأقصى",
      "المسجد النبوي الشريف والقبة الخضراء المباركة",
      "اللَّهُمَّ صَلِّ وَسَلِّمْ وَبَارِكْ عَلَى سَيِّدِنَا مُحَمَّدٍ ﷺ"
    ]
  },
  {
    "id": "wp_quba_1",
    "title": "مسجد قباء بالمدينة المنورة (أول مسجد أسس على التقوى)",
    "category": "makkah",
    "categoryName": "الحرمين والأقصى",
    "url": "https://images.pexels.com/photos/2087391/pexels-photo-2087391.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/2087391/pexels-photo-2087391.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "مسجد قباء بالمدينة المنورة (أول مسجد أسس على التقوى) — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ لَمَسْجِدٌ أُسِّسَ عَلَى التَّقْوَىٰ مِنْ أَوَّلِ يَوْمٍ أَحَقُّ أَنْ تَقُومَ فِيهِ ﴾",
    "phraseSubtext": "سورة التوبة • الآية ١٠٨",
    "likesCount": 445,
    "tags": [
      "الحرمين والأقصى",
      "مسجد قباء بالمدينة المنورة (أول مسجد أسس على التقوى)",
      "﴿ لَمَسْجِدٌ أُسِّسَ عَلَى التَّقْوَىٰ مِنْ أَوَّلِ يَوْمٍ أَحَقُّ أَنْ تَقُومَ فِيهِ ﴾"
    ]
  },
  {
    "id": "wp_madinah_2",
    "title": "الروضة الشريفة وأعمدة المسجد النبوي",
    "category": "makkah",
    "categoryName": "الحرمين والأقصى",
    "url": "https://images.pexels.com/photos/4346403/pexels-photo-4346403.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/4346403/pexels-photo-4346403.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "الروضة الشريفة وأعمدة المسجد النبوي — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "«مَا بَيْنَ بَيْتِي وَمِنْبَرِي رَوْضَةٌ مِنْ رِيَاضِ الْجَنَّةِ»",
    "phraseSubtext": "حديث شريف متفق عليه",
    "likesCount": 580,
    "tags": [
      "الحرمين والأقصى",
      "الروضة الشريفة وأعمدة المسجد النبوي",
      "«مَا بَيْنَ بَيْتِي وَمِنْبَرِي رَوْضَةٌ مِنْ رِيَاضِ الْجَنَّةِ»"
    ]
  },
  {
    "id": "wp_makkah_2",
    "title": "مقام إبراهيم عليه السلام والصفا والمروة",
    "category": "makkah",
    "categoryName": "الحرمين والأقصى",
    "url": "https://images.pexels.com/photos/4346404/pexels-photo-4346404.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/4346404/pexels-photo-4346404.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "مقام إبراهيم عليه السلام والصفا والمروة — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ إِنَّ الصَّفَا وَالْمَرْوَةَ مِنْ شَعَائِرِ اللَّهِ ﴾",
    "phraseSubtext": "سورة البقرة • الآية ١٥٨",
    "likesCount": 465,
    "tags": [
      "الحرمين والأقصى",
      "مقام إبراهيم عليه السلام والصفا والمروة",
      "﴿ إِنَّ الصَّفَا وَالْمَرْوَةَ مِنْ شَعَائِرِ اللَّهِ ﴾"
    ]
  },
  {
    "id": "wp_mosque_1",
    "title": "مسجد الشيخ زايد الكبير وانعكاس القباب البيضاء",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://images.pexels.com/photos/3727255/pexels-photo-3727255.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/3727255/pexels-photo-3727255.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "مسجد الشيخ زايد الكبير وانعكاس القباب البيضاء — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ وَأَنَّ الْمَسَاجِدَ لِلَّهِ فَلَا تَدْعُوا مَعَ اللَّهِ أَحَدًا ﴾",
    "phraseSubtext": "سورة الجن • الآية ١٨",
    "likesCount": 289,
    "tags": [
      "مساجد وعمارة",
      "مسجد الشيخ زايد الكبير وانعكاس القباب البيضاء",
      "﴿ وَأَنَّ الْمَسَاجِدَ لِلَّهِ فَلَا تَدْعُوا مَعَ اللَّهِ أَحَدًا ﴾"
    ]
  },
  {
    "id": "wp_mosque_2",
    "title": "الأزهر الشريف ومآذن القاهرة الفاطمية",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://images.pexels.com/photos/1537086/pexels-photo-1537086.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/1537086/pexels-photo-1537086.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "الأزهر الشريف ومآذن القاهرة الفاطمية — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ يَرْفَعِ اللَّهُ الَّذِينَ آمَنُوا مِنْكُمْ وَالَّذِينَ أُوتُوا الْعِلْمَ دَرَجَاتٍ ﴾",
    "phraseSubtext": "سورة المجادلة • الآية ١١",
    "likesCount": 315,
    "tags": [
      "مساجد وعمارة",
      "الأزهر الشريف ومآذن القاهرة الفاطمية",
      "﴿ يَرْفَعِ اللَّهُ الَّذِينَ آمَنُوا مِنْكُمْ وَالَّذِينَ أُوتُوا الْعِلْمَ دَرَجَاتٍ ﴾"
    ]
  },
  {
    "id": "wp_mosque_3",
    "title": "مسجد الحسن الثاني على ضفاف المحيط الأطلسي",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://images.pexels.com/photos/2404046/pexels-photo-2404046.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/2404046/pexels-photo-2404046.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "مسجد الحسن الثاني على ضفاف المحيط الأطلسي — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ وَهُوَ الَّذِي سَخَّرَ الْبَحْرَ لِتَأْكُلُوا مِنْهُ لَحْمًا طَرِيًّا ﴾",
    "phraseSubtext": "سورة النحل • الآية ١٤",
    "likesCount": 267,
    "tags": [
      "مساجد وعمارة",
      "مسجد الحسن الثاني على ضفاف المحيط الأطلسي",
      "﴿ وَهُوَ الَّذِي سَخَّرَ الْبَحْرَ لِتَأْكُلُوا مِنْهُ لَحْمًا طَرِيًّا ﴾"
    ]
  },
  {
    "id": "wp_mosque_4",
    "title": "مسجد محمد علي باشا بقلعة صلاح الدين بالقاهرة",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://images.pexels.com/photos/3214958/pexels-photo-3214958.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/3214958/pexels-photo-3214958.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "مسجد محمد علي باشا بقلعة صلاح الدين بالقاهرة — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ ادْخُلُوا مِصْرَ إِنْ شَاءَ اللَّهُ آمِنِينَ ﴾",
    "phraseSubtext": "سورة يوسف • الآية ٩٩",
    "likesCount": 412,
    "tags": [
      "مساجد وعمارة",
      "مسجد محمد علي باشا بقلعة صلاح الدين بالقاهرة",
      "﴿ ادْخُلُوا مِصْرَ إِنْ شَاءَ اللَّهُ آمِنِينَ ﴾"
    ]
  },
  {
    "id": "wp_mosque_5",
    "title": "قبة الصخرة المشرفة والمسجد الأقصى المبارك",
    "category": "makkah",
    "categoryName": "الحرمين والأقصى",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/Jerusalem-2013-Temple_Mount-Dome_of_the_Rock-Detail_01.jpg/960px-Jerusalem-2013-Temple_Mount-Dome_of_the_Rock-Detail_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/Jerusalem-2013-Temple_Mount-Dome_of_the_Rock-Detail_01.jpg/960px-Jerusalem-2013-Temple_Mount-Dome_of_the_Rock-Detail_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ سُبْحَانَ الَّذِي أَسْرَىٰ بِعَبْدِهِ لَيْلًا مِنَ الْمَسْجِدِ الْحَرَامِ إِلَى الْمَسْجِدِ الْأَقْصَى ﴾",
    "islamicPhrase": "﴿ سُبْحَانَ الَّذِي أَسْرَىٰ بِعَبْدِهِ لَيْلًا مِنَ الْمَسْجِدِ الْحَرَامِ إِلَى الْمَسْجِدِ الْأَقْصَى ﴾",
    "phraseSubtext": "سورة الإسراء • الآية ١",
    "likesCount": 512,
    "tags": [
      "الحرمين والأقصى",
      "﴿ سُبْحَانَ الَّذِي أَسْرَىٰ بِعَبْدِهِ لَيْلًا مِنَ الْمَسْجِدِ الْحَرَامِ إِلَى الْمَسْجِدِ الْأَقْصَى ﴾",
      "سورة الإسراء • الآية ١"
    ]
  },
  {
    "id": "wp_mosque_6",
    "title": "الجامع الأموي الكبير بدمشق الفيحاء",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://images.pexels.com/photos/460680/pexels-photo-460680.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/460680/pexels-photo-460680.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "الجامع الأموي الكبير بدمشق الفيحاء — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ إِنَّمَا يَعْمُرُ مَسَاجِدَ اللَّهِ مَنْ آمَنَ بِاللَّهِ وَالْيَوْمِ الْآخِرِ ﴾",
    "phraseSubtext": "سورة التوبة • الآية ١٨",
    "likesCount": 376,
    "tags": [
      "مساجد وعمارة",
      "الجامع الأموي الكبير بدمشق الفيحاء",
      "﴿ إِنَّمَا يَعْمُرُ مَسَاجِدَ اللَّهِ مَنْ آمَنَ بِاللَّهِ وَالْيَوْمِ الْآخِرِ ﴾"
    ]
  },
  {
    "id": "wp_mosque_7",
    "title": "محراب المسجد الأندلسي بقرطبة",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://images.pexels.com/photos/1619569/pexels-photo-1619569.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/1619569/pexels-photo-1619569.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "محراب المسجد الأندلسي بقرطبة — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ فَنَادَتْهُ الْمَلَائِكَةُ وَهُوَ قَائِمٌ يُصَلِّي فِي الْمِحْرَابِ ﴾",
    "phraseSubtext": "سورة آل عمران • الآية ٣٩",
    "likesCount": 295,
    "tags": [
      "مساجد وعمارة",
      "محراب المسجد الأندلسي بقرطبة",
      "﴿ فَنَادَتْهُ الْمَلَائِكَةُ وَهُوَ قَائِمٌ يُصَلِّي فِي الْمِحْرَابِ ﴾"
    ]
  },
  {
    "id": "wp_mosque_8",
    "title": "مسجد السلطان قابوس الأكبر بمسقط",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://images.pexels.com/photos/3689859/pexels-photo-3689859.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/3689859/pexels-photo-3689859.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "مسجد السلطان قابوس الأكبر بمسقط — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ وَاقْصِدْ فِي مَشْيِكَ وَاغْضُضْ مِنْ صَوْتِكَ ﴾",
    "phraseSubtext": "سورة لقمان • الآية ١٩",
    "likesCount": 260,
    "tags": [
      "مساجد وعمارة",
      "مسجد السلطان قابوس الأكبر بمسقط",
      "﴿ وَاقْصِدْ فِي مَشْيِكَ وَاغْضُضْ مِنْ صَوْتِكَ ﴾"
    ]
  },
  {
    "id": "wp_mosque_9",
    "title": "مسجد الملك فيصل في إسلام آباد",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://images.pexels.com/photos/2832077/pexels-photo-2832077.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/2832077/pexels-photo-2832077.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "مسجد الملك فيصل في إسلام آباد — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ رَبَّنَا تَقَبَّلْ مِنَّا إِنَّكَ أَنْتَ السَّمِيعُ الْعَلِيمُ ﴾",
    "phraseSubtext": "سورة البقرة • الآية ١٢٧",
    "likesCount": 248,
    "tags": [
      "مساجد وعمارة",
      "مسجد الملك فيصل في إسلام آباد",
      "﴿ رَبَّنَا تَقَبَّلْ مِنَّا إِنَّكَ أَنْتَ السَّمِيعُ الْعَلِيمُ ﴾"
    ]
  },
  {
    "id": "wp_mosque_10",
    "title": "مسجد الكريستال المضيء على الماء",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://images.pexels.com/photos/2233416/pexels-photo-2233416.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/2233416/pexels-photo-2233416.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "مسجد الكريستال المضيء على الماء — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ نُورٌ عَلَىٰ نُورٍ يَهْدِي اللَّهُ لِنُورِهِ مَنْ يَشَاءُ ﴾",
    "phraseSubtext": "سورة النور • الآية ٣٥",
    "likesCount": 318,
    "tags": [
      "مساجد وعمارة",
      "مسجد الكريستال المضيء على الماء",
      "﴿ نُورٌ عَلَىٰ نُورٍ يَهْدِي اللَّهُ لِنُورِهِ مَنْ يَشَاءُ ﴾"
    ]
  },
  {
    "id": "wp_mosque_11",
    "title": "الجامع الوردي على البحيرة وقت الغروب",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://images.pexels.com/photos/1549326/pexels-photo-1549326.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/1549326/pexels-photo-1549326.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "الجامع الوردي على البحيرة وقت الغروب — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ وَسَبِّحْ بِحَمْدِ رَبِّكَ قَبْلَ طُلُوعِ الشَّمْسِ وَقَبْلَ غُرُوبِهَا ﴾",
    "phraseSubtext": "سورة طه • الآية ١٣٠",
    "likesCount": 274,
    "tags": [
      "مساجد وعمارة",
      "الجامع الوردي على البحيرة وقت الغروب",
      "﴿ وَسَبِّحْ بِحَمْدِ رَبِّكَ قَبْلَ طُلُوعِ الشَّمْسِ وَقَبْلَ غُرُوبِهَا ﴾"
    ]
  },
  {
    "id": "wp_mosque_12",
    "title": "جامع السلطان حسن التاريخي بالقاهرة",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://images.pexels.com/photos/3290068/pexels-photo-3290068.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/3290068/pexels-photo-3290068.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "جامع السلطان حسن التاريخي بالقاهرة — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ حَافِظُوا عَلَى الصَّلَوَاتِ وَالصَّلَاةِ الْوُسْطَىٰ وَقُومُوا لِلَّهِ قَانِتِينَ ﴾",
    "phraseSubtext": "سورة البقرة • الآية ٢٣٨",
    "likesCount": 355,
    "tags": [
      "مساجد وعمارة",
      "جامع السلطان حسن التاريخي بالقاهرة",
      "﴿ حَافِظُوا عَلَى الصَّلَوَاتِ وَالصَّلَاةِ الْوُسْطَىٰ وَقُومُوا لِلَّهِ قَانِتِينَ ﴾"
    ]
  },
  {
    "id": "wp_mosque_13",
    "title": "مسجد السليمانية في إسطنبول وقت الغروب",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://images.pexels.com/photos/2048865/pexels-photo-2048865.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/2048865/pexels-photo-2048865.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "مسجد السليمانية في إسطنبول وقت الغروب — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ وَأَقِمِ الصَّلَاةَ طَرَفَيِ النَّهَارِ وَزُلَفًا مِنَ اللَّيْلِ ﴾",
    "phraseSubtext": "سورة هود • الآية ١١٤",
    "likesCount": 331,
    "tags": [
      "مساجد وعمارة",
      "مسجد السليمانية في إسطنبول وقت الغروب",
      "﴿ وَأَقِمِ الصَّلَاةَ طَرَفَيِ النَّهَارِ وَزُلَفًا مِنَ اللَّيْلِ ﴾"
    ]
  },
  {
    "id": "wp_mosque_14",
    "title": "مسجد الفتاح العليم والعمارة الإسلامية الحديثة",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://images.pexels.com/photos/2104882/pexels-photo-2104882.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/2104882/pexels-photo-2104882.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "مسجد الفتاح العليم والعمارة الإسلامية الحديثة — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ رَبَّنَا افْتَحْ بَيْنَنَا وَبَيْنَ قَوْمِنَا بِالْحَقِّ وَأَنْتَ خَيْرُ الْفَاتِحِينَ ﴾",
    "phraseSubtext": "سورة الأعراف • الآية ٨٩",
    "likesCount": 290,
    "tags": [
      "مساجد وعمارة",
      "مسجد الفتاح العليم والعمارة الإسلامية الحديثة",
      "﴿ رَبَّنَا افْتَحْ بَيْنَنَا وَبَيْنَ قَوْمِنَا بِالْحَقِّ وَأَنْتَ خَيْرُ الْفَاتِحِينَ ﴾"
    ]
  },
  {
    "id": "wp_nature_1",
    "title": "شروق الفجر الصادق فوق الجبال",
    "category": "nature",
    "categoryName": "الطبيعة والتأمل",
    "url": "https://images.pexels.com/photos/1287145/pexels-photo-1287145.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/1287145/pexels-photo-1287145.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "شروق الفجر الصادق فوق الجبال — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ وَالصُّبْحِ إِذَا تَنَفَّسَ ﴾",
    "phraseSubtext": "سورة التكوير • الآية ١٨",
    "likesCount": 388,
    "tags": [
      "الطبيعة والتأمل",
      "شروق الفجر الصادق فوق الجبال",
      "﴿ وَالصُّبْحِ إِذَا تَنَفَّسَ ﴾"
    ]
  },
  {
    "id": "wp_nature_2",
    "title": "تأمل السماء والنجوم في جوف الليل",
    "category": "nature",
    "categoryName": "الطبيعة والتأمل",
    "url": "https://images.pexels.com/photos/1252890/pexels-photo-1252890.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/1252890/pexels-photo-1252890.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "تأمل السماء والنجوم في جوف الليل — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ رَبَّنَا مَا خَلَقْتَ هَٰذَا بَاطِلًا سُبْحَانَكَ فَقِنَا عَذَابَ النَّارِ ﴾",
    "phraseSubtext": "سورة آل عمران • الآية ١٩١",
    "likesCount": 425,
    "tags": [
      "الطبيعة والتأمل",
      "تأمل السماء والنجوم في جوف الليل",
      "﴿ رَبَّنَا مَا خَلَقْتَ هَٰذَا بَاطِلًا سُبْحَانَكَ فَقِنَا عَذَابَ النَّارِ ﴾"
    ]
  },
  {
    "id": "wp_nature_3",
    "title": "الجبال الرواسي وعظمة الخالق جل جلاله",
    "category": "nature",
    "categoryName": "الطبيعة والتأمل",
    "url": "https://images.pexels.com/photos/417074/pexels-photo-417074.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/417074/pexels-photo-417074.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "الجبال الرواسي وعظمة الخالق جل جلاله — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ وَإِلَى الْجِبَالِ كَيْفَ نُصِبَتْ ﴾",
    "phraseSubtext": "سورة الغاشية • الآية ١٩",
    "likesCount": 349,
    "tags": [
      "الطبيعة والتأمل",
      "الجبال الرواسي وعظمة الخالق جل جلاله",
      "﴿ وَإِلَى الْجِبَالِ كَيْفَ نُصِبَتْ ﴾"
    ]
  },
  {
    "id": "wp_nature_4",
    "title": "أمواج البحر الهادئة عند الغروب الذهبي",
    "category": "nature",
    "categoryName": "الطبيعة والتأمل",
    "url": "https://images.pexels.com/photos/1032650/pexels-photo-1032650.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/1032650/pexels-photo-1032650.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "أمواج البحر الهادئة عند الغروب الذهبي — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ قُلْ لَوْ كَانَ الْبَحْرُ مِدَادًا لِكَلِمَاتِ رَبِّي لَنَفِدَ الْبَحْرُ ﴾",
    "phraseSubtext": "سورة الكهف • الآية ١٠٩",
    "likesCount": 372,
    "tags": [
      "الطبيعة والتأمل",
      "أمواج البحر الهادئة عند الغروب الذهبي",
      "﴿ قُلْ لَوْ كَانَ الْبَحْرُ مِدَادًا لِكَلِمَاتِ رَبِّي لَنَفِدَ الْبَحْرُ ﴾"
    ]
  },
  {
    "id": "wp_nature_5",
    "title": "نزول الغيث والمطر وإحياء الأرض بعد موتها",
    "category": "nature",
    "categoryName": "الطبيعة والتأمل",
    "url": "https://images.pexels.com/photos/15286/pexels-photo-15286.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/15286/pexels-photo-15286.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "نزول الغيث والمطر وإحياء الأرض بعد موتها — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ وَهُوَ الَّذِي يُنَزِّلُ الْغَيْثَ مِنْ بَعْدِ مَا قَنَطُوا وَيَنْشُرُ رَحْمَتَهُ ﴾",
    "phraseSubtext": "سورة الشورى • الآية ٢٨",
    "likesCount": 495,
    "tags": [
      "الطبيعة والتأمل",
      "نزول الغيث والمطر وإحياء الأرض بعد موتها",
      "﴿ وَهُوَ الَّذِي يُنَزِّلُ الْغَيْثَ مِنْ بَعْدِ مَا قَنَطُوا وَيَنْشُرُ رَحْمَتَهُ ﴾"
    ]
  },
  {
    "id": "wp_nature_6",
    "title": "واحة النخيل والعيون الجارية في الصحراء",
    "category": "nature",
    "categoryName": "الطبيعة والتأمل",
    "url": "https://images.pexels.com/photos/273935/pexels-photo-273935.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/273935/pexels-photo-273935.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "واحة النخيل والعيون الجارية في الصحراء — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ وَالنَّخْلَ بَاسِقَاتٍ لَهَا طَلْعٌ نَضِيدٌ • رِزْقًا لِلْعِبَادِ ﴾",
    "phraseSubtext": "سورة ق • الآيتان ١٠-١١",
    "likesCount": 312,
    "tags": [
      "الطبيعة والتأمل",
      "واحة النخيل والعيون الجارية في الصحراء",
      "﴿ وَالنَّخْلَ بَاسِقَاتٍ لَهَا طَلْعٌ نَضِيدٌ • رِزْقًا لِلْعِبَادِ ﴾"
    ]
  },
  {
    "id": "wp_nature_7",
    "title": "الهلال المنير في سماء الليل الصافية",
    "category": "nature",
    "categoryName": "الطبيعة والتأمل",
    "url": "https://images.pexels.com/photos/813269/pexels-photo-813269.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/813269/pexels-photo-813269.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "الهلال المنير في سماء الليل الصافية — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ يَسْأَلُونَكَ عَنِ الْأَهِلَّةِ قُلْ هِيَ مَوَاقِيتُ لِلنَّاسِ وَالْحَجِّ ﴾",
    "phraseSubtext": "سورة البقرة • الآية ١٨٩",
    "likesCount": 418,
    "tags": [
      "الطبيعة والتأمل",
      "الهلال المنير في سماء الليل الصافية",
      "﴿ يَسْأَلُونَكَ عَنِ الْأَهِلَّةِ قُلْ هِيَ مَوَاقِيتُ لِلنَّاسِ وَالْحَجِّ ﴾"
    ]
  },
  {
    "id": "wp_nature_8",
    "title": "الأنهار والجنات الخضراء وتسبيح الكائنات",
    "category": "nature",
    "categoryName": "الطبيعة والتأمل",
    "url": "https://images.pexels.com/photos/3225517/pexels-photo-3225517.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/3225517/pexels-photo-3225517.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "الأنهار والجنات الخضراء وتسبيح الكائنات — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ وَإِنْ مِنْ شَيْءٍ إِلَّا يُسَبِّحُ بِحَمْدِهِ ﴾",
    "phraseSubtext": "سورة الإسراء • الآية ٤٤",
    "likesCount": 364,
    "tags": [
      "الطبيعة والتأمل",
      "الأنهار والجنات الخضراء وتسبيح الكائنات",
      "﴿ وَإِنْ مِنْ شَيْءٍ إِلَّا يُسَبِّحُ بِحَمْدِهِ ﴾"
    ]
  },
  {
    "id": "wp_nature_9",
    "title": "كثبان الرمال الذهبية وقت الأصيل",
    "category": "nature",
    "categoryName": "الطبيعة والتأمل",
    "url": "https://images.pexels.com/photos/1001435/pexels-photo-1001435.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/1001435/pexels-photo-1001435.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "كثبان الرمال الذهبية وقت الأصيل — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ أَفَلَا يَنْظُرُونَ إِلَى الْإِبِلِ كَيْفَ خُلِقَتْ ﴾",
    "phraseSubtext": "سورة الغاشية • الآية ١٧",
    "likesCount": 295,
    "tags": [
      "الطبيعة والتأمل",
      "كثبان الرمال الذهبية وقت الأصيل",
      "﴿ أَفَلَا يَنْظُرُونَ إِلَى الْإِبِلِ كَيْفَ خُلِقَتْ ﴾"
    ]
  },
  {
    "id": "wp_nature_10",
    "title": "شروق الشمس وتجدد الأمل بالله",
    "category": "nature",
    "categoryName": "الطبيعة والتأمل",
    "url": "https://images.pexels.com/photos/189349/pexels-photo-189349.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/189349/pexels-photo-189349.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "شروق الشمس وتجدد الأمل بالله — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ وَالشَّمْسِ وَضُحَاهَا • وَالْقَمَرِ إِذَا تَلَاهَا ﴾",
    "phraseSubtext": "سورة الشمس • الآيتان ١-٢",
    "likesCount": 344,
    "tags": [
      "الطبيعة والتأمل",
      "شروق الشمس وتجدد الأمل بالله",
      "﴿ وَالشَّمْسِ وَضُحَاهَا • وَالْقَمَرِ إِذَا تَلَاهَا ﴾"
    ]
  },
  {
    "id": "wp_nature_11",
    "title": "شلالات المياه العذبة وآيات الإبداع الإلهي",
    "category": "nature",
    "categoryName": "الطبيعة والتأمل",
    "url": "https://images.pexels.com/photos/210186/pexels-photo-210186.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/210186/pexels-photo-210186.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "شلالات المياه العذبة وآيات الإبداع الإلهي — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ وَجَعَلْنَا مِنَ الْمَاءِ كُلَّ شَيْءٍ حَيٍّ أَفَلَا يُؤْمِنُونَ ﴾",
    "phraseSubtext": "سورة الأنبياء • الآية ٣٠",
    "likesCount": 407,
    "tags": [
      "الطبيعة والتأمل",
      "شلالات المياه العذبة وآيات الإبداع الإلهي",
      "﴿ وَجَعَلْنَا مِنَ الْمَاءِ كُلَّ شَيْءٍ حَيٍّ أَفَلَا يُؤْمِنُونَ ﴾"
    ]
  },
  {
    "id": "wp_nature_12",
    "title": "الأشجار المباركة ونور الله في الكون",
    "category": "nature",
    "categoryName": "الطبيعة والتأمل",
    "url": "https://images.pexels.com/photos/1072179/pexels-photo-1072179.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/1072179/pexels-photo-1072179.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "الأشجار المباركة ونور الله في الكون — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ صُنْعَ اللَّهِ الَّذِي أَتْقَنَ كُلَّ شَيْءٍ ﴾",
    "phraseSubtext": "سورة النمل • الآية ٨٨",
    "likesCount": 390,
    "tags": [
      "الطبيعة والتأمل",
      "الأشجار المباركة ونور الله في الكون",
      "﴿ صُنْعَ اللَّهِ الَّذِي أَتْقَنَ كُلَّ شَيْءٍ ﴾"
    ]
  },
  {
    "id": "wp_nature_13",
    "title": "البحيرة الساكنة وانعكاس السماء وقت السحر",
    "category": "nature",
    "categoryName": "الطبيعة والتأمل",
    "url": "https://images.pexels.com/photos/147411/pexels-photo-147411.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/147411/pexels-photo-147411.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "البحيرة الساكنة وانعكاس السماء وقت السحر — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ وَبِالْأَسْحَارِ هُمْ يَسْتَغْفِرُونَ ﴾",
    "phraseSubtext": "سورة الذاريات • الآية ١٨",
    "likesCount": 332,
    "tags": [
      "الطبيعة والتأمل",
      "البحيرة الساكنة وانعكاس السماء وقت السحر",
      "﴿ وَبِالْأَسْحَارِ هُمْ يَسْتَغْفِرُونَ ﴾"
    ]
  },
  {
    "id": "wp_nature_14",
    "title": "أزهار الربيع المتفتحة وبديع خلق الرحمن",
    "category": "nature",
    "categoryName": "الطبيعة والتأمل",
    "url": "https://images.pexels.com/photos/462118/pexels-photo-462118.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/462118/pexels-photo-462118.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "أزهار الربيع المتفتحة وبديع خلق الرحمن — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ فَانْظُرْ إِلَىٰ آثَارِ رَحْمَتِ اللَّهِ كَيْفَ يُحْيِي الْأَرْضَ بَعْدَ مَوْتِهَا ﴾",
    "phraseSubtext": "سورة الروم • الآية ٥٠",
    "likesCount": 356,
    "tags": [
      "الطبيعة والتأمل",
      "أزهار الربيع المتفتحة وبديع خلق الرحمن",
      "﴿ فَانْظُرْ إِلَىٰ آثَارِ رَحْمَتِ اللَّهِ كَيْفَ يُحْيِي الْأَرْضَ بَعْدَ مَوْتِهَا ﴾"
    ]
  },
  {
    "id": "wp_nature_15",
    "title": "الطريق بين الأشجار ودعاء الهداية الصراط المستقيم",
    "category": "nature",
    "categoryName": "الطبيعة والتأمل",
    "url": "https://images.pexels.com/photos/38136/pexels-photo-38136.jpeg?auto=compress&cs=tinysrgb&w=1080",
    "thumbUrl": "https://images.pexels.com/photos/38136/pexels-photo-38136.jpeg?auto=compress&cs=tinysrgb&w=600",
    "resolution": "1080×1920 Full HD",
    "description": "الطريق بين الأشجار ودعاء الهداية الصراط المستقيم — خلفية إسلامية عالية الدقة تُعرض وتُحمَّل عبر الإنترنت عند الطلب دون زيادة حجم التطبيق.",
    "islamicPhrase": "﴿ اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ ﴾",
    "phraseSubtext": "سورة الفاتحة • الآية ٦",
    "likesCount": 461,
    "tags": [
      "الطبيعة والتأمل",
      "الطريق بين الأشجار ودعاء الهداية الصراط المستقيم",
      "﴿ اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ ﴾"
    ]
  },
  {
    "id": "wp_wm_1",
    "title": "الدعاء والخشوع في المسجد الحرام",
    "category": "makkah",
    "categoryName": "الحرمين والأقصى",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/17/Supplicating_Pilgrim_at_Masjid_Al_Haram._Mecca%2C_Saudi_Arabia.jpg/960px-Supplicating_Pilgrim_at_Masjid_Al_Haram._Mecca%2C_Saudi_Arabia.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/17/Supplicating_Pilgrim_at_Masjid_Al_Haram._Mecca%2C_Saudi_Arabia.jpg/960px-Supplicating_Pilgrim_at_Masjid_Al_Haram._Mecca%2C_Saudi_Arabia.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ أُجِيبُ دَعْوَةَ الدَّاعِ إِذَا دَعَانِ ﴾",
    "islamicPhrase": "﴿ وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ أُجِيبُ دَعْوَةَ الدَّاعِ إِذَا دَعَانِ ﴾",
    "phraseSubtext": "سورة البقرة • الآية ١٨٦",
    "likesCount": 615,
    "tags": [
      "الحرمين والأقصى",
      "﴿ وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ أُجِيبُ دَعْوَةَ الدَّاعِ إِذَا دَعَانِ ﴾",
      "سورة البقرة • الآية ١٨٦"
    ]
  },
  {
    "id": "wp_wm_2",
    "title": "منبر الصيف في رحاب المسجد الأقصى",
    "category": "makkah",
    "categoryName": "الحرمين والأقصى",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Al-Aqsa_Mosque_Summer_Pulpit_%28Minbar_al-Sayf%29_on_the_Temple_Mount_%28Jerusalem%2C_2008%29.jpg/960px-Al-Aqsa_Mosque_Summer_Pulpit_%28Minbar_al-Sayf%29_on_the_Temple_Mount_%28Jerusalem%2C_2008%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Al-Aqsa_Mosque_Summer_Pulpit_%28Minbar_al-Sayf%29_on_the_Temple_Mount_%28Jerusalem%2C_2008%29.jpg/960px-Al-Aqsa_Mosque_Summer_Pulpit_%28Minbar_al-Sayf%29_on_the_Temple_Mount_%28Jerusalem%2C_2008%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ رَبَّنَا أَفْرِغْ عَلَيْنَا صَبْرًا وَثَبِّتْ أَقْدَامَنَا ﴾",
    "islamicPhrase": "﴿ رَبَّنَا أَفْرِغْ عَلَيْنَا صَبْرًا وَثَبِّتْ أَقْدَامَنَا ﴾",
    "phraseSubtext": "سورة البقرة • الآية ٢٥٠",
    "likesCount": 540,
    "tags": [
      "الحرمين والأقصى",
      "﴿ رَبَّنَا أَفْرِغْ عَلَيْنَا صَبْرًا وَثَبِّتْ أَقْدَامَنَا ﴾",
      "سورة البقرة • الآية ٢٥٠"
    ]
  },
  {
    "id": "wp_wm_3",
    "title": "رحاب المسجد الكبير في ضياء النهار",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f3/Sheikh_Zayed_Grand_Mosque_in_Abu_Dhabi_-_panoramio.jpg/960px-Sheikh_Zayed_Grand_Mosque_in_Abu_Dhabi_-_panoramio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f3/Sheikh_Zayed_Grand_Mosque_in_Abu_Dhabi_-_panoramio.jpg/960px-Sheikh_Zayed_Grand_Mosque_in_Abu_Dhabi_-_panoramio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ فِي بُيُوتٍ أَذِنَ اللَّهُ أَنْ تُرْفَعَ وَيُذْكَرَ فِيهَا اسْمُهُ ﴾",
    "islamicPhrase": "﴿ فِي بُيُوتٍ أَذِنَ اللَّهُ أَنْ تُرْفَعَ وَيُذْكَرَ فِيهَا اسْمُهُ ﴾",
    "phraseSubtext": "سورة النور • الآية ٣٦",
    "likesCount": 438,
    "tags": [
      "مساجد وعمارة",
      "﴿ فِي بُيُوتٍ أَذِنَ اللَّهُ أَنْ تُرْفَعَ وَيُذْكَرَ فِيهَا اسْمُهُ ﴾",
      "سورة النور • الآية ٣٦"
    ]
  },
  {
    "id": "wp_wm_4",
    "title": "عمارة إسلامية وهدوء الساحات",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/be/Sultan_Qaboos_Grand_Mosque_Muscat_06.JPG/960px-Sultan_Qaboos_Grand_Mosque_Muscat_06.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/be/Sultan_Qaboos_Grand_Mosque_Muscat_06.JPG/960px-Sultan_Qaboos_Grand_Mosque_Muscat_06.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ ﴾",
    "islamicPhrase": "﴿ أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ ﴾",
    "phraseSubtext": "سورة الرعد • الآية ٢٨",
    "likesCount": 392,
    "tags": [
      "مساجد وعمارة",
      "﴿ أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ ﴾",
      "سورة الرعد • الآية ٢٨"
    ]
  },
  {
    "id": "wp_wm_5",
    "title": "إشراقة الشمس على المئذنة الساحلية",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8a/Sunshine_on_mosque_Hassan_II_in_Casablanca%2C_Morocco_-_Flickr_-_Milamber%27s_portfolio.jpg/960px-Sunshine_on_mosque_Hassan_II_in_Casablanca%2C_Morocco_-_Flickr_-_Milamber%27s_portfolio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8a/Sunshine_on_mosque_Hassan_II_in_Casablanca%2C_Morocco_-_Flickr_-_Milamber%27s_portfolio.jpg/960px-Sunshine_on_mosque_Hassan_II_in_Casablanca%2C_Morocco_-_Flickr_-_Milamber%27s_portfolio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ اللَّهُ نُورُ السَّمَاوَاتِ وَالْأَرْضِ ﴾",
    "islamicPhrase": "﴿ اللَّهُ نُورُ السَّمَاوَاتِ وَالْأَرْضِ ﴾",
    "phraseSubtext": "سورة النور • الآية ٣٥",
    "likesCount": 414,
    "tags": [
      "مساجد وعمارة",
      "﴿ اللَّهُ نُورُ السَّمَاوَاتِ وَالْأَرْضِ ﴾",
      "سورة النور • الآية ٣٥"
    ]
  },
  {
    "id": "wp_wm_6",
    "title": "مآذن مسجد السلطان أحمد التاريخية",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Abdullah_fr%C3%A8res_-_Sultan_Ahmet_camii%2C_Istanbul.jpg/960px-Abdullah_fr%C3%A8res_-_Sultan_Ahmet_camii%2C_Istanbul.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Abdullah_fr%C3%A8res_-_Sultan_Ahmet_camii%2C_Istanbul.jpg/960px-Abdullah_fr%C3%A8res_-_Sultan_Ahmet_camii%2C_Istanbul.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ وَتَوَكَّلْ عَلَى الْحَيِّ الَّذِي لَا يَمُوتُ وَسَبِّحْ بِحَمْدِهِ ﴾",
    "islamicPhrase": "﴿ وَتَوَكَّلْ عَلَى الْحَيِّ الَّذِي لَا يَمُوتُ وَسَبِّحْ بِحَمْدِهِ ﴾",
    "phraseSubtext": "سورة الفرقان • الآية ٥٨",
    "likesCount": 377,
    "tags": [
      "مساجد وعمارة",
      "﴿ وَتَوَكَّلْ عَلَى الْحَيِّ الَّذِي لَا يَمُوتُ وَسَبِّحْ بِحَمْدِهِ ﴾",
      "سورة الفرقان • الآية ٥٨"
    ]
  },
  {
    "id": "wp_wm_7",
    "title": "المسجد الشاهي وقباب الحضارة الإسلامية",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Badshahi_Mosque_%28Lahore%29.jpg/960px-Badshahi_Mosque_%28Lahore%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Badshahi_Mosque_%28Lahore%29.jpg/960px-Badshahi_Mosque_%28Lahore%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ قَدْ أَفْلَحَ الْمُؤْمِنُونَ • الَّذِينَ هُمْ فِي صَلَاتِهِمْ خَاشِعُونَ ﴾",
    "islamicPhrase": "﴿ قَدْ أَفْلَحَ الْمُؤْمِنُونَ • الَّذِينَ هُمْ فِي صَلَاتِهِمْ خَاشِعُونَ ﴾",
    "phraseSubtext": "سورة المؤمنون • الآيتان ١-٢",
    "likesCount": 365,
    "tags": [
      "مساجد وعمارة",
      "﴿ قَدْ أَفْلَحَ الْمُؤْمِنُونَ • الَّذِينَ هُمْ فِي صَلَاتِهِمْ خَاشِعُونَ ﴾",
      "سورة المؤمنون • الآيتان ١-٢"
    ]
  },
  {
    "id": "wp_wm_8",
    "title": "قبة المسجد المضيئة على الضفاف",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7f/Putrajaya_Malaysia_Putra-Mosque-06.jpg/960px-Putrajaya_Malaysia_Putra-Mosque-06.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7f/Putrajaya_Malaysia_Putra-Mosque-06.jpg/960px-Putrajaya_Malaysia_Putra-Mosque-06.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ ﴾",
    "islamicPhrase": "﴿ فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ ﴾",
    "phraseSubtext": "سورة البقرة • الآية ١٥٢",
    "likesCount": 389,
    "tags": [
      "مساجد وعمارة",
      "﴿ فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ ﴾",
      "سورة البقرة • الآية ١٥٢"
    ]
  },
  {
    "id": "wp_wm_9",
    "title": "صحن ومآذن الجامع الأزهر الشريف",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b1/Cairo_-_Islamic_district_-_Al_Azhar_Mosque_and_University.JPG/960px-Cairo_-_Islamic_district_-_Al_Azhar_Mosque_and_University.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b1/Cairo_-_Islamic_district_-_Al_Azhar_Mosque_and_University.JPG/960px-Cairo_-_Islamic_district_-_Al_Azhar_Mosque_and_University.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ وَقُلْ رَبِّ زِدْنِي عِلْمًا ﴾",
    "islamicPhrase": "﴿ وَقُلْ رَبِّ زِدْنِي عِلْمًا ﴾",
    "phraseSubtext": "سورة طه • الآية ١١٤",
    "likesCount": 472,
    "tags": [
      "مساجد وعمارة",
      "﴿ وَقُلْ رَبِّ زِدْنِي عِلْمًا ﴾",
      "سورة طه • الآية ١١٤"
    ]
  },
  {
    "id": "wp_wm_10",
    "title": "مصحف شريف مخطوط بالذهب",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/Fols_362b-363a_of_the_Single-Volume_Qur%27an_attributed_to_Ahmed_Karahisari._The_Nasser_D._Khalili_Collection_of_Islamic_Art%2C_QUR_420.jpg/960px-Fols_362b-363a_of_the_Single-Volume_Qur%27an_attributed_to_Ahmed_Karahisari._The_Nasser_D._Khalili_Collection_of_Islamic_Art%2C_QUR_420.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/Fols_362b-363a_of_the_Single-Volume_Qur%27an_attributed_to_Ahmed_Karahisari._The_Nasser_D._Khalili_Collection_of_Islamic_Art%2C_QUR_420.jpg/960px-Fols_362b-363a_of_the_Single-Volume_Qur%27an_attributed_to_Ahmed_Karahisari._The_Nasser_D._Khalili_Collection_of_Islamic_Art%2C_QUR_420.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ إِنَّ هَٰذَا الْقُرْآنَ يَهْدِي لِلَّتِي هِيَ أَقْوَمُ ﴾",
    "islamicPhrase": "﴿ إِنَّ هَٰذَا الْقُرْآنَ يَهْدِي لِلَّتِي هِيَ أَقْوَمُ ﴾",
    "phraseSubtext": "سورة الإسراء • الآية ٩",
    "likesCount": 528,
    "tags": [
      "مساجد وعمارة",
      "﴿ إِنَّ هَٰذَا الْقُرْآنَ يَهْدِي لِلَّتِي هِيَ أَقْوَمُ ﴾",
      "سورة الإسراء • الآية ٩"
    ]
  },
  {
    "id": "wp_wm_11",
    "title": "المآذن المضيئة عند الغسق",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bd/Ali_Mujtaba_WLM2015_FAISAL_MOSQUE_m_10.jpg/960px-Ali_Mujtaba_WLM2015_FAISAL_MOSQUE_m_10.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bd/Ali_Mujtaba_WLM2015_FAISAL_MOSQUE_m_10.jpg/960px-Ali_Mujtaba_WLM2015_FAISAL_MOSQUE_m_10.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ وَسَبِّحْ بِحَمْدِ رَبِّكَ حِينَ تَقُومُ • وَمِنَ اللَّيْلِ فَسَبِّحْهُ ﴾",
    "islamicPhrase": "﴿ وَسَبِّحْ بِحَمْدِ رَبِّكَ حِينَ تَقُومُ • وَمِنَ اللَّيْلِ فَسَبِّحْهُ ﴾",
    "phraseSubtext": "سورة الطور • الآيتان ٤٨-٤٩",
    "likesCount": 342,
    "tags": [
      "مساجد وعمارة",
      "﴿ وَسَبِّحْ بِحَمْدِ رَبِّكَ حِينَ تَقُومُ • وَمِنَ اللَّيْلِ فَسَبِّحْهُ ﴾",
      "سورة الطور • الآيتان ٤٨-٤٩"
    ]
  },
  {
    "id": "wp_wm_12",
    "title": "بلاط ومآذن الجامع الأموي",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d5/Umayyad_Mosque%2C_Damascus.jpg/960px-Umayyad_Mosque%2C_Damascus.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d5/Umayyad_Mosque%2C_Damascus.jpg/960px-Umayyad_Mosque%2C_Damascus.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ وَلَذِكْرُ اللَّهِ أَكْبَرُ وَاللَّهُ يَعْلَمُ مَا تَصْنَعُونَ ﴾",
    "islamicPhrase": "﴿ وَلَذِكْرُ اللَّهِ أَكْبَرُ وَاللَّهُ يَعْلَمُ مَا تَصْنَعُونَ ﴾",
    "phraseSubtext": "سورة العنكبوت • الآية ٤٥",
    "likesCount": 430,
    "tags": [
      "مساجد وعمارة",
      "﴿ وَلَذِكْرُ اللَّهِ أَكْبَرُ وَاللَّهُ يَعْلَمُ مَا تَصْنَعُونَ ﴾",
      "سورة العنكبوت • الآية ٤٥"
    ]
  },
  {
    "id": "wp_wm_13",
    "title": "أقواس وعقود مسجد قرطبة الأندلسي",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/Cordoba_Cathedral_2024_-_Arches.jpg/960px-Cordoba_Cathedral_2024_-_Arches.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/Cordoba_Cathedral_2024_-_Arches.jpg/960px-Cordoba_Cathedral_2024_-_Arches.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ سَلَامٌ قَوْلًا مِنْ رَبٍّ رَحِيمٍ ﴾",
    "islamicPhrase": "﴿ سَلَامٌ قَوْلًا مِنْ رَبٍّ رَحِيمٍ ﴾",
    "phraseSubtext": "سورة يس • الآية ٥٨",
    "likesCount": 398,
    "tags": [
      "مساجد وعمارة",
      "﴿ سَلَامٌ قَوْلًا مِنْ رَبٍّ رَحِيمٍ ﴾",
      "سورة يس • الآية ٥٨"
    ]
  },
  {
    "id": "wp_wm_14",
    "title": "قباب بيضاء ومآذن شامخة",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d1/Kazan_Kremlin_Qolsharif_Mosque_08-2016_img2.jpg/960px-Kazan_Kremlin_Qolsharif_Mosque_08-2016_img2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d1/Kazan_Kremlin_Qolsharif_Mosque_08-2016_img2.jpg/960px-Kazan_Kremlin_Qolsharif_Mosque_08-2016_img2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ إِنَّ اللَّهَ وَمَلَائِكَتَهُ يُصَلُّونَ عَلَى النَّبِيِّ ﴾",
    "islamicPhrase": "﴿ إِنَّ اللَّهَ وَمَلَائِكَتَهُ يُصَلُّونَ عَلَى النَّبِيِّ ﴾",
    "phraseSubtext": "سورة الأحزاب • الآية ٥٦",
    "likesCount": 356,
    "tags": [
      "مساجد وعمارة",
      "﴿ إِنَّ اللَّهَ وَمَلَائِكَتَهُ يُصَلُّونَ عَلَى النَّبِيِّ ﴾",
      "سورة الأحزاب • الآية ٥٦"
    ]
  },
  {
    "id": "wp_wm_15",
    "title": "مسجد بيت الرحمن المبارك",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Meuseujid_Raya_Bayturrahman.JPG/960px-Meuseujid_Raya_Bayturrahman.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Meuseujid_Raya_Bayturrahman.JPG/960px-Meuseujid_Raya_Bayturrahman.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ وَارْكَعُوا مَعَ الرَّاكِعِينَ ﴾",
    "islamicPhrase": "﴿ وَارْكَعُوا مَعَ الرَّاكِعِينَ ﴾",
    "phraseSubtext": "سورة البقرة • الآية ٤٣",
    "likesCount": 325,
    "tags": [
      "مساجد وعمارة",
      "﴿ وَارْكَعُوا مَعَ الرَّاكِعِينَ ﴾",
      "سورة البقرة • الآية ٤٣"
    ]
  },
  {
    "id": "wp_wm_16",
    "title": "الخط العربي والزخرفة الإسلامية",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7e/Decorated_walls_of_Registan_Square_in_Samarkand%2C_Uzbekistan_-_07.jpg/960px-Decorated_walls_of_Registan_Square_in_Samarkand%2C_Uzbekistan_-_07.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7e/Decorated_walls_of_Registan_Square_in_Samarkand%2C_Uzbekistan_-_07.jpg/960px-Decorated_walls_of_Registan_Square_in_Samarkand%2C_Uzbekistan_-_07.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ تَبَارَكَ اسْمُ رَبِّكَ ذِي الْجَلَالِ وَالْإِكْرَامِ ﴾",
    "islamicPhrase": "﴿ تَبَارَكَ اسْمُ رَبِّكَ ذِي الْجَلَالِ وَالْإِكْرَامِ ﴾",
    "phraseSubtext": "سورة الرحمن • الآية ٧٨",
    "likesCount": 384,
    "tags": [
      "مساجد وعمارة",
      "﴿ تَبَارَكَ اسْمُ رَبِّكَ ذِي الْجَلَالِ وَالْإِكْرَامِ ﴾",
      "سورة الرحمن • الآية ٧٨"
    ]
  },
  {
    "id": "wp_wm_17",
    "title": "مدرسة ومسجد السلطان حسن",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/44/Mosque-Madrassa_of_Sultan_Hassan.jpg/960px-Mosque-Madrassa_of_Sultan_Hassan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/44/Mosque-Madrassa_of_Sultan_Hassan.jpg/960px-Mosque-Madrassa_of_Sultan_Hassan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ وَأَقِيمُوا الصَّلَاةَ وَآتُوا الزَّكَاةَ وَأَطِيعُوا الرَّسُولَ لَعَلَّكُمْ تُرْحَمُونَ ﴾",
    "islamicPhrase": "﴿ وَأَقِيمُوا الصَّلَاةَ وَآتُوا الزَّكَاةَ وَأَطِيعُوا الرَّسُولَ لَعَلَّكُمْ تُرْحَمُونَ ﴾",
    "phraseSubtext": "سورة النور • الآية ٥٦",
    "likesCount": 409,
    "tags": [
      "مساجد وعمارة",
      "﴿ وَأَقِيمُوا الصَّلَاةَ وَآتُوا الزَّكَاةَ وَأَطِيعُوا الرَّسُولَ لَعَلَّكُمْ تُرْحَمُونَ ﴾",
      "سورة النور • الآية ٥٦"
    ]
  },
  {
    "id": "wp_wm_18",
    "title": "أروقة وصحن المسجد العتيق",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/Karoleen_Eckerbert_-_Al-Hakim_Mosque_Cairo_Egypt_2012_04.JPG/960px-Karoleen_Eckerbert_-_Al-Hakim_Mosque_Cairo_Egypt_2012_04.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/Karoleen_Eckerbert_-_Al-Hakim_Mosque_Cairo_Egypt_2012_04.JPG/960px-Karoleen_Eckerbert_-_Al-Hakim_Mosque_Cairo_Egypt_2012_04.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ رَبِّ اجْعَلْنِي مُقِيمَ الصَّلَاةِ وَمِنْ ذُرِّيَّتِي ﴾",
    "islamicPhrase": "﴿ رَبِّ اجْعَلْنِي مُقِيمَ الصَّلَاةِ وَمِنْ ذُرِّيَّتِي ﴾",
    "phraseSubtext": "سورة إبراهيم • الآية ٤٠",
    "likesCount": 371,
    "tags": [
      "مساجد وعمارة",
      "﴿ رَبِّ اجْعَلْنِي مُقِيمَ الصَّلَاةِ وَمِنْ ذُرِّيَّتِي ﴾",
      "سورة إبراهيم • الآية ٤٠"
    ]
  },
  {
    "id": "wp_wm_19",
    "title": "صومعة الكتبية وأضواء المغرب",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/Kutubiyya_Mosque%2C_Marrakesh%2C_Morocco%2C_20250124_1834_7027.jpg/960px-Kutubiyya_Mosque%2C_Marrakesh%2C_Morocco%2C_20250124_1834_7027.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/Kutubiyya_Mosque%2C_Marrakesh%2C_Morocco%2C_20250124_1834_7027.jpg/960px-Kutubiyya_Mosque%2C_Marrakesh%2C_Morocco%2C_20250124_1834_7027.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ قُلْ إِنَّ صَلَاتِي وَنُسُكِي وَمَحْيَايَ وَمَمَاتِي لِلَّهِ رَبِّ الْعَالَمِينَ ﴾",
    "islamicPhrase": "﴿ قُلْ إِنَّ صَلَاتِي وَنُسُكِي وَمَحْيَايَ وَمَمَاتِي لِلَّهِ رَبِّ الْعَالَمِينَ ﴾",
    "phraseSubtext": "سورة الأنعام • الآية ١٦٢",
    "likesCount": 446,
    "tags": [
      "مساجد وعمارة",
      "﴿ قُلْ إِنَّ صَلَاتِي وَنُسُكِي وَمَحْيَايَ وَمَمَاتِي لِلَّهِ رَبِّ الْعَالَمِينَ ﴾",
      "سورة الأنعام • الآية ١٦٢"
    ]
  },
  {
    "id": "wp_wm_20",
    "title": "مصحف مزخرف بالخط الإسلامي البديع",
    "category": "mosques",
    "categoryName": "مساجد وعمارة",
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2e/Illuminated_Quran_manuscript_Cifte_Minareli_Medrese_Erzurum_2025.jpeg/960px-Illuminated_Quran_manuscript_Cifte_Minareli_Medrese_Erzurum_2025.jpeg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumbUrl": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2e/Illuminated_Quran_manuscript_Cifte_Minareli_Medrese_Erzurum_2025.jpeg/960px-Illuminated_Quran_manuscript_Cifte_Minareli_Medrese_Erzurum_2025.jpeg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "resolution": "HD Online",
    "description": "﴿ وَنُنَزِّلُ مِنَ الْقُرْآنِ مَا هُوَ شِفَاءٌ وَرَحْمَةٌ لِلْمُؤْمِنِينَ ﴾",
    "islamicPhrase": "﴿ وَنُنَزِّلُ مِنَ الْقُرْآنِ مَا هُوَ شِفَاءٌ وَرَحْمَةٌ لِلْمُؤْمِنِينَ ﴾",
    "phraseSubtext": "سورة الإسراء • الآية ٨٢",
    "likesCount": 503,
    "tags": [
      "مساجد وعمارة",
      "﴿ وَنُنَزِّلُ مِنَ الْقُرْآنِ مَا هُوَ شِفَاءٌ وَرَحْمَةٌ لِلْمُؤْمِنِينَ ﴾",
      "سورة الإسراء • الآية ٨٢"
    ]
  }
];
