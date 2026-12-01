export interface AyahTafseerItem {
  surahNumber: number;
  surahName?: string;
  numberInSurah: number;
  ayahNumber?: number;
  text: string;
}

interface TafseerDataset {
  edition?: string;
  source?: string;
  totalAyahs?: number;
  byKey: Record<string, string>;
  byPage?: Record<string, AyahTafseerItem[]>;
}

let cachedTafseer: TafseerDataset | null = null;
let loadingTafseerPromise: Promise<TafseerDataset | null> | null = null;

async function loadTafseerDataset(): Promise<TafseerDataset | null> {
  if (cachedTafseer) return cachedTafseer;
  if (loadingTafseerPromise) return loadingTafseerPromise;

  loadingTafseerPromise = (async () => {
    try {
      const response = await fetch('/data/quran_tafseer_muyassar.json');
      if (!response.ok) {
        throw new Error(`Failed to load tafseer data: ${response.status}`);
      }
      const data: TafseerDataset = await response.json();
      cachedTafseer = data;
      return data;
    } catch (err) {
      console.error('Error loading offline Tafseer:', err);
      return null;
    }
  })();

  return loadingTafseerPromise;
}

export async function getAyahTafseer(
  surahNumber: number,
  numberInSurah: number
): Promise<string> {
  const dataset = await loadTafseerDataset();
  if (!dataset) {
    return 'تعذر تحميل التفسير في الوقت الحالي.';
  }
  const key = `${surahNumber}:${numberInSurah}`;
  return dataset.byKey[key] || 'لا يوجد تفسير متوفر لهذه الآية.';
}

export async function getPageTafseers(pageNumber: number): Promise<AyahTafseerItem[]> {
  const dataset = await loadTafseerDataset();
  if (!dataset || !dataset.byPage) return [];
  return dataset.byPage[String(pageNumber)] || [];
}

export async function searchTafseer(
  query: string,
  limit: number = 30
): Promise<AyahTafseerItem[]> {
  const trimmed = query.trim();
  if (!trimmed || trimmed.length < 2) return [];
  const dataset = await loadTafseerDataset();
  if (!dataset) return [];

  const results: AyahTafseerItem[] = [];
  const normQuery = trimmed.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');

  for (const [key, text] of Object.entries(dataset.byKey)) {
    const normText = text.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');
    if (normText.includes(normQuery)) {
      const [sNum, aNum] = key.split(':');
      results.push({
        surahNumber: Number(sNum),
        numberInSurah: Number(aNum),
        text,
      });
      if (results.length >= limit) break;
    }
  }

  return results;
}
