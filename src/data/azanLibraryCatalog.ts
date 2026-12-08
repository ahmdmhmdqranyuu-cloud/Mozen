import { isApiServerAvailable, resolveApiUrl } from '../utils/apiConfig';

export type AzanLibraryStyle = 'haram' | 'fajr' | 'schools' | 'rare' | 'calm' | 'resonant';

export interface AzanCatalogItem {
  id: string;
  titleAr: string;
  muezzinAr: string;
  schoolAr: string;
  locationAr: string;
  style: AzanLibraryStyle;
  styleLabelAr: string;
  isFajr: boolean;
  durationSec: number;
  durationLabel: string;
  estimatedSizeBytes: number;
  sourceLabel: string;
  descriptionAr: string;
  proxyAudioPath: string;
  directUpstreamUrl: string;
}

export interface AzanCatalogResponse {
  version: string;
  updatedAt: string;
  source: 'cloud' | 'cache' | 'bundled-seed';
  items: AzanCatalogItem[];
}

export const AZAN_CATALOG_CACHE_KEY = 'moazen_azan_catalog_cache_v1';

export const SEED_AZAN_LIBRARY_CATALOG: AzanCatalogItem[] = [
  {
    id: 'lib_haram_makki_classic',
    titleAr: 'أذان الحرم المكي الشريف',
    muezzinAr: 'مؤذنو المسجد الحرام',
    schoolAr: 'المدرسة الحجازية المكية',
    locationAr: 'المسجد الحرام - مكة المكرمة',
    style: 'haram',
    styleLabelAr: 'الحرم المكي',
    isFajr: false,
    durationSec: 201,
    durationLabel: '03:21',
    estimatedSizeBytes: 201163,
    sourceLabel: 'أرشيف الصوتيات الإسلامية العام',
    descriptionAr: 'أذان المسجد الحرام بالنبرة المكية الشجية المعهودة.',
    proxyAudioPath: '/api/azan-library/audio/lib_haram_makki_classic',
    directUpstreamUrl:
      'https://archive.org/download/SalatTimesMP3Adhan/Adhans_mp3_files/Adhan/adhan_makkah.mp3',
  },
  {
    id: 'lib_makkah_sheikh_khoja',
    titleAr: 'أذان المغرب من المسجد الحرام',
    muezzinAr: 'الشيخ توفيق خوجة',
    schoolAr: 'المدرسة الحجازية',
    locationAr: 'المسجد الحرام - مكة المكرمة',
    style: 'resonant',
    styleLabelAr: 'جهوري مهيب',
    isFajr: false,
    durationSec: 208,
    durationLabel: '03:28',
    estimatedSizeBytes: 2494936,
    sourceLabel: 'تسجيل مباشر موثق (Archive.org)',
    descriptionAr: 'أذان جهوري خاشع رُفع من رحاب المسجد الحرام بمكة المكرمة.',
    proxyAudioPath: '/api/azan-library/audio/lib_makkah_sheikh_khoja',
    directUpstreamUrl:
      'https://archive.org/download/2913MakkahMaghribAdhanSheikhKhoja/2-9-13%20Makkah%20Maghrib%20Adhan%20Sheikh%20Khoja.mp3',
  },
  {
    id: 'lib_makkah_fajr_haram',
    titleAr: 'أذان الفجر من المسجد الحرام',
    muezzinAr: 'مؤذن المسجد الحرام',
    schoolAr: 'المدرسة المكية للفجر',
    locationAr: 'المسجد الحرام - مكة المكرمة',
    style: 'fajr',
    styleLabelAr: 'أذان الفجر',
    isFajr: true,
    durationSec: 353,
    durationLabel: '05:53',
    estimatedSizeBytes: 5655145,
    sourceLabel: 'أرشيف المسجد الحرام (Archive.org)',
    descriptionAr: 'أذان الفجر كاملًا مع التثويب «الصلاة خير من النوم» من الحرم المكي.',
    proxyAudioPath: '/api/azan-library/audio/lib_makkah_fajr_haram',
    directUpstreamUrl:
      'https://archive.org/download/AdzanDariMasjidAlHaramMakkah/Adzan%20Subuh%20%28Fajr%29%20Dari%20Masjid%20Al-Haram%2C%20Makkah.mp3',
  },
  {
    id: 'lib_madinah_nabawi_classic',
    titleAr: 'أذان المسجد النبوي الشريف',
    muezzinAr: 'مؤذنو الحرم النبوي الشريف',
    schoolAr: 'المدرسة المدنية الأصيلة',
    locationAr: 'المسجد النبوي - المدينة المنورة',
    style: 'haram',
    styleLabelAr: 'المسجد النبوي',
    isFajr: false,
    durationSec: 96,
    durationLabel: '01:36',
    estimatedSizeBytes: 95785,
    sourceLabel: 'أرشيف الصوتيات الإسلامية العام',
    descriptionAr: 'أذان المسجد النبوي الشريف بأسلوب مدني صافٍ وهادئ.',
    proxyAudioPath: '/api/azan-library/audio/lib_madinah_nabawi_classic',
    directUpstreamUrl:
      'https://archive.org/download/SalatTimesMP3Adhan/Adhans_mp3_files/Adhan/adhan_madina.mp3',
  },
  {
    id: 'lib_madinah_sarihi',
    titleAr: 'أذان المسجد النبوي – الشيخ عبدالمجيد السريحي',
    muezzinAr: 'الشيخ عبدالمجيد السريحي',
    schoolAr: 'المدرسة المدنية المعاصرة',
    locationAr: 'المسجد النبوي - المدينة المنورة',
    style: 'resonant',
    styleLabelAr: 'جهوري خاشع',
    isFajr: false,
    durationSec: 208,
    durationLabel: '03:28',
    estimatedSizeBytes: 3328532,
    sourceLabel: 'مكتبة الأذان العالمية (Archive.org)',
    descriptionAr: 'نبرة مدنية عذبة وجهورية رصينة من أذانات المسجد النبوي.',
    proxyAudioPath: '/api/azan-library/audio/lib_madinah_sarihi',
    directUpstreamUrl:
      'https://archive.org/download/SalatTimesMP3Adhan/Adhans_mp3_files/Adhan/abdulmajid_alsarihi.mp3',
  },
  {
    id: 'lib_madinah_rare_1952',
    titleAr: 'أذان المسجد النبوي الشريف – تسجيل نادر 1952',
    muezzinAr: 'مؤذن المسجد النبوي (تراث ١٩٥٢م)',
    schoolAr: 'الأداء التراثي المدني القديم',
    locationAr: 'المدينة المنورة - تسجيل تاريخي',
    style: 'rare',
    styleLabelAr: 'قديم ونادر',
    isFajr: false,
    durationSec: 185,
    durationLabel: '03:05',
    estimatedSizeBytes: 764628,
    sourceLabel: 'أرشيف التسجيلات التاريخية العام',
    descriptionAr: 'تسجيل تراثي نادر من أروقة المدينة المنورة عام 1952م.',
    proxyAudioPath: '/api/azan-library/audio/lib_madinah_rare_1952',
    directUpstreamUrl:
      'https://archive.org/download/SalatTimesMP3Adhan/Adhans_mp3_files/Adhan/adhan_madina_1952.mp3',
  },
  {
    id: 'lib_makkah_basnawi_asr',
    titleAr: 'أذان العصر – الشيخ عبد الله باسنوي',
    muezzinAr: 'الشيخ عبد الله باسنوي',
    schoolAr: 'المدرسة المكية',
    locationAr: 'المسجد الحرام - مكة المكرمة',
    style: 'schools',
    styleLabelAr: 'مدرسة مكية',
    isFajr: false,
    durationSec: 198,
    durationLabel: '03:18',
    estimatedSizeBytes: 2964992,
    sourceLabel: 'تسجيل عام مرخص (Archive.org)',
    descriptionAr: 'أداء متقن على المقامات الحجازية التقليدية.',
    proxyAudioPath: '/api/azan-library/audio/lib_makkah_basnawi_asr',
    directUpstreamUrl:
      'https://archive.org/download/SheikhAbdullahBasnawiAsrAdhanNew/Adhan148235-32532.mp3',
  },
  {
    id: 'lib_egypt_school_classic',
    titleAr: 'الأذان المصري الكلاسيكي',
    muezzinAr: 'مدرسة الإقراء المصرية',
    schoolAr: 'المدرسة المصرية الأصيلة',
    locationAr: 'القاهرة - جمهورية مصر العربية',
    style: 'rare',
    styleLabelAr: 'مدارس وتراث',
    isFajr: false,
    durationSec: 183,
    durationLabel: '03:03',
    estimatedSizeBytes: 182720,
    sourceLabel: 'أرشيف التراث الصوتي العام',
    descriptionAr: 'أذان بالمدرسة المصرية العريقة التي تجمع بين الوقار والتجويد.',
    proxyAudioPath: '/api/azan-library/audio/lib_egypt_school_classic',
    directUpstreamUrl:
      'https://archive.org/download/SalatTimesMP3Adhan/Adhans_mp3_files/Adhan/adhan_egypt.mp3',
  },
  {
    id: 'lib_sham_halab_school',
    titleAr: 'الأذان الشامي الحلبي التراثي',
    muezzinAr: 'مؤذنو حلب الشهباء',
    schoolAr: 'المدرسة الشامية الحلبية',
    locationAr: 'بلاد الشام - حلب',
    style: 'schools',
    styleLabelAr: 'المدرسة الشامية',
    isFajr: false,
    durationSec: 223,
    durationLabel: '03:43',
    estimatedSizeBytes: 222583,
    sourceLabel: 'أرشيف المدارس الصوتية العام',
    descriptionAr: 'أداء شامي حلبي أصيل يتميز بعذوبة المقام وطول النفس.',
    proxyAudioPath: '/api/azan-library/audio/lib_sham_halab_school',
    directUpstreamUrl:
      'https://archive.org/download/SalatTimesMP3Adhan/Adhans_mp3_files/Adhan/adhan_halab.mp3',
  },
  {
    id: 'lib_alosi_calm',
    titleAr: 'أذان هادئ خاشع – الشيخ عبدالرحمن العوسي',
    muezzinAr: 'الشيخ عبدالرحمن العوسي',
    schoolAr: 'المدرسة الخليجية الهادئة',
    locationAr: 'الخبر - المملكة العربية السعودية',
    style: 'calm',
    styleLabelAr: 'صوت هادئ',
    isFajr: false,
    durationSec: 118,
    durationLabel: '01:58',
    estimatedSizeBytes: 2357780,
    sourceLabel: 'مكتبة الأذان العالمية (Archive.org)',
    descriptionAr: 'صوت دافئ وهادئ يبعث الطمأنينة ومناسب للغرف المغلقة والتنبيهات اللطيفة.',
    proxyAudioPath: '/api/azan-library/audio/lib_alosi_calm',
    directUpstreamUrl:
      'https://archive.org/download/SalatTimesMP3Adhan/Adhans_mp3_files/Adhan/abdulrahman_alosi.mp3',
  },
  {
    id: 'lib_nafis_calm',
    titleAr: 'أذان رقيق وخاشع – القارئ أحمد النفيس',
    muezzinAr: 'القارئ أحمد النفيس',
    schoolAr: 'الأداء الخاشع الهادئ',
    locationAr: 'الكويت',
    style: 'calm',
    styleLabelAr: 'صوت هادئ',
    isFajr: false,
    durationSec: 214,
    durationLabel: '03:34',
    estimatedSizeBytes: 3425613,
    sourceLabel: 'مكتبة الأذان العالمية (Archive.org)',
    descriptionAr: 'أذان شجي بصوت صافٍ هادئ يلامس القلوب.',
    proxyAudioPath: '/api/azan-library/audio/lib_nafis_calm',
    directUpstreamUrl:
      'https://archive.org/download/SalatTimesMP3Adhan/Adhans_mp3_files/Adhan/ahmad_nafis1.mp3',
  },
  {
    id: 'lib_fajr_hejaz_mishary',
    titleAr: 'أذان الفجر بالمقام الحجازي – مشاري الفجر',
    muezzinAr: 'مشاري الفجر',
    schoolAr: 'مقام الحجاز للفجر',
    locationAr: 'الكويت',
    style: 'fajr',
    styleLabelAr: 'أذان الفجر',
    isFajr: true,
    durationSec: 221,
    durationLabel: '03:41',
    estimatedSizeBytes: 7080248,
    sourceLabel: 'مكتبة الأذان العالمية (Archive.org)',
    descriptionAr: 'نسخة الفجر على المقام الحجازي الخاشع لصلاة الصبح.',
    proxyAudioPath: '/api/azan-library/audio/lib_fajr_hejaz_mishary',
    directUpstreamUrl:
      'https://archive.org/download/SalatTimesMP3Adhan/Adhans_mp3_files/Adhan/afasi_sobh_hejaz.mp3',
  },
];

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '--';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} ك.ب`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} م.ب`;
}

