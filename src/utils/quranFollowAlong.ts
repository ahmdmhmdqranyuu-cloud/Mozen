import type { QuranSurah } from './quranFullService';

export interface FollowAlongAyahRef {
  globalNumber: number;
  surahNumber: number;
  surahName: string;
  numberInSurah: number;
  page: number;
  juz: number;
  text: string;
}

export interface FollowAlongReciterConfig {
  id: string;
  serverKey: string;
  name: string;
  everyAyahFolder: string;
  islamicNetworkEdition: string;
}

export const FOLLOW_ALONG_RECITERS: FollowAlongReciterConfig[] = [
  {
    id: 'alafasy',
    serverKey: 'ar.alafasy',
    name: 'مشاري راشد العفاسي',
    everyAyahFolder: 'Alafasy_128kbps',
    islamicNetworkEdition: 'ar.alafasy',
  },
  {
    id: 'abdulbasit',
    serverKey: 'ar.abdulbasitmurattal',
    name: 'عبد الباسط عبد الصمد (مرتل)',
    everyAyahFolder: 'Abdul_Basit_Murattal_192kbps',
    islamicNetworkEdition: 'ar.abdulbasitmurattal',
  },
  {
    id: 'hussary',
    serverKey: 'ar.husary',
    name: 'محمود خليل الحصري',
    everyAyahFolder: 'Husary_128kbps',
    islamicNetworkEdition: 'ar.husary',
  },
  {
    id: 'shuraym',
    serverKey: 'ar.saoodshuraym',
    name: 'سعود الشريم',
    everyAyahFolder: 'Saood_ash-Shuraym_128kbps',
    islamicNetworkEdition: 'ar.saoodshuraym',
  },
  {
    id: 'minshawi',
    serverKey: 'ar.minshawi',
    name: 'محمد صديق المنشاوي',
    everyAyahFolder: 'Minshawy_Murattal_128kbps',
    islamicNetworkEdition: 'ar.minshawi',
  },
];

export function resolveFollowAlongReciter(reciterIdOrKey: string): FollowAlongReciterConfig {
  return (
    FOLLOW_ALONG_RECITERS.find(
      (r) => r.serverKey === reciterIdOrKey || r.id === reciterIdOrKey
    ) || FOLLOW_ALONG_RECITERS[0]
  );
}

/**
 * Multi-CDN per-Ayah audio candidates (EveryAyah 3+3 padded + Islamic Network global Ayah ID)
 */
export function buildAyahAudioCandidateUrls(
  surahNumber: number,
  numberInSurah: number,
  globalAyahNumber: number,
  reciterIdOrKey: string = 'ar.alafasy'
): string[] {
  const reciter = resolveFollowAlongReciter(reciterIdOrKey);
  const surahPad = String(surahNumber).padStart(3, '0');
  const ayahPad = String(numberInSurah).padStart(3, '0');

  const urls = [
    `https://everyayah.com/data/${reciter.everyAyahFolder}/${surahPad}${ayahPad}.mp3`,
    `https://cdn.islamic.network/quran/audio/128/${reciter.islamicNetworkEdition}/${globalAyahNumber}.mp3`,
    `https://everyayah.com/data/Alafasy_128kbps/${surahPad}${ayahPad}.mp3`,
    `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${globalAyahNumber}.mp3`,
  ];

  return Array.from(new Set(urls));
}

export function flattenQuranForFollowAlong(surahs: QuranSurah[]): FollowAlongAyahRef[] {
  const flat: FollowAlongAyahRef[] = [];
  for (const surah of surahs) {
    for (const ayah of surah.ayahs) {
      flat.push({
        globalNumber: ayah.number,
        surahNumber: surah.number,
        surahName: surah.name,
        numberInSurah: ayah.numberInSurah,
        page: ayah.page,
        juz: ayah.juz,
        text: ayah.text,
      });
    }
  }
  return flat;
}

export function findFollowAlongAyahByLocation(
  flatAyahs: FollowAlongAyahRef[],
  surahNumber: number,
  numberInSurah: number
): FollowAlongAyahRef | null {
  return (
    flatAyahs.find(
      (a) => a.surahNumber === surahNumber && a.numberInSurah === numberInSurah
    ) || null
  );
}

export function getFirstAyahOnPage(
  flatAyahs: FollowAlongAyahRef[],
  pageNumber: number
): FollowAlongAyahRef | null {
  return flatAyahs.find((a) => a.page === pageNumber) || null;
}

export function getNextFollowAlongAyah(
  flatAyahs: FollowAlongAyahRef[],
  currentGlobalNumber: number
): FollowAlongAyahRef | null {
  const idx = flatAyahs.findIndex((a) => a.globalNumber === currentGlobalNumber);
  if (idx < 0 || idx + 1 >= flatAyahs.length) return null;
  return flatAyahs[idx + 1];
}

export function getPrevFollowAlongAyah(
  flatAyahs: FollowAlongAyahRef[],
  currentGlobalNumber: number
): FollowAlongAyahRef | null {
  const idx = flatAyahs.findIndex((a) => a.globalNumber === currentGlobalNumber);
  if (idx <= 0) return null;
  return flatAyahs[idx - 1];
}
