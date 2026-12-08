import { AzanCatalogItem, SEED_AZAN_LIBRARY_CATALOG } from '../data/azanLibraryCatalog';
import {
  registerDownloadedAzanProvider,
  verifyAudioBufferMagicAndSize,
} from './audioRegistry';

export const AZAN_DOWNLOAD_CACHE_NAME = 'moazen-downloaded-azans-v1';
export const AZAN_DOWNLOADED_META_KEY = 'moazen_downloaded_azans_v1';

export interface DownloadedAzanMeta {
  id: string;
  titleAr: string;
  muezzinAr: string;
  schoolAr: string;
  locationAr: string;
  isFajr: boolean;
  durationLabel: string;
  sizeBytes: number;
  localUrl: string;
  downloadedAt: number;
  verified: boolean;
}

export interface AzanDownloadTaskState {
  id: string;
  status: 'idle' | 'downloading' | 'paused' | 'completed' | 'error' | 'cancelled';
  progressPercent: number;
  receivedBytes: number;
  totalBytes: number;
  canResume: boolean;
  errorMessage?: string;
}

type DownloadStateListener = () => void;

function hasAndroidNativeAzanBridge(): boolean {
  if (typeof window === 'undefined') return false;
  const bridge = (
    window as unknown as {
      AndroidBridge?: {
        downloadAzanLibraryTrack?: (id: string, url: string) => boolean;
      };
    }
  ).AndroidBridge;
  return Boolean(bridge && typeof bridge.downloadAzanLibraryTrack === 'function');
}

function getAndroidBridge(): {
  downloadAzanLibraryTrack?: (id: string, url: string) => boolean;
  cancelAzanLibraryDownload?: (id: string) => boolean;
  deleteAzanLibraryTrack?: (id: string) => boolean;
  getDownloadedAzansJson?: () => string;
  getAzanLibraryDownloadProgressJson?: (id: string) => string;
} | null {
  if (typeof window === 'undefined') return null;
  return (
    (window as unknown as { AndroidBridge?: Record<string, unknown> }).AndroidBridge || null
  ) as {
    downloadAzanLibraryTrack?: (id: string, url: string) => boolean;
    cancelAzanLibraryDownload?: (id: string) => boolean;
    deleteAzanLibraryTrack?: (id: string) => boolean;
    getDownloadedAzansJson?: () => string;
    getAzanLibraryDownloadProgressJson?: (id: string) => string;
  } | null;
}

function sanitizeTrackId(id: string): string {
  const cleaned = String(id || '').trim();
  if (!/^[a-z0-9_-]{2,64}$/.test(cleaned)) {
    throw new Error('معرّف الأذان غير صالح');
  }
  return cleaned;
}