export function getCachedAzanCatalog(): AzanCatalogResponse {
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(AZAN_CATALOG_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AzanCatalogResponse;
        if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
          return { ...parsed, source: 'cache' };
        }
      }
    } catch {
      // ignore corrupted cache
    }
  }
  return {
    version: '1.0.0',
    updatedAt: '2026-01-01T00:00:00.000Z',
    source: 'bundled-seed',
    items: SEED_AZAN_LIBRARY_CATALOG,
  };
}

export async function fetchCloudAzanCatalog(forceRefresh: boolean = false): Promise<AzanCatalogResponse> {
  if (!isApiServerAvailable()) {
    return getCachedAzanCatalog();
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return getCachedAzanCatalog();
  }
  try {
    const endpoint = forceRefresh
      ? `/api/azan-library/catalog?refresh=1&_t=${Date.now()}`
      : '/api/azan-library/catalog';
    const url = resolveApiUrl(endpoint);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const contentType = res.headers?.get?.('content-type') || '';
    if (contentType && !contentType.toLowerCase().includes('application/json')) {
      throw new Error('Unexpected non-JSON catalog response');
    }
    const json = (await res.json()) as {
      success?: boolean;
      version?: string;
      updatedAt?: string;
      items?: AzanCatalogItem[];
    };
    if (json && Array.isArray(json.items) && json.items.length > 0) {
      const payload: AzanCatalogResponse = {
        version: json.version || '1.0.0',
        updatedAt: json.updatedAt || new Date().toISOString(),
        source: 'cloud',
        items: json.items,
      };
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem(AZAN_CATALOG_CACHE_KEY, JSON.stringify(payload));
        } catch {
          // ignore quota error
        }
      }
      return payload;
    }
  } catch {
    // Fallback to cached catalog or bundled seed seamlessly
  }
  return getCachedAzanCatalog();
}
