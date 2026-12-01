export interface DownloadedRecitationMeta {
  id: string;
  reciterId: string;
  reciterName: string;
  surahNumber: number;
  surahName: string;
  url: string;
  sizeBytes: number;
  downloadedAt: number;
}

const CACHE_NAME = 'azan-recitations-cache-v1';
const META_STORAGE_KEY = 'azan_downloaded_recitations_meta';

class RecitationDownloadManager {
  private metaList: DownloadedRecitationMeta[] = [];

  constructor() {
    this.loadMeta();
  }

  private loadMeta(): void {
    try {
      const raw = localStorage.getItem(META_STORAGE_KEY);
      if (raw) {
        this.metaList = JSON.parse(raw);
      }
    } catch {
      this.metaList = [];
    }
  }

  private saveMeta(): void {
    try {
      localStorage.setItem(META_STORAGE_KEY, JSON.stringify(this.metaList));
    } catch {
      // ignore storage errors
    }
  }

  getDownloadKey(reciterId: string, surahNumber: number): string {
    return `${reciterId}_${surahNumber}`;
  }

  isDownloaded(reciterId: string, surahNumber: number): boolean {
    const key = this.getDownloadKey(reciterId, surahNumber);
    return this.metaList.some((m) => m.id === key);
  }

  getDownloadedList(): DownloadedRecitationMeta[] {
    return [...this.metaList];
  }

  async getPlayableUrl(
    reciterId: string,
    surahNumber: number,
    fallbackUrl: string
  ): Promise<string> {
    this.getDownloadKey(reciterId, surahNumber);
    if (typeof window !== 'undefined' && 'caches' in window) {
      try {
        const cache = await caches.open(CACHE_NAME);
        const matched = await cache.match(fallbackUrl);
        if (matched) {
          const blob = await matched.blob();
          return URL.createObjectURL(blob);
        }
      } catch (err) {
        console.warn('Failed to retrieve audio from cache:', err);
      }
    }
    return fallbackUrl;
  }

  async downloadSurah(
    reciterId: string,
    reciterName: string,
    surahNumber: number,
    surahName: string,
    url: string,
    onProgress?: (percent: number) => void
  ): Promise<boolean> {
    try {
      if (typeof window === 'undefined' || !('caches' in window)) {
        throw new Error('CacheStorage not supported');
      }
      onProgress?.(10);
      const response = await fetch(url, { mode: 'cors' });
      if (!response.ok) {
        throw new Error(`Download failed with status: ${response.status}`);
      }
      onProgress?.(50);
      const cache = await caches.open(CACHE_NAME);
      await cache.put(url, response.clone());
      const blob = await response.blob();
      const sizeBytes = blob.size;
      const key = this.getDownloadKey(reciterId, surahNumber);

      this.metaList = this.metaList.filter((m) => m.id !== key);
      this.metaList.push({
        id: key,
        reciterId,
        reciterName,
        surahNumber,
        surahName,
        url,
        sizeBytes,
        downloadedAt: Date.now(),
      });
      this.saveMeta();
      onProgress?.(100);
      return true;
    } catch (err) {
      console.error('Failed to download recitation:', err);
      return false;
    }
  }

  async deleteDownloadedSurah(
    reciterId: string,
    surahNumber: number,
    url: string
  ): Promise<boolean> {
    try {
      if (typeof window !== 'undefined' && 'caches' in window) {
        const cache = await caches.open(CACHE_NAME);
        await cache.delete(url);
      }
      const key = this.getDownloadKey(reciterId, surahNumber);
      this.metaList = this.metaList.filter((m) => m.id !== key);
      this.saveMeta();
      return true;
    } catch (err) {
      console.error('Failed to delete cached audio:', err);
      return false;
    }
  }

  formatBytes(bytes: number): string {
    if (bytes === 0) return '0 بايت';
    const k = 1024;
    const sizes = ['بايت', 'ك.ب', 'م.ب', 'ج.ب'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / k ** i).toFixed(1))} ${sizes[i]}`;
  }
}

export const recitationDownloadManager = new RecitationDownloadManager();