function concatUint8Arrays(chunks: Uint8Array[]): Uint8Array {
  const totalLen = chunks.reduce((acc, c) => acc + c.byteLength, 0);
  const merged = new Uint8Array(totalLen);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

function isRunningUnderAppAssetsOrigin(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hostname === 'appassets.androidplatform.net';
}

class AzanDownloadManager {
  private activeControllers = new Map<string, AbortController>();
  private activeAndroidPolls = new Set<string>();
  private taskStates = new Map<string, AzanDownloadTaskState>();
  private partialChunks = new Map<string, Uint8Array[]>();
  private partialBytes = new Map<string, number>();
  private partialTotals = new Map<string, number>();
  private hydratedBlobUrls = new Map<string, string>();
  private listeners = new Set<DownloadStateListener>();

  constructor() {
    registerDownloadedAzanProvider(() =>
      this.getDownloadedList().map((item) => ({
        id: item.id,
        name: `${item.titleAr} (محمّل)`,
        muezzin: item.muezzinAr,
        location: item.locationAr,
        filePath: this.resolvePlaybackUrl(item.id) || item.localUrl,
        isFajrOnly: item.isFajr,
        durationLabel: item.durationLabel,
      }))
    );

    if (typeof window !== 'undefined') {
      void this.hydrateOfflineBlobUrls();
      this.syncWithAndroidDiskMetadata();
    }
  }

  public subscribe(listener: DownloadStateListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitUpdate(broadcastGlobal: boolean = true): void {
    this.listeners.forEach((cb) => {
      try {
        cb();
      } catch {
        // ignore listener errors
      }
    });
    if (broadcastGlobal && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('azanLibraryUpdated'));
    }
  }

  private readMetaList(): DownloadedAzanMeta[] {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem(AZAN_DOWNLOADED_META_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private writeMetaList(list: DownloadedAzanMeta[]): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(AZAN_DOWNLOADED_META_KEY, JSON.stringify(list));
    } catch {
      // ignore storage quota errors
    }
  }

  public syncWithAndroidDiskMetadata(): void {
    const bridge = getAndroidBridge();
    if (!bridge || typeof bridge.getDownloadedAzansJson !== 'function') return;
    try {
      const json = bridge.getDownloadedAzansJson();
      const nativeIds = JSON.parse(json || '[]') as Array<{
        id: string;
        sizeBytes?: number;
        url?: string;
      }>;
      if (!Array.isArray(nativeIds)) return;

      const nativeSet = new Set(nativeIds.map((x) => x.id));
      const existing = this.readMetaList();
      const kept = existing.filter((m) => nativeSet.has(m.id));
      let changed = kept.length !== existing.length;

      for (const n of nativeIds) {
        const idx = kept.findIndex((m) => m.id === n.id);
        const safeUrl =
          n.url || `https://appassets.androidplatform.net/downloaded-azan/${n.id}.mp3`;
        if (idx >= 0) {
          if (kept[idx].localUrl !== safeUrl || (n.sizeBytes && kept[idx].sizeBytes !== n.sizeBytes)) {
            kept[idx] = {
              ...kept[idx],
              localUrl: safeUrl,
              sizeBytes: n.sizeBytes || kept[idx].sizeBytes,
              verified: true,
            };
            changed = true;
          }
        } else {
          const catalogItem = SEED_AZAN_LIBRARY_CATALOG.find((c) => c.id === n.id);
          kept.push({
            id: n.id,
            titleAr: catalogItem?.titleAr || n.id,
            muezzinAr: catalogItem?.muezzinAr || 'مؤذن المكتبة',
            schoolAr: catalogItem?.schoolAr || 'مكتبة الأذانات',
            locationAr: catalogItem?.locationAr || 'مكتبة رفيق المسلم',
            isFajr: catalogItem?.isFajr ?? n.id.includes('fajr'),
            durationLabel: catalogItem?.durationLabel || '03:00',
            sizeBytes: n.sizeBytes || catalogItem?.estimatedSizeBytes || 0,
            localUrl: safeUrl,
            downloadedAt: Date.now(),
            verified: true,
          });
          changed = true;
        }
      }
      if (changed) {
        this.writeMetaList(kept);
        this.emitUpdate(true);
      }
    } catch {
      // ignore bridge parse failure
    }
  }

  public async hydrateOfflineBlobUrls(): Promise<void> {
    if (typeof window === 'undefined' || !('caches' in window)) return;
    try {
      const cache = await caches.open(AZAN_DOWNLOAD_CACHE_NAME);
      const metas = this.readMetaList();
      for (const meta of metas) {
        if (this.hydratedBlobUrls.has(meta.id)) continue;
        if (meta.localUrl.startsWith('https://appassets.androidplatform.net/')) continue;
        const match = await cache.match(`/downloaded-azan/${meta.id}.mp3`);
        if (match) {
          const blob = await match.blob();
          if (blob.size >= 4096) {
            const blobUrl = URL.createObjectURL(blob);
            this.hydratedBlobUrls.set(meta.id, blobUrl);
          }
        }
      }
    } catch {
      // ignore cache hydration error
    }
  }

  public getDownloadedList(): DownloadedAzanMeta[] {
    return this.readMetaList().filter((item) => item && item.verified !== false);
  }

  public isDownloaded(id: string): boolean {
    return this.getDownloadedList().some((item) => item.id === id);
  }

  public getTaskState(id: string): AzanDownloadTaskState {
    return (
      this.taskStates.get(id) || {
        id,
        status: this.isDownloaded(id) ? 'completed' : 'idle',
        progressPercent: this.isDownloaded(id) ? 100 : 0,
        receivedBytes: 0,
        totalBytes: 0,
        canResume: (this.partialBytes.get(id) || 0) > 0,
      }
    );
  }

  public getPreviewUrl(item: AzanCatalogItem): string {
    const offline = this.resolvePlaybackUrl(item.id);
    if (offline) return offline;
    if (isRunningUnderAppAssetsOrigin()) {
      return item.directUpstreamUrl;
    }
    return item.proxyAudioPath;
  }

  public resolvePlaybackUrl(id: string): string | null {
    const blobUrl = this.hydratedBlobUrls.get(id);
    if (blobUrl) return blobUrl;
    const found = this.readMetaList().find((m) => m.id === id);
    if (!found) return null;
    if (found.localUrl.startsWith('https://appassets.androidplatform.net/')) {
      return found.localUrl;
    }
    return found.localUrl;
  }

  public cancelDownload(id: string): void {
    const ctrl = this.activeControllers.get(id);
    if (ctrl) {
      ctrl.abort();
      this.activeControllers.delete(id);
    }
    const bridge = getAndroidBridge();
    if (bridge && typeof bridge.cancelAzanLibraryDownload === 'function') {
      try {
        bridge.cancelAzanLibraryDownload(id);
      } catch {
        // ignore
      }
    }
    const received = this.partialBytes.get(id) || 0;
    const total = this.partialTotals.get(id) || 0;
    this.taskStates.set(id, {
      id,
      status: 'cancelled',
      progressPercent: total > 0 ? Math.min(99, Math.round((received / total) * 100)) : 0,
      receivedBytes: received,
      totalBytes: total,
      canResume: received > 0,
    });
    this.emitUpdate(false);
  }

  public async downloadAzan(
    item: AzanCatalogItem,
    onProgress?: (state: AzanDownloadTaskState) => void
  ): Promise<{ success: boolean; error?: string; meta?: DownloadedAzanMeta }> {
    const safeId = sanitizeTrackId(item.id);

    // Prevent downloading an already-downloaded file twice
    const existingMeta = this.readMetaList().find((m) => m.id === safeId && m.verified);
    if (existingMeta) {
      const doneState: AzanDownloadTaskState = {
        id: safeId,
        status: 'completed',
        progressPercent: 100,
        receivedBytes: existingMeta.sizeBytes,
        totalBytes: existingMeta.sizeBytes,
        canResume: false,
      };
      this.taskStates.set(safeId, doneState);
      onProgress?.(doneState);
      return { success: true, meta: existingMeta };
    }

    // Prevent concurrent duplicate downloads of the same track
    if (this.activeControllers.has(safeId) || this.activeAndroidPolls.has(safeId)) {
      return { success: false, error: 'التحميل قيد التنفيذ بالفعل لهذا الأذان' };
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const offlineErr = 'لا يوجد اتصال بالإنترنت حالياً. يرجى الاتصال بالشبكة لتحميل الأذان.';
      this.taskStates.set(safeId, {
        id: safeId,
        status: 'error',
        progressPercent: this.taskStates.get(safeId)?.progressPercent || 0,
        receivedBytes: this.partialBytes.get(safeId) || 0,
        totalBytes: item.estimatedSizeBytes || 0,
        canResume: (this.partialBytes.get(safeId) || 0) > 0,
        errorMessage: offlineErr,
      });
      this.emitUpdate(false);
      return { success: false, error: offlineErr };
    }

    // Native Android path (APK permanent filesDir/media/azan/<id>.mp3)
    if (hasAndroidNativeAzanBridge()) {
      return this.downloadViaAndroidBridge(item, safeId, onProgress);
    }

    const controller = new AbortController();
    this.activeControllers.set(safeId, controller);

    const existingOffset = this.partialBytes.get(safeId) || 0;
    const savedChunks = this.partialChunks.get(safeId) || [];
    let expectedTotal = this.partialTotals.get(safeId) || item.estimatedSizeBytes || 0;

    const updateProgress = (state: AzanDownloadTaskState) => {
      this.taskStates.set(safeId, state);
      onProgress?.(state);
      this.emitUpdate(false);
    };

    updateProgress({
      id: safeId,
      status: 'downloading',
      progressPercent:
        expectedTotal > 0 ? Math.min(98, Math.round((existingOffset / expectedTotal) * 100)) : 5,
      receivedBytes: existingOffset,
      totalBytes: expectedTotal,
      canResume: false,
    });

    try {
      const fetchUrl = isRunningUnderAppAssetsOrigin()
        ? item.directUpstreamUrl
        : item.proxyAudioPath;
      const headers: Record<string, string> = {};
      if (existingOffset > 0) {
        headers.Range = `bytes=${existingOffset}-`;
      }

      const response = await fetch(fetchUrl, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });

      if (!response.ok && response.status !== 206) {
        throw new Error(`فشل الاتصال بالخادم (رمز ${response.status})`);
      }

      const isPartial206 = response.status === 206 && existingOffset > 0;
      const chunks: Uint8Array[] = isPartial206 ? [...savedChunks] : [];
      let received = isPartial206 ? existingOffset : 0;

      const contentLenHeader = Number(response.headers.get('content-length') || 0);
      const contentRangeHeader = response.headers.get('content-range') || '';
      const rangeTotalMatch = /\/(\d+)$/.exec(contentRangeHeader);
      if (rangeTotalMatch) {
        expectedTotal = Number(rangeTotalMatch[1]);
      } else if (contentLenHeader > 0) {
        expectedTotal = isPartial206 ? existingOffset + contentLenHeader : contentLenHeader;
      }

      this.partialChunks.set(safeId, chunks);
      this.partialBytes.set(safeId, received);
      this.partialTotals.set(safeId, expectedTotal);

      if (response.body && typeof response.body.getReader === 'function') {
        const reader = response.body.getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value && value.byteLength > 0) {
            chunks.push(value);
            received += value.byteLength;
            this.partialBytes.set(safeId, received);
            const pct =
              expectedTotal > 0
                ? Math.min(99, Math.max(1, Math.round((received / expectedTotal) * 100)))
                : 50;
            updateProgress({
              id: safeId,
              status: 'downloading',
              progressPercent: pct,
              receivedBytes: received,
              totalBytes: expectedTotal,
              canResume: false,
            });
          }
        }
      } else {
        const arrBuf = await response.arrayBuffer();
        const bytes = new Uint8Array(arrBuf);
        chunks.push(bytes);
        received += bytes.byteLength;
      }

      const merged = concatUint8Arrays(chunks);
      const verification = verifyAudioBufferMagicAndSize(merged);
      if (!verification.valid) {
        this.partialChunks.delete(safeId);
        this.partialBytes.delete(safeId);
        this.partialTotals.delete(safeId);
        throw new Error(verification.reason || 'الملف الصوتي المحمّل تالف أو غير مكتمل');
      }

      if (expectedTotal > 0 && merged.byteLength < expectedTotal * 0.7) {
        throw new Error('انقطع التحميل قبل اكتمال الملف — يمكنك الاستكمال');
      }

      const blob = new Blob([new Uint8Array(merged)], {
        type: 'audio/mpeg',
      });
      const localVirtualPath = `/downloaded-azan/${safeId}.mp3`;

      if (typeof window !== 'undefined' && 'caches' in window) {
        try {
          const cache = await caches.open(AZAN_DOWNLOAD_CACHE_NAME);
          await cache.put(
            localVirtualPath,
            new Response(blob, {
              status: 200,
              headers: {
                'Content-Type': 'audio/mpeg',
                'Content-Length': String(merged.byteLength),
              },
            })
          );
        } catch {
          // CacheStorage unavailable in headless tests; fallback still holds blob URL
        }
      }

      if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        const prevBlobUrl = this.hydratedBlobUrls.get(safeId);
        if (prevBlobUrl && prevBlobUrl.startsWith('blob:')) {
          try {
            URL.revokeObjectURL(prevBlobUrl);
          } catch {
            // ignore
          }
        }
        this.hydratedBlobUrls.set(safeId, URL.createObjectURL(blob));
      }

      this.partialChunks.delete(safeId);
      this.partialBytes.delete(safeId);
      this.partialTotals.delete(safeId);
      this.activeControllers.delete(safeId);

      const meta: DownloadedAzanMeta = {
        id: safeId,
        titleAr: item.titleAr,
        muezzinAr: item.muezzinAr,
        schoolAr: item.schoolAr,
        locationAr: item.locationAr,
        isFajr: item.isFajr,
        durationLabel: item.durationLabel,
        sizeBytes: merged.byteLength,
        localUrl: this.hydratedBlobUrls.get(safeId) || localVirtualPath,
        downloadedAt: Date.now(),
        verified: true,
      };

      const nextList = [
        ...this.readMetaList().filter((m) => m.id !== safeId),
        meta,
      ];
      this.writeMetaList(nextList);

      updateProgress({
        id: safeId,
        status: 'completed',
        progressPercent: 100,
        receivedBytes: merged.byteLength,
        totalBytes: merged.byteLength,
        canResume: false,
      });
      this.emitUpdate(true);

      return { success: true, meta };
    } catch (err: unknown) {
      this.activeControllers.delete(safeId);
      const isAbort =
        err instanceof DOMException
          ? err.name === 'AbortError'
          : (err as { name?: string })?.name === 'AbortError';
      const receivedNow = this.partialBytes.get(safeId) || 0;
      const totalNow = this.partialTotals.get(safeId) || expectedTotal;

      const failedState: AzanDownloadTaskState = {
        id: safeId,
        status: isAbort ? 'cancelled' : 'error',
        progressPercent:
          totalNow > 0 ? Math.min(99, Math.round((receivedNow / totalNow) * 100)) : 0,
        receivedBytes: receivedNow,
        totalBytes: totalNow,
        canResume: receivedNow > 0,
        errorMessage: isAbort
          ? 'تم إيقاف التحميل'
          : (err as Error)?.message || 'تعذر تحميل الملف بسبب انقطاع الاتصال',
      };
      this.taskStates.set(safeId, failedState);
      onProgress?.(failedState);
      this.emitUpdate(false);
      return { success: false, error: failedState.errorMessage };
    }
  }

  private async downloadViaAndroidBridge(
    item: AzanCatalogItem,
    safeId: string,
    onProgress?: (state: AzanDownloadTaskState) => void
  ): Promise<{ success: boolean; error?: string; meta?: DownloadedAzanMeta }> {
    const bridge = getAndroidBridge();
    if (!bridge?.downloadAzanLibraryTrack) {
      return { success: false, error: 'جسر الأندرويد غير متاح' };
    }

    const started = bridge.downloadAzanLibraryTrack(safeId, item.directUpstreamUrl);
    if (!started) {
      return { success: false, error: 'تعذر بدء التحميل على الجهاز' };
    }

    this.activeAndroidPolls.add(safeId);
    const updateProgress = (state: AzanDownloadTaskState) => {
      this.taskStates.set(safeId, state);
      onProgress?.(state);
      this.emitUpdate(false);
    };

    updateProgress({
      id: safeId,
      status: 'downloading',
      progressPercent: 10,
      receivedBytes: 0,
      totalBytes: item.estimatedSizeBytes,
      canResume: false,
    });

    return await new Promise((resolve) => {
      const startedAt = Date.now();
      const pollTimer = setInterval(() => {
        try {
          const rawStatus = bridge.getAzanLibraryDownloadProgressJson?.(safeId) || '{}';
          const statusObj = JSON.parse(rawStatus) as {
            status?: string;
            progressPercent?: number;
            receivedBytes?: number;
            totalBytes?: number;
            localUrl?: string;
            errorMessage?: string;
          };

          if (statusObj.status === 'completed') {
            clearInterval(pollTimer);
            this.activeAndroidPolls.delete(safeId);
            const meta: DownloadedAzanMeta = {
              id: safeId,
              titleAr: item.titleAr,
              muezzinAr: item.muezzinAr,
              schoolAr: item.schoolAr,
              locationAr: item.locationAr,
              isFajr: item.isFajr,
              durationLabel: item.durationLabel,
              sizeBytes: statusObj.totalBytes || item.estimatedSizeBytes,
              localUrl:
                statusObj.localUrl ||
                `https://appassets.androidplatform.net/downloaded-azan/${safeId}.mp3`,
              downloadedAt: Date.now(),
              verified: true,
            };
            const nextList = [
              ...this.readMetaList().filter((m) => m.id !== safeId),
              meta,
            ];
            this.writeMetaList(nextList);
            updateProgress({
              id: safeId,
              status: 'completed',
              progressPercent: 100,
              receivedBytes: meta.sizeBytes,
              totalBytes: meta.sizeBytes,
              canResume: false,
            });
            this.emitUpdate(true);
            resolve({ success: true, meta });
            return;
          }

          if (statusObj.status === 'error' || statusObj.status === 'cancelled') {
            clearInterval(pollTimer);
            this.activeAndroidPolls.delete(safeId);
            updateProgress({
              id: safeId,
              status: statusObj.status === 'cancelled' ? 'cancelled' : 'error',
              progressPercent: statusObj.progressPercent || 0,
              receivedBytes: statusObj.receivedBytes || 0,
              totalBytes: statusObj.totalBytes || item.estimatedSizeBytes,
              canResume: (statusObj.receivedBytes || 0) > 0,
              errorMessage: statusObj.errorMessage || 'تعذر إكمال التحميل',
            });
            resolve({ success: false, error: statusObj.errorMessage || 'تعذر إكمال التحميل' });
            return;
          }

          updateProgress({
            id: safeId,
            status: 'downloading',
            progressPercent: statusObj.progressPercent || 15,
            receivedBytes: statusObj.receivedBytes || 0,
            totalBytes: statusObj.totalBytes || item.estimatedSizeBytes,
            canResume: false,
          });

          if (Date.now() - startedAt > 120000) {
            clearInterval(pollTimer);
            this.activeAndroidPolls.delete(safeId);
            resolve({ success: false, error: 'انتهت مهلة التحميل' });
          }
        } catch {
          clearInterval(pollTimer);
          this.activeAndroidPolls.delete(safeId);
          resolve({ success: false, error: 'تعذر قراءة حالة التحميل' });
        }
      }, 300);
    });
  }

  public async deleteDownloadedAzan(id: string): Promise<boolean> {
    const safeId = sanitizeTrackId(id);
    this.cancelDownload(safeId);
    this.partialChunks.delete(safeId);
    this.partialBytes.delete(safeId);
    this.partialTotals.delete(safeId);

    const blobUrl = this.hydratedBlobUrls.get(safeId);
    if (blobUrl && blobUrl.startsWith('blob:') && typeof URL !== 'undefined') {
      try {
        URL.revokeObjectURL(blobUrl);
      } catch {
        // ignore
      }
    }
    this.hydratedBlobUrls.delete(safeId);

    const bridge = getAndroidBridge();
    if (bridge && typeof bridge.deleteAzanLibraryTrack === 'function') {
      try {
        bridge.deleteAzanLibraryTrack(safeId);
      } catch {
        // ignore
      }
    }

    if (typeof window !== 'undefined' && 'caches' in window) {
      try {
        const cache = await caches.open(AZAN_DOWNLOAD_CACHE_NAME);
        await cache.delete(`/downloaded-azan/${safeId}.mp3`);
      } catch {
        // ignore
      }
    }

    const nextList = this.readMetaList().filter((m) => m.id !== safeId);
    this.writeMetaList(nextList);
    this.taskStates.set(safeId, {
      id: safeId,
      status: 'idle',
      progressPercent: 0,
      receivedBytes: 0,
      totalBytes: 0,
      canResume: false,
    });
    this.emitUpdate(true);
    return true;
  }
}

export const azanDownloadManager = new AzanDownloadManager();

export async function hydrateAzanDownloadManager(): Promise<void> {
  azanDownloadManager.syncWithAndroidDiskMetadata();
  await azanDownloadManager.hydrateOfflineBlobUrls();
}

