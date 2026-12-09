import fs from 'node:fs';
import path from 'node:path';
import {
  API_BASE_STORAGE_KEY,
  getApiBaseUrl,
  resolveApiUrl,
  setApiBaseUrl,
} from '../../utils/apiConfig';
import {
  AZAN_CATALOG_CACHE_KEY,
  SEED_AZAN_LIBRARY_CATALOG,
  fetchCloudAzanCatalog,
} from '../../data/azanLibraryCatalog';
import {
  AZAN_DOWNLOADED_META_KEY,
  azanDownloadManager,
} from '../../utils/azanDownloadManager';
import { getCombinedAzanVoices } from '../../utils/audioPlayer';
import {
  QuranMicRecorder,
  checkSheikhServerHealth,
  submitRecitationForAnalysis,
} from '../../utils/quranRecitationEngine';
import { reminderScheduler } from '../../utils/reminderScheduler';

function mockFetchResponse(
  status: number,
  contentType: string,
  jsonBody?: unknown
) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name: string) =>
        name.toLowerCase() === 'content-type' ? contentType : null,
    },
    json: async () => jsonBody,
  };
}

describe('Master Task Verification: Adhan Library, Smart Sheikh APK, & Isolated Widget Settings', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
    setApiBaseUrl('');
    delete (window as unknown as { AndroidBridge?: unknown }).AndroidBridge;
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: true,
    });
    jest.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.useRealTimers();
  });

  // ===========================================================================
  // 1. Repository Audio & Asset Integrity
  // ===========================================================================
  test('Preserves 6 core Adhan files (مشاري الفجر), Kahf/Sunrise/Iqama audio, and deletes verified zero-ref duplicates', () => {
    const rootDir = process.cwd();
    const requiredFiles = [
      'public/audio/abdulbasit.mp3',
      'public/audio/abdulbasit_fajr.mp3',
      'public/audio/toubar_fajr.mp3',
      'public/audio/hussary.mp3',
      'public/audio/nasser_alqatami.mp3',
      'public/audio/alafasy.mp3',
      'public/audio/kahf_1_3_friday.mp3',
      'public/audio/sunrise_sunset_tasbih.mp3',
      'public/audio/iqama_auto_default.mp3',
      'public/audio/friday_dosari_jumuah.mp3',
      'public/audio/surah_mulk_9pm.mp3',
      'android/app/src/main/assets/audio/friday_dosari_jumuah.mp3',
      'android/app/src/main/assets/audio/surah_mulk_9pm.mp3',
      'public/assets/aistudio/AudioCutter__48k__3__809214b6.mp3',
      'public/assets/aistudio/AudioCutter__48k__4__6d73c073.mp3',
    ];
    for (const rel of requiredFiles) {
      expect(fs.existsSync(path.join(rootDir, rel))).toBe(true);
    }

    const removedDuplicates = [
      'public/assets/aistudio/_______________________1d3cda96.mp3',
      'public/assets/aistudio/__________________________________________48k__e96ba8b5.mp3',
      'public/assets/aistudio/______________________________________________________48k__fef2ff82.mp3',
      'public/assets/aistudio/1794629416999_a48d32bb.jpg',
      'public/assets/aistudio/Screenshot_____-__-__-__-__-__-___96b26121e545231a3c569311a54cda96_c52bf978.jpg',
      'public/assets/aistudio/________________c9b4d1f5.jpg',
    ];
    for (const rel of removedDuplicates) {
      expect(fs.existsSync(path.join(rootDir, rel))).toBe(false);
    }

    const combined = getCombinedAzanVoices(false);
    const alafasy = combined.find((v) => v.id === 'alafasy');
    expect(alafasy).toBeDefined();
    expect(alafasy?.name).toBe('مشاري الفجر');
  });

  // ===========================================================================
  // 2. Online Adhan Library (Catalog Fallback, Native Download, Disk Recovery)
  // ===========================================================================
  test('Adhan catalog resolves API base URL cleanly and falls back to bundled seed on offline or non-JSON response', async () => {
    expect(setApiBaseUrl('https://mozen.example.com///')).toBe('https://mozen.example.com');
    expect(getApiBaseUrl()).toBe('https://mozen.example.com');
    expect(localStorage.getItem(API_BASE_STORAGE_KEY)).toBe('https://mozen.example.com');
    expect(resolveApiUrl('/api/sheikh/health')).toBe('https://mozen.example.com/api/sheikh/health');
    expect(setApiBaseUrl('javascript:alert(1)')).toBe('');

    // Offline fallback returns bundled seed without throwing
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    const offlineCat = await fetchCloudAzanCatalog(true);
    expect(offlineCat.source).toBe('bundled-seed');
    expect(offlineCat.items.length).toBeGreaterThanOrEqual(SEED_AZAN_LIBRARY_CATALOG.length);

    // Non-JSON server response fallback
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
    globalThis.fetch = jest.fn().mockResolvedValue(
      mockFetchResponse(200, 'text/html')
    );
    const htmlFallback = await fetchCloudAzanCatalog(true);
    expect(htmlFallback.source).toBe('bundled-seed');
    expect(localStorage.getItem(AZAN_CATALOG_CACHE_KEY)).toBeNull();
  });

  test('Adhan download manager completes via AndroidBridge, exposes downloaded track to selectors, recovers from disk, and deletes cleanly', async () => {
    const sampleItem = SEED_AZAN_LIBRARY_CATALOG[0];
    let diskTracks: Array<{ id: string; sizeBytes: number; url: string }> = [];

    (window as unknown as { AndroidBridge: Record<string, unknown> }).AndroidBridge = {
      downloadAzanLibraryTrack: jest.fn((id: string) => {
        diskTracks.push({
          id,
          sizeBytes: 201163,
          url: `https://appassets.androidplatform.net/downloaded-azan/${id}.mp3`,
        });
        return true;
      }),
      getAzanLibraryDownloadProgressJson: jest.fn((id: string) =>
        JSON.stringify({
          status: 'completed',
          progressPercent: 100,
          receivedBytes: 201163,
          totalBytes: 201163,
          localUrl: `https://appassets.androidplatform.net/downloaded-azan/${id}.mp3`,
        })
      ),
      getDownloadedAzansJson: jest.fn(() => JSON.stringify(diskTracks)),
      deleteAzanLibraryTrack: jest.fn((id: string) => {
        diskTracks = diskTracks.filter((t) => t.id !== id);
        return true;
      }),
      cancelAzanLibraryDownload: jest.fn(() => true),
    };

    const dlResult = await azanDownloadManager.downloadAzan(sampleItem);
    expect(dlResult.success).toBe(true);
    expect(azanDownloadManager.isDownloaded(sampleItem.id)).toBe(true);
    expect(
      getCombinedAzanVoices(false).some((v) => v.id === sampleItem.id)
    ).toBe(true);

    // Simulate cleared localStorage while native disk file still exists -> recovery reconstructs metadata
    localStorage.removeItem(AZAN_DOWNLOADED_META_KEY);
    expect(azanDownloadManager.isDownloaded(sampleItem.id)).toBe(false);
    azanDownloadManager.syncWithAndroidDiskMetadata();
    expect(azanDownloadManager.isDownloaded(sampleItem.id)).toBe(true);
    expect(azanDownloadManager.resolvePlaybackUrl(sampleItem.id)).toBe(
      `https://appassets.androidplatform.net/downloaded-azan/${sampleItem.id}.mp3`
    );

    // Clean deletion removes metadata and native file
    await azanDownloadManager.deleteDownloadedAzan(sampleItem.id);
    expect(azanDownloadManager.isDownloaded(sampleItem.id)).toBe(false);
    expect(diskTracks.length).toBe(0);
  });

  // ===========================================================================
  // 3. Smart Sheikh APK Native Mic Capture & Server Health Diagnostics
  // ===========================================================================
  test('Smart Sheikh health check reports offline, non-JSON, and configured states accurately without mocking AI results', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    const offlineHealth = await checkSheikhServerHealth();
    expect(offlineHealth.reachable).toBe(false);
    expect(offlineHealth.reason).toBe('offline');

    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
    globalThis.fetch = jest.fn().mockResolvedValue(
      mockFetchResponse(502, 'text/html')
    );
    const badHealth = await checkSheikhServerHealth();
    expect(badHealth.reachable).toBe(false);
    expect(badHealth.reason).toBe('invalid_response');

    globalThis.fetch = jest.fn().mockResolvedValue(
      mockFetchResponse(200, 'application/json', {
        ok: true,
        configured: true,
        model: 'gemini-4-hydrogen',
      })
    );
    const okHealth = await checkSheikhServerHealth();
    expect(okHealth.reachable).toBe(true);
    expect(okHealth.configured).toBe(true);
    expect(okHealth.model).toBe('gemini-4-hydrogen');
  });

  test('QuranMicRecorder captures audio natively via AndroidBridge inside APK WebView', async () => {
    const fakeWavBase64 = btoa('RIFFxxxxWAVEfmt ' + '0'.repeat(1800));
    const startedCalls: Array<{ sens: number; gate: string }> = [];

    (window as unknown as { AndroidBridge: Record<string, unknown> }).AndroidBridge = {
      hasNativeMicPermission: jest.fn(() => true),
      requestNativeMicPermission: jest.fn(() => {}),
      startNativeRecitationRecording: jest.fn((sens: number, gate: string) => {
        startedCalls.push({ sens, gate });
        return JSON.stringify({ ok: true });
      }),
      getNativeRecordingStateJson: jest.fn(() =>
        JSON.stringify({
          recording: true,
          durationMs: 1450,
          micLevel: 0.42,
        })
      ),
      stopNativeRecitationRecordingJson: jest.fn(() =>
        JSON.stringify({
          ok: true,
          audioBase64: fakeWavBase64,
          mimeType: 'audio/wav',
          byteLength: 1400,
          durationMs: 1600,
          peakRms: 0.055,
          hasSpeechEnergy: true,
        })
      ),
      abortNativeRecitationRecording: jest.fn(() => {}),
    };

    const recorder = new QuranMicRecorder();
    const rmsUpdates: number[] = [];
    await recorder.start(
      (rms) => rmsUpdates.push(rms),
      {
        sensitivity: 1.25,
        noiseGateLevel: 'low',
      }
    );

    expect(startedCalls).toEqual([{ sens: 1.25, gate: 'low' }]);
    const clip = await recorder.stopAndFinalize();
    expect(clip.mimeType).toBe('audio/wav');
    expect(clip.byteLength).toBeGreaterThanOrEqual(800);
    expect(clip.hasSpeechEnergy).toBe(true);
    expect(clip.peakRms).toBeCloseTo(0.055, 3);
  });

  test('submitRecitationForAnalysis fails cleanly with Arabic error when offline (never fabricating AI output)', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    await expect(
      submitRecitationForAnalysis({
        clip: {
          audioBase64: btoa('RIFF' + 'x'.repeat(1600)),
          mimeType: 'audio/wav',
          byteLength: 1604,
          durationMs: 2000,
          peakRms: 0.06,
          hasSpeechEnergy: true,
        },
        expectedText: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ',
        surahName: 'الفاتحة',
        surahNumber: 1,
        ayahNumber: 1,
        dialect: 'egyptian',
        mode: 'recitation',
      })
    ).rejects.toThrow(/لا يوجد اتصال بالإنترنت/);
  });

  // ===========================================================================
  // 4. Isolated Sunrise, Duha, & Friday Home Widget Settings
  // ===========================================================================
  test('Updating sunriseAlert, duhaAlert, or fridayKahf via reminderScheduler is strictly isolated without cross-mutation', () => {
    const initial = reminderScheduler.getSettings();
    const initialDuhaEnabled = initial.duhaAlert?.enabled;
    const initialDuhaMinutes = initial.duhaAlert?.minutesAfterSunrise;
    const initialFridayTime = initial.fridayKahf?.time;
    const initialPrePrayerMinutes = initial.prePrayerAlert.minutesBeforePrayer;

    // 1. Modify Sunrise only
    reminderScheduler.updateSection('sunriseAlert', {
      enabled: true,
      offsetMinutes: 12,
      volumePercent: 70,
      notificationOnly: true,
    });
    const afterSunrise = reminderScheduler.getSettings();
    expect(afterSunrise.sunriseAlert?.offsetMinutes).toBe(12);
    expect(afterSunrise.sunriseAlert?.volumePercent).toBe(70);
    expect(afterSunrise.sunriseAlert?.notificationOnly).toBe(true);
    expect(afterSunrise.duhaAlert?.enabled).toBe(initialDuhaEnabled);
    expect(afterSunrise.duhaAlert?.minutesAfterSunrise).toBe(initialDuhaMinutes);
    expect(afterSunrise.fridayKahf?.time).toBe(initialFridayTime);
    expect(afterSunrise.prePrayerAlert.minutesBeforePrayer).toBe(initialPrePrayerMinutes);

    // 2. Modify Duha only
    reminderScheduler.updateSection('duhaAlert', {
      enabled: false,
      minutesAfterSunrise: 35,
      audioFile: 'salawat_2',
      volumePercent: 60,
    });
    const afterDuha = reminderScheduler.getSettings();
    expect(afterDuha.duhaAlert?.enabled).toBe(false);
    expect(afterDuha.duhaAlert?.minutesAfterSunrise).toBe(35);
    expect(afterDuha.duhaAlert?.audioFile).toBe('salawat_2');
    expect(afterDuha.sunriseAlert?.offsetMinutes).toBe(12);
    expect(afterDuha.sunriseAlert?.volumePercent).toBe(70);
    expect(afterDuha.fridayKahf?.time).toBe(initialFridayTime);

    // 3. Modify Friday Kahf only
    reminderScheduler.updateSection('fridayKahf', {
      enabled: true,
      time: '11:15',
      volumePercent: 90,
      notificationOnly: false,
    });
    const afterFriday = reminderScheduler.getSettings();
    expect(afterFriday.fridayKahf?.time).toBe('11:15');
    expect(afterFriday.fridayKahf?.volumePercent).toBe(90);
    // Neither Sunrise nor Duha mutated
    expect(afterFriday.sunriseAlert?.offsetMinutes).toBe(12);
    expect(afterFriday.duhaAlert?.minutesAfterSunrise).toBe(35);

    // 4. Modify Friday Grooming & Friday Kahf Read & Surah Al-Mulk independently
    reminderScheduler.updateSection('fridayGrooming', {
      enabled: false,
      time: '09:45',
    });
    reminderScheduler.updateSection('fridayKahfRead', {
      enabled: true,
      time: '10:30',
    });
    reminderScheduler.updateSection('surahMulk', {
      enabled: true,
      time: '21:00',
      audioFile: 'surah_mulk_9pm',
    });
    const afterNew = reminderScheduler.getSettings();
    expect(afterNew.fridayGrooming?.enabled).toBe(false);
    expect(afterNew.fridayGrooming?.time).toBe('09:45');
    expect(afterNew.fridayKahf?.enabled).toBe(true);
    expect(afterNew.fridayKahfRead?.enabled).toBe(true);
    expect(afterNew.surahMulk?.time).toBe('21:00');
    expect(afterNew.surahMulk?.audioFile).toBe('surah_mulk_9pm');

    // 5. Verify fixed 10:00 AM Duha scheduling independent of Sunrise, plus 21:00 Surah Al-Mulk
    reminderScheduler.updateSection('duhaAlert', {
      enabled: true,
      fixedTime: '10:00',
    });
    const slots = reminderScheduler.calculateUpcomingSlots(new Date(2026, 4, 15, 3, 0, 0));
    const duhaSlot = slots.find((s) => s.section === 'duha_prayer');
    const mulkSlot = slots.find((s) => s.section === 'surah_mulk');
    expect(duhaSlot?.triggerTime.getHours()).toBe(10);
    expect(duhaSlot?.triggerTime.getMinutes()).toBe(0);
    expect(mulkSlot?.triggerTime.getHours()).toBe(21);
    expect(mulkSlot?.triggerTime.getMinutes()).toBe(0);
    expect(mulkSlot?.audioTrackId).toBe('surah_mulk_9pm');

    // 6. Verify reusable AudioPreviewControls & unified warm AzanLibraryModal theme
    const rootDir = process.cwd();
    const audioControlsSrc = fs.readFileSync(path.join(rootDir, 'src/components/common/AudioPreviewControls.tsx'), 'utf8');
    const azanLibSrc = fs.readFileSync(path.join(rootDir, 'src/components/modals/AzanLibraryModal.tsx'), 'utf8');
    expect(audioControlsSrc).toContain('إيقاف نهائي');
    expect(audioControlsSrc).toContain('معاينة قبل الاعتماد');
    expect(azanLibSrc).toContain('#FAF4E4');
    expect(azanLibSrc).toContain('إيقاف نهائي');
  });

  // ===========================================================================
  // 5. Home Widget Gold Frame, PrayerCard Cleanliness, & Evening Azkar Relocation
  // ===========================================================================
  test('Evening Azkar lives under Azkar settings, PrayerCard omits ورد الجمعة on home only, and RafeeqBannerWidget wears matching gold frame', () => {
    const rootDir = process.cwd();

    // 1. Duplicate unreferenced audio leftovers removed cleanly
    expect(fs.existsSync(path.join(rootDir, 'public/assets/aistudio/_48k__5__0477c636.mp3'))).toBe(false);
    expect(
      fs.existsSync(
        path.join(
          rootDir,
          'public/assets/aistudio/_________________________________________________________________________________48k__e8aac75a.mp3'
        )
      )
    ).toBe(false);

    // 2. RafeeqBannerWidget uses the same metallic gold frame and breathing glow as home widgets
    const bannerSrc = fs.readFileSync(path.join(rootDir, 'src/components/RafeeqBannerWidget.tsx'), 'utf8');
    expect(bannerSrc).toContain('rafeeq-gold-frame');
    expect(bannerSrc).toContain('border-[#C5A059]');
    expect(bannerSrc).toContain('goldWidgetBreatheVariants');
    expect(bannerSrc).toContain('goldFrameGlowVariants');
    expect(bannerSrc).toContain('ring-[#E2BD63]/70');

    // 3. Home PrayerCard omits 'ورد الجمعة' / 'Friday Al-Kahf' bar while Friday settings remain intact in advanced modals
    const prayerCardSrc = fs.readFileSync(path.join(rootDir, 'src/components/PrayerCard.tsx'), 'utf8');
    expect(prayerCardSrc).not.toContain('ورد الجمعة');
    expect(prayerCardSrc).not.toContain('Friday Al-Kahf');
    const widgetAdvSrc = fs.readFileSync(
      path.join(rootDir, 'src/components/modals/WidgetAdvancedSettingsModal.tsx'),
      'utf8'
    );
    const prayerSettingsSrc = fs.readFileSync(
      path.join(rootDir, 'src/components/modals/PrayerSettingsModal.tsx'),
      'utf8'
    );
    expect(widgetAdvSrc).toContain('fridayKahf');
    expect(prayerSettingsSrc).toContain('fridayKahf');

    // 4. Evening Azkar has its dedicated control group in Azkar settings & AzkarModal, decoupled from Azan 7-section azkar mutation
    const settingsSrc = fs.readFileSync(path.join(rootDir, 'src/components/modals/SettingsModal.tsx'), 'utf8');
    const azkarModalSrc = fs.readFileSync(path.join(rootDir, 'src/components/modals/AzkarModal.tsx'), 'utf8');
    expect(settingsSrc).toContain("toggleGroup('azkar_massa')");
    expect(settingsSrc).toContain("title: '4. أذكار الصباح'");
    expect(settingsSrc).not.toContain("title: '4. أذكار الصباح والمساء'");
    expect(azkarModalSrc).toContain('التحكم في أذكار المساء');
  });
});

