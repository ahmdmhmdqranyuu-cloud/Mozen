export interface QuranAyah {
  number: number;
  numberInSurah: number;
  text: string;
  page: number;
  juz: number;
}

export interface QuranSurah {
  number: number;
  name: string;
  englishName?: string;
  englishNameTranslation?: string;
  revelationType: string;
  numberOfAyahs?: number;
  ayahs: QuranAyah[];
}

export interface QuranPageGroup {
  surahNumber: number;
  surahName: string;
  revelationType: string;
  ayahs: QuranAyah[];
}

export interface QuranSearchHit {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  ayahNumberInSurah: number;
  text: string;
  page: number;
}

let cachedSurahs: QuranSurah[] | null = null;
let cachedPagesMap: Map<number, QuranPageGroup[]> | null = null;
let loadingPromise: Promise<QuranSurah[]> | null = null;

export function normalizeArabicText(text: string): string {
  return text
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآء]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u200E\u200F\uFEFF]/g, '')
    .trim();
}

export async function loadFullQuran(): Promise<QuranSurah[]> {
  if (cachedSurahs) return cachedSurahs;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    try {
      const response = await fetch('/data/quran_uthmani.json');
      if (!response.ok) {
        throw new Error(`Failed to load quran data: ${response.status}`);
      }
      const data: QuranSurah[] = await response.json();
      cachedSurahs = data;
      const pagesMap = new Map<number, QuranPageGroup[]>();

      for (const surah of data) {
        for (const ayah of surah.ayahs) {
          const page = ayah.page;
          if (!pagesMap.has(page)) {
            pagesMap.set(page, []);
          }
          const groups = pagesMap.get(page)!;
          let group = groups.find((g) => g.surahNumber === surah.number);
          if (!group) {
            group = {
              surahNumber: surah.number,
              surahName: surah.name,
              revelationType: surah.revelationType,
              ayahs: [],
            };
            groups.push(group);
          }
          group.ayahs.push(ayah);
        }
      }

      cachedPagesMap = pagesMap;
      return data;
    } catch (err) {
      console.error('Error loading offline Quran:', err);
      return [];
    }
  })();

  return loadingPromise;
}

export async function getPageAyahs(pageNumber: number): Promise<QuranPageGroup[]> {
  if (!cachedPagesMap) {
    await loadFullQuran();
  }
  return cachedPagesMap?.get(pageNumber) || [];
}

export async function searchLocalQuran(
  query: string,
  limit: number = 50
): Promise<QuranSearchHit[]> {
  const trimmed = query.trim();
  if (!trimmed || trimmed.length < 2) return [];

  const surahs = await loadFullQuran();
  const normQuery = normalizeArabicText(trimmed);
  const results: QuranSearchHit[] = [];

  for (const surah of surahs) {
    for (const ayah of surah.ayahs) {
      if (normalizeArabicText(ayah.text).includes(normQuery)) {
        results.push({
          surahNumber: surah.number,
          surahName: surah.name,
          ayahNumber: ayah.number,
          ayahNumberInSurah: ayah.numberInSurah,
          text: ayah.text,
          page: ayah.page,
        });
        if (results.length >= limit) return results;
      }
    }
  }

  return results;
}
