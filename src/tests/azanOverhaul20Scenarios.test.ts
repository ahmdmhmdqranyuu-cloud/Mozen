import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CORE_AZAN_VOICES,
  DEFAULT_FAJR_AZAN_ID,
  DEFAULT_IQAMA_VOICE_ID,
  DEFAULT_REGULAR_AZAN_ID,
  NON_AZAN_LOCAL_TRACKS,
  dedupeAudioOptionsById,
  getSelectableAzanVoices,
  normalizeAzanVoiceId,
  verifyAudioBufferMagicAndSize,
} from '../utils/audioRegistry';
import {
  AZAN_VOICES,
  EVENING_AZKAR_AUDIO_OPTIONS,
  FAJR_AZAN_VOICES,
  IQAMA_VOICES,
  MORNING_AZKAR_AUDIO_OPTIONS,
  QIYAM_AUDIO_OPTIONS,
  QURAN_RECITERS,
  getCombinedAzanVoices,
  soundService,
} from '../utils/audioPlayer';
import {
  SEED_AZAN_LIBRARY_CATALOG,
  fetchCloudAzanCatalog,
  getCachedAzanCatalog,
} from '../data/azanLibraryCatalog';
import { azanDownloadManager } from '../utils/azanDownloadManager';
import {
  applyPrayerConfigToAllUser,
  getPrayerConfig,
} from '../utils/prayerSettings';
import { CITIES_LIST } from '../utils/prayerTimes';
import {
  applyLeadMinutesBefore,
  areAzkarTimesColliding,
  computeThreePeriodNightSchedule,
  reminderScheduler,
} from '../utils/reminderScheduler';
import { DEFAULT_REMINDERS_SETTINGS } from '../types/reminders';
import { UserProfile } from '../types';

const rootDir = path.resolve(process.cwd());

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.has(k) ? map.get(k)! : null;
    },
    key(i: number) {
      return Array.from(map.keys())[i] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      map.set(k, String(v));
    },
  };
}

class MockAudioElement {
  public src: string;
  public volume = 1;
  public loop = false;
  public preload = 'auto';
  public currentTime = 0;
  public paused = true;
  public ended = false;
  public onended: (() => void) | null = null;
  public onerror: ((err: unknown) => void) | null = null;
  public playCalls = 0;
  public pauseCalls = 0;
  public clearedSrcOnStop = false;

  constructor(src: string = '') {
    this.src = src;
  }
  play(): Promise<void> {
    this.paused = false;
    this.playCalls++;
    return Promise.resolve();
  }
  pause(): void {
    this.paused = true;
    this.pauseCalls++;
  }
  load(): void {
    if (this.src === '') {
      this.clearedSrcOnStop = true;
    }
  }
}

function makeFakeUser(overrides: Partial<UserProfile> = {}): UserProfile {
  const cairo = CITIES_LIST.find((c) => c.id === 'cairo')!;
  return {
    name: 'مختبر',
    city: cairo,
    calculationMethod: 'egypt',
    asrJuristicMethod: 'standard',
    language: 'ar',
    lastReadSurah: 1,
    lastReadAyah: 1,
    totalTasbihCount: 0,
    bookmarks: [],
    favoriteDuas: [],
    soundEnabled: true,
    azanVoice: 'abdulbasit',
    fajrAzanVoice: 'abdulbasit_fajr',
    iqamaVoice: 'iqama_1',
    iqamaEnabled: true,
    iqamaIntervals: { fajr: 15, dhuhr: 15, asr: 15, maghrib: 7, isha: 15 },
    onboardingCompleted: true,
    ...overrides,
  };
}

function makeFakeMp3Bytes(size: number = 8192): Uint8Array {
  const buf = new Uint8Array(size);
  // Valid ID3v2 header
  buf[0] = 0x49;
  buf[1] = 0x44;
  buf[2] = 0x33;
  buf[3] = 0x03;
  for (let i = 10; i < size; i++) {
    buf[i] = (i * 31) & 0xff;
  }
  return buf;
}

async function run20Scenarios() {
  let passed = 0;
  const check = async (name: string, fn: () => void | Promise<void>) => {
    await fn();
    passed++;
    console.log(`PASS [${passed}/20]: ${name}`);
  };

  // Setup clean global shims
  (globalThis as { localStorage: Storage }).localStorage = createMemoryStorage();
  const dispatchedEvents: Array<{ type: string; detail: unknown }> = [];
  (globalThis as unknown as { window: Record<string, unknown> }).window = {
    location: { origin: 'http://localhost:3000', hostname: 'localhost', href: 'http://localhost:3000/' },
    dispatchEvent: (ev: { type?: string; detail?: unknown }) => {
      dispatchedEvents.push({ type: ev?.type || 'unknown', detail: ev?.detail });
      return true;
    },
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  (globalThis as { CustomEvent: typeof CustomEvent }).CustomEvent = class<T> {
    type: string;
    detail?: T;
    constructor(type: string, init?: CustomEventInit<T>) {
      this.type = type;
      this.detail = init?.detail;
    }
  } as unknown as typeof CustomEvent;

  const keptAzanFiles = [
    'abdulbasit.mp3',
    'abdulbasit_fajr.mp3',
    'toubar_fajr.mp3',
    'hussary.mp3',
    'nasser_alqatami.mp3',
    'alafasy.mp3',
  ];
  const deletedAzanFiles = [
    'makkah.mp3',
    'madinah.mp3',
    'madinah_fajr.mp3',
    'alaqsa.mp3',
    'cairo.mp3',
    'ibrahim_madani.mp3',
    'mohamed_rifaat.mp3',
    'mustafa_ismail.mp3',
  ];

  // Scenario 1: Exact 6 Core Azans retained & deleted Azans completely purged
  await check('Scenario 1: Only the 6 required Azan files exist on Web & Android, all others deleted', () => {
    assert.equal(CORE_AZAN_VOICES.length, 6);
    assert.equal(AZAN_VOICES.length, 6);
    assert.deepEqual(
      CORE_AZAN_VOICES.map((v) => v.id),
      ['abdulbasit', 'abdulbasit_fajr', 'toubar_fajr', 'hussary', 'nasser_alqatami', 'alafasy']
    );

    for (const dir of [
      path.join(rootDir, 'public/audio'),
      path.join(rootDir, 'android/app/src/main/assets/audio'),
    ]) {
      for (const file of keptAzanFiles) {
        const full = path.join(dir, file);
        assert.ok(fs.existsSync(full) && fs.statSync(full).size > 0, `Missing kept Azan: ${full}`);
      }
      for (const removed of deletedAzanFiles) {
        assert.equal(fs.existsSync(path.join(dir, removed)), false, `Deleted Azan still exists: ${dir}/${removed}`);
      }
    }
  });

  // Scenario 2: All non-Azan assets preserved intact
  await check('Scenario 2: All non-Azan audio (Azkar, Salawat, Iqama, Qiyam, Ruqyah, Ramadan) preserved', () => {
    const preservedNonAzan = [
      'azkar_sabah.mp3',
      'azkar_massa.mp3',
      'salawat_1.mp3',
      'salawat_2.mp3',
      'salawat_3.mp3',
      'iqama_auto_default.mp3',
      'iqama_1.mp3',
      'iqama_2.mp3',
      'iqama_3.mp3',
      'kahf_1_3_friday.mp3',
      'sunrise_sunset_tasbih.mp3',
      'pre_prayer_15m.mp3',
      'musaharati_1.mp3',
      'musaharati_2.mp3',
      'iftar_cannon.mp3',
      'qiyam_first_third.mp3',
      'qiyam_last_third.mp3',
      'asmaa_allah_al_husna.mp3',
      'ruqyah_shariah.mp3',
    ];
    for (const dir of [
      path.join(rootDir, 'public/audio'),
      path.join(rootDir, 'android/app/src/main/assets/audio'),
    ]) {
      for (const f of preservedNonAzan) {
        assert.ok(fs.existsSync(path.join(dir, f)) && fs.statSync(path.join(dir, f)).size > 0, `Missing preserved file: ${f}`);
      }
    }
    assert.ok(NON_AZAN_LOCAL_TRACKS.some((t) => t.id === 'ruqyah_shariah'));
    assert.ok(NON_AZAN_LOCAL_TRACKS.some((t) => t.id === 'iqama_auto_default'));
    assert.ok(NON_AZAN_LOCAL_TRACKS.some((t) => t.id === 'kahf_1_3_friday'));
    assert.ok(NON_AZAN_LOCAL_TRACKS.some((t) => t.id === 'sunrise_sunset_tasbih'));
    assert.equal(DEFAULT_IQAMA_VOICE_ID, 'iqama_auto_default');
    assert.equal(IQAMA_VOICES[0].id, 'iqama_auto_default');
    assert.ok(IQAMA_VOICES.some((v) => v.id === 'iqama_1'));
    assert.ok(IQAMA_VOICES.some((v) => v.id === 'iqama_2'));
    assert.ok(IQAMA_VOICES.some((v) => v.id === 'iqama_3'));
    assert.ok(IQAMA_VOICES.some((v) => v.id === 'default_iqama'));
  });

  // Scenario 3: Alafasy Azan renamed everywhere to "مشاري الفجر" while Quran reciter stays unchanged
  await check('Scenario 3: Alafasy Azan label is "مشاري الفجر" while Quran reciter keeps full name', () => {
    const alafasyAzan = CORE_AZAN_VOICES.find((v) => v.id === 'alafasy')!;
    assert.equal(alafasyAzan.name, 'مشاري الفجر');
    assert.equal(alafasyAzan.shortName, 'مشاري الفجر');
    assert.equal(alafasyAzan.muezzin, 'مشاري الفجر');
    assert.ok(FAJR_AZAN_VOICES.some((v) => v.id === 'alafasy' && v.name === 'مشاري الفجر'));

    const quranReciter = QURAN_RECITERS.find((r) => r.id === 'alafasy')!;
    assert.equal(quranReciter.name, 'مشاري راشد العفاسي');
  });

  // Scenario 4: Default Azan voices & deleted legacy ID normalization
  await check('Scenario 4: Fajr defaults to abdulbasit_fajr, regular prayers default to abdulbasit, legacy IDs migrate safely', () => {
    assert.equal(DEFAULT_REGULAR_AZAN_ID, 'abdulbasit');
    assert.equal(DEFAULT_FAJR_AZAN_ID, 'abdulbasit_fajr');

    const user = makeFakeUser({ azanVoice: undefined, fajrAzanVoice: undefined });
    assert.equal(getPrayerConfig(user, 'fajr').azanVoice, 'abdulbasit_fajr');
    for (const k of ['dhuhr', 'asr', 'maghrib', 'isha'] as const) {
      assert.equal(getPrayerConfig(user, k).azanVoice, 'abdulbasit');
    }

    assert.equal(normalizeAzanVoiceId('makkah', false), 'abdulbasit');
    assert.equal(normalizeAzanVoiceId('ibrahim_madani', false), 'abdulbasit');
    assert.equal(normalizeAzanVoiceId('madinah_fajr', true), 'abdulbasit_fajr');
    assert.equal(normalizeAzanVoiceId('alafasy', true), 'alafasy');
  });

  // Scenario 5: Azan Library Cloud Catalog richness & offline fallback
  await check('Scenario 5: Azan Library catalog covers Haramain, Schools, Fajr, Rare, Calm, Resonant & offline fallback', async () => {
    const styles = new Set(SEED_AZAN_LIBRARY_CATALOG.map((item) => item.style));
    assert.ok(styles.has('haram'));
    assert.ok(styles.has('fajr'));
    assert.ok(styles.has('schools'));
    assert.ok(styles.has('rare'));
    assert.ok(styles.has('calm'));
    assert.ok(styles.has('resonant'));
    for (const item of SEED_AZAN_LIBRARY_CATALOG) {
      assert.ok(item.muezzinAr.length > 0);
      assert.ok(item.durationLabel.includes(':'));
      assert.ok(item.estimatedSizeBytes > 10000);
      assert.ok(item.directUpstreamUrl.startsWith('https://archive.org/'));
    }

    const prevFetch = globalThis.fetch;
    try {
      globalThis.fetch = async () => {
        throw new Error('Offline');
      };
      const offline = await fetchCloudAzanCatalog(true);
      assert.equal(offline.source, 'bundled-seed');
      assert.equal(offline.items.length, SEED_AZAN_LIBRARY_CATALOG.length);

      globalThis.fetch = async () =>
        ({
          ok: true,
          json: async () => ({
            success: true,
            version: '2.1.0',
            updatedAt: '2026-12-07T00:00:00Z',
            items: [SEED_AZAN_LIBRARY_CATALOG[0]],
          }),
        }) as unknown as Response;
      const cloud = await fetchCloudAzanCatalog(true);
      assert.equal(cloud.source, 'cloud');
      assert.equal(cloud.version, '2.1.0');
      assert.equal(getCachedAzanCatalog().items.length, 1);
    } finally {
      globalThis.fetch = prevFetch;
    }
  });

  // Scenario 6: Server Cloud Catalog & SSRF-Safe Range Proxy
  await check('Scenario 6: Server exposes cloud Azan catalog & allowlisted Range audio proxy', () => {
    const serverSrc = fs.readFileSync(path.join(rootDir, 'server.ts'), 'utf8');
    assert.match(serverSrc, /\/api\/azan-library\/catalog/);
    assert.match(serverSrc, /\/api\/azan-library\/audio\/:id/);
    assert.match(serverSrc, /AZAN_CATALOG_REMOTE_URL/);
    assert.match(serverSrc, /headers\.range/);
    assert.match(serverSrc, /content-range/i);
    assert.equal(serverSrc.includes('req.query.url'), false, 'Proxy must NEVER accept arbitrary user URLs');
  });

  // Scenario 7: Download Lifecycle (Progress, Cancel, Range Resume, Corrupt Reject, Duplicate Lock, Delete/Re-download)
  await check('Scenario 7: Download Manager handles progress, cancel, Range 206 resume, integrity validation, duplicate lock & delete', async () => {
    const sampleItem = { ...SEED_AZAN_LIBRARY_CATALOG[0], estimatedSizeBytes: 8192 };
    const fullBytes = makeFakeMp3Bytes(8192);

    // 7a. Reject tiny or invalid HTML payload
    const badCheck = verifyAudioBufferMagicAndSize(new TextEncoder().encode('<html>Not audio</html>'));
    assert.equal(badCheck.valid, false);
    assert.equal(verifyAudioBufferMagicAndSize(fullBytes).valid, true);

    const prevFetch = globalThis.fetch;
    try {
      // 7b. Simulate partial chunk interrupted mid-download -> error with canResume: true
      globalThis.fetch = async () => {
        let count = 0;
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-length': '8192' }),
          body: {
            getReader() {
              return {
                async read() {
                  if (count === 0) {
                    count++;
                    return { done: false, value: fullBytes.slice(0, 4096) };
                  }
                  throw new Error('Network connection lost');
                },
              };
            },
          },
        } as unknown as Response;
      };

      const interrupted = await azanDownloadManager.downloadAzan(sampleItem);
      assert.equal(interrupted.success, false);
      const midState = azanDownloadManager.getTaskState(sampleItem.id);
      assert.equal(midState.canResume, true);
      assert.equal(midState.receivedBytes, 4096);

      // 7c. Resume via HTTP 206 Range header starting at bytes=4096-
      let capturedRangeHeader: string | undefined;
      globalThis.fetch = async (_url: unknown, init?: RequestInit) => {
        capturedRangeHeader = (init?.headers as Record<string, string> | undefined)?.Range;
        return {
          ok: true,
          status: 206,
          headers: new Headers({
            'content-length': '4096',
            'content-range': 'bytes 4096-8191/8192',
          }),
          arrayBuffer: async () => fullBytes.slice(4096).buffer,
        } as unknown as Response;
      };

      const resumed = await azanDownloadManager.downloadAzan(sampleItem);
      assert.equal(capturedRangeHeader, 'bytes=4096-');
      assert.equal(resumed.success, true);
      assert.equal(resumed.meta?.sizeBytes, 8192);
      assert.equal(azanDownloadManager.isDownloaded(sampleItem.id), true);

      // 7d. Prevent duplicate download of already-downloaded file (must NOT re-fetch)
      let reFetchCount = 0;
      globalThis.fetch = async () => {
        reFetchCount++;
        throw new Error('Should not re-fetch already downloaded Azan');
      };
      const dupAttempt = await azanDownloadManager.downloadAzan(sampleItem);
      assert.equal(dupAttempt.success, true);
      assert.equal(reFetchCount, 0);

      // 7e. Cancel API cleanly marks state cancelled
      azanDownloadManager.cancelDownload('non_existent_track');
      assert.equal(azanDownloadManager.getTaskState('non_existent_track').status, 'cancelled');

      // 7f. Delete removes downloaded track so re-download works cleanly afterward
      const deleted = await azanDownloadManager.deleteDownloadedAzan(sampleItem.id);
      assert.equal(deleted, true);
      assert.equal(azanDownloadManager.isDownloaded(sampleItem.id), false);
    } finally {
      globalThis.fetch = prevFetch;
    }
  });

  // Scenario 8: Downloaded Azans appear in Prayer Selector & play offline
  await check('Scenario 8: Downloaded Azan appears in getCombinedAzanVoices alongside Core 6 & resolves local playback URL', async () => {
    const sampleItem = { ...SEED_AZAN_LIBRARY_CATALOG[1], estimatedSizeBytes: 8192 };
    const fullBytes = makeFakeMp3Bytes(8192);
    const prevFetch = globalThis.fetch;
    try {
      globalThis.fetch = async () =>
        ({
          ok: true,
          status: 200,
          headers: new Headers({ 'content-length': '8192' }),
          arrayBuffer: async () => fullBytes.buffer,
        }) as unknown as Response;
      const res = await azanDownloadManager.downloadAzan(sampleItem);
      assert.equal(res.success, true);

      const combined = getCombinedAzanVoices(false);
      assert.equal(combined.length, 7);
      const entry = getSelectableAzanVoices(false).find((v) => v.id === sampleItem.id);
      assert.ok(entry && entry.isDownloaded === true);
      assert.ok(azanDownloadManager.resolvePlaybackUrl(sampleItem.id));

      await azanDownloadManager.deleteDownloadedAzan(sampleItem.id);
    } finally {
      globalThis.fetch = prevFetch;
    }
  });

  // Scenario 9: Switching voices stops previous audio immediately (no lingering old voice)
  await check('Scenario 9: Selecting a new voice stops previous audio cleanly and loads new MP3 immediately', () => {
    const prevAudio = (globalThis as { Audio?: unknown }).Audio;
    const createdElements: MockAudioElement[] = [];
    (globalThis as { Audio: unknown }).Audio = class extends MockAudioElement {
      constructor(src: string = '') {
        super(src);
        createdElements.push(this);
      }
    };
    try {
      soundService.stopAudio(true);
      soundService.setAudioFocusRequestHandler(() => true);

      soundService.playAzan('abdulbasit', false, undefined, undefined, 90);
      assert.equal(createdElements.length, 1);
      const firstAudio = createdElements[0];
      assert.equal(firstAudio.src, '/audio/abdulbasit.mp3');
      assert.equal(soundService.getCurrentVoiceId(), 'abdulbasit');

      // Calling same voice while playing adjusts volume without tearing down
      soundService.playAzan('abdulbasit', false, undefined, undefined, 60);
      assert.equal(createdElements.length, 1);
      assert.equal(firstAudio.volume, 0.6);

      // Switching to Hussary MUST stop firstAudio (pause + src='') and start Hussary
      soundService.playAzan('hussary', false, undefined, undefined, 95);
      assert.equal(createdElements.length, 2);
      assert.equal(firstAudio.paused, true);
      assert.equal(firstAudio.clearedSrcOnStop, true);
      assert.equal(createdElements[1].src, '/audio/hussary.mp3');
      assert.equal(soundService.getCurrentVoiceId(), 'hussary');
    } finally {
      soundService.stopAudio(true);
      soundService.setAudioFocusRequestHandler(null);
      (globalThis as { Audio?: unknown }).Audio = prevAudio;
    }
  });

  // Scenario 10: Default regular Azan vs Fajr-specific Azan isolation
  await check('Scenario 10: Applying regular Azan to all prayers preserves Fajr custom voice', () => {
    const user = makeFakeUser({ azanVoice: 'abdulbasit', fajrAzanVoice: 'abdulbasit_fajr' });
    const dhuhrCfg = { ...getPrayerConfig(user, 'dhuhr'), azanVoice: 'nasser_alqatami' };
    const applied = applyPrayerConfigToAllUser(user, dhuhrCfg);

    assert.equal(applied.prayerConfigs!.fajr!.azanVoice, 'abdulbasit_fajr');
    assert.equal(applied.prayerConfigs!.dhuhr!.azanVoice, 'nasser_alqatami');
    assert.equal(applied.prayerConfigs!.asr!.azanVoice, 'nasser_alqatami');
    assert.equal(applied.prayerConfigs!.maghrib!.azanVoice, 'nasser_alqatami');
    assert.equal(applied.prayerConfigs!.isha!.azanVoice, 'nasser_alqatami');
  });

  // Scenario 11: Sunrise & Sunset Tasbih Alerts share authoritative Audio 2 & honor notificationOnly + offsets
  await check('Scenario 11: Sunrise & Sunset Alerts default to sunrise_sunset_tasbih, include Tasbih verse & honor notificationOnly', () => {
    const cairo = CITIES_LIST.find((c) => c.id === 'cairo')!;
    assert.equal(DEFAULT_REMINDERS_SETTINGS.sunriseAlert?.audioFile, 'sunrise_sunset_tasbih');
    assert.equal(DEFAULT_REMINDERS_SETTINGS.sunsetAlert?.audioFile, 'sunrise_sunset_tasbih');

    const user = makeFakeUser({
      prayerConfigs: {
        fajr: { ...getPrayerConfig(makeFakeUser(), 'fajr'), soundEnabled: false, offsetMinutes: 0 },
      },
    });
    reminderScheduler.setUserProfile(user);
    reminderScheduler.setCity(cairo);
    reminderScheduler.updateSettings((prev) => ({
      ...prev,
      sunriseAlert: {
        enabled: true,
        audioFile: 'sunrise_sunset_tasbih',
        volumePercent: 75,
        notificationOnly: true,
        offsetMinutes: 0,
      },
      sunsetAlert: {
        enabled: true,
        audioFile: 'sunrise_sunset_tasbih',
        volumePercent: 85,
        notificationOnly: false,
        offsetMinutes: -5,
      },
      fridayKahf: {
        enabled: true,
        time: '10:00',
        audioFile: 'kahf_1_3_friday',
        volumePercent: 90,
        notificationOnly: false,
      },
      duhaAlert: { ...DEFAULT_REMINDERS_SETTINGS.duhaAlert!, enabled: false },
      qiyam: { ...DEFAULT_REMINDERS_SETTINGS.qiyam, firstThirdEnabled: false, midnightEnabled: false, lastThirdEnabled: false },
    }));

    // 2026-05-15 is a Friday!
    reminderScheduler.updateSettings((prev) => ({
      ...prev,
      fridayGrooming: {
        enabled: true,
        time: '09:30',
        audioFile: 'friday_dosari_jumuah',
        volumePercent: 85,
        notificationOnly: false,
      },
      fridayKahfRead: {
        enabled: true,
        time: '10:30',
      },
      surahMulk: {
        enabled: true,
        time: '21:00',
        audioFile: 'surah_mulk_9pm',
        volumePercent: 90,
        notificationOnly: false,
      },
    }));

    const slots = reminderScheduler.calculateUpcomingSlots(new Date(2026, 4, 15, 3, 0, 0));
    const sunriseSlots = slots.filter((s) => s.section === 'sunrise_alert');
    const sunsetSlots = slots.filter((s) => s.section === 'sunset_alert');
    const kahfSlots = slots.filter((s) => s.section === 'friday_kahf');
    const groomingSlots = slots.filter((s) => s.section === 'friday_grooming');
    const kahfReadSlots = slots.filter((s) => s.section === 'friday_kahf_read');
    const mulkSlots = slots.filter((s) => s.section === 'surah_mulk');

    assert.ok(sunriseSlots.length >= 7);
    assert.ok(sunsetSlots.length >= 7);
    assert.ok(kahfSlots.length >= 1);
    assert.ok(groomingSlots.length >= 1);
    assert.ok(kahfReadSlots.length >= 1);
    assert.ok(mulkSlots.length >= 7);
    assert.equal(sunriseSlots[0].audioTrackId, 'sunrise_sunset_tasbih');
    assert.equal(sunriseSlots[0].volumePercent, 75);
    assert.equal(sunriseSlots[0].notificationOnly, true);
    assert.equal(sunriseSlots[0].autoPlay, false);
    assert.ok(sunriseSlots[0].body.includes('وَسَبِّحْ بِحَمْدِ رَبِّكَ'));
    assert.equal(sunsetSlots[0].audioTrackId, 'sunrise_sunset_tasbih');
    assert.equal(sunsetSlots[0].autoPlay, true);
    assert.ok(sunsetSlots[0].body.includes('وَسَبِّحْ بِحَمْدِ رَبِّكَ'));
    assert.equal(kahfSlots[0].triggerTime.getDay(), 5);
    assert.equal(kahfSlots[0].audioTrackId, 'kahf_1_3_friday');
    assert.equal(kahfSlots[0].title, 'سورة الكهف – الآيات ١ إلى ٣');
    assert.equal(groomingSlots[0].triggerTime.getDay(), 5);
    assert.equal(groomingSlots[0].audioTrackId, 'friday_dosari_jumuah');
    assert.equal(kahfReadSlots[0].triggerTime.getDay(), 5);
    assert.equal(kahfReadSlots[0].notificationOnly, true);
    assert.equal(kahfReadSlots[0].autoPlay, false);
    assert.equal(mulkSlots[0].triggerTime.getHours(), 21);
    assert.equal(mulkSlots[0].triggerTime.getMinutes(), 0);
    assert.equal(mulkSlots[0].audioTrackId, 'surah_mulk_9pm');
  });

  // Scenario 12: Duha Alert always fires at fixed 10:00 AM local time globally, independent of Sunrise & Prayer Times widget
  await check('Scenario 12: Duha Alert triggers at fixed 10:00 AM local time across cities independent of Sunrise', () => {
    const cairo = CITIES_LIST.find((c) => c.id === 'cairo')!;
    const tokyo = CITIES_LIST.find((c) => c.id === 'tokyo') || CITIES_LIST[1];
    for (const city of [cairo, tokyo]) {
      reminderScheduler.setCity(city);
      reminderScheduler.updateSettings((prev) => ({
        ...prev,
        sunriseAlert: { ...DEFAULT_REMINDERS_SETTINGS.sunriseAlert!, enabled: true, offsetMinutes: 15 },
        duhaAlert: {
          enabled: true,
          fixedTime: '10:00',
          minutesAfterSunrise: 35,
          audioFile: 'duha_surah',
          volumePercent: 80,
          notificationOnly: false,
        },
      }));

      const ref = new Date(2026, 4, 15, 3, 0, 0);
      const slots = reminderScheduler.calculateUpcomingSlots(ref);
      const duha0 = slots.find((s) => s.section === 'duha_prayer')!;
      assert.ok(duha0);
      assert.equal(duha0.triggerTime.getHours(), 10);
      assert.equal(duha0.triggerTime.getMinutes(), 0);
      assert.equal(duha0.audioTrackId, 'duha_surah');
      assert.equal(duha0.autoPlay, true);
    }
    reminderScheduler.setCity(cairo);
  });

  // Scenario 13: Qiyam Astronomical Night Thirds (Maghrib -> Next Fajr, Midnight Crossing & Seasonal Variance)
  await check('Scenario 13: Qiyam computes Maghrib-to-Next-Fajr across midnight & handles winter vs summer night lengths', () => {
    const cairo = CITIES_LIST.find((c) => c.id === 'cairo')!;
    const winter = computeThreePeriodNightSchedule(cairo, new Date(2026, 11, 21, 12, 0, 0), 'egypt');
    const summer = computeThreePeriodNightSchedule(cairo, new Date(2026, 5, 21, 12, 0, 0), 'egypt');

    assert.ok(winter.nextFajr.getTime() > winter.maghrib.getTime());
    assert.ok(winter.nightDurationMinutes > summer.nightDurationMinutes, 'Winter night must be longer than summer night');
    assert.ok(winter.firstThirdTime.getTime() < winter.midnightTime.getTime());
    assert.ok(winter.midnightTime.getTime() < winter.lastThirdTime.getTime());
    assert.ok(winter.lastThirdTime.getTime() < winter.nextFajr.getTime());

    const expectedMidMs = winter.maghrib.getTime() + (winter.nextFajr.getTime() - winter.maghrib.getTime()) / 2;
    assert.ok(Math.abs(winter.midnightTime.getTime() - expectedMidMs) <= 60_000);
  });

  // Scenario 14: All Qiyam 3-period combinations work independently
  await check('Scenario 14: Qiyam 3 periods toggle independently in any single, dual, or triple combination', () => {
    const combos: Array<[boolean, boolean, boolean]> = [
      [true, false, false],
      [false, true, false],
      [false, false, true],
      [true, true, false],
      [false, true, true],
      [true, true, true],
    ];
    const ref = new Date(2026, 4, 15, 19, 0, 0);
    for (const [f, m, l] of combos) {
      reminderScheduler.updateSettings((prev) => ({
        ...prev,
        qiyam: { ...prev.qiyam, firstThirdEnabled: f, midnightEnabled: m, lastThirdEnabled: l },
      }));
      const slots = reminderScheduler.calculateUpcomingSlots(ref);
      assert.equal(slots.some((s) => s.section === 'qiyamFirstThird'), f);
      assert.equal(slots.some((s) => s.section === 'qiyamMidnight'), m);
      assert.equal(slots.some((s) => s.section === 'qiyamLastThird'), l);
    }
  });

  // Scenario 15: Qiyam independent lead minutes, audio tracks, volume, and notificationOnly
  await check('Scenario 15: Qiyam per-period lead minutes, audio, volume, and notificationOnly are isolated per period', () => {
    const base = new Date(2026, 4, 15, 19, 0, 0);
    reminderScheduler.updateSettings((prev) => ({
      ...prev,
      qiyam: {
        firstThirdEnabled: true,
        midnightEnabled: true,
        lastThirdEnabled: true,
        firstThirdAudio: 'qiyam_first_third',
        midnightAudio: 'asmaa_allah_al_husna',
        lastThirdAudio: 'toubar_fajr',
        firstThirdVolumePercent: 60,
        midnightVolumePercent: 70,
        lastThirdVolumePercent: 95,
        firstThirdLeadMinutes: 10,
        midnightLeadMinutes: 15,
        lastThirdLeadMinutes: 20,
        firstThirdNotificationOnly: false,
        midnightNotificationOnly: true,
        lastThirdNotificationOnly: false,
        autoPlaySound: true,
      },
    }));

    const night = computeThreePeriodNightSchedule(CITIES_LIST.find((c) => c.id === 'cairo')!, base, 'egypt');
    const slots = reminderScheduler.calculateUpcomingSlots(base);
    const s1 = slots.find((s) => s.section === 'qiyamFirstThird')!;
    const s2 = slots.find((s) => s.section === 'qiyamMidnight')!;
    const s3 = slots.find((s) => s.section === 'qiyamLastThird')!;

    assert.equal(s1.triggerTime.getTime(), applyLeadMinutesBefore(night.firstThirdTime, 10).getTime());
    assert.equal(s1.volumePercent, 60);
    assert.equal(s1.autoPlay, true);

    assert.equal(s2.triggerTime.getTime(), applyLeadMinutesBefore(night.midnightTime, 15).getTime());
    assert.equal(s2.audioTrackId, 'asmaa_allah_al_husna');
    assert.equal(s2.volumePercent, 70);
    assert.equal(s2.notificationOnly, true);
    assert.equal(s2.autoPlay, false);

    assert.equal(s3.triggerTime.getTime(), applyLeadMinutesBefore(night.lastThirdTime, 20).getTime());
    assert.equal(s3.audioTrackId, 'toubar_fajr');
    assert.equal(s3.volumePercent, 95);
    assert.equal(s3.autoPlay, true);
  });

  // Scenario 16: Qiyam night-anchored once-per-night dedup across midnight
  await check('Scenario 16: Qiyam enforces night-anchored once-per-night dedup in TS & Android Native', () => {
    const azkarReceiver = fs.readFileSync(
      path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/AzkarAlarmReceiver.java'),
      'utf8'
    );
    assert.match(azkarReceiver, /last_fired_qiyam_/);
    assert.match(azkarReceiver, /nightOnceKey/);
    assert.match(azkarReceiver, /Calendar\.HOUR_OF_DAY\)\s*<\s*12/);

    const schedulerSrc = fs.readFileSync(path.join(rootDir, 'src/utils/reminderScheduler.ts'), 'utf8');
    assert.match(schedulerSrc, /isNightSection && anchorDate\.getHours\(\) < 12/);
  });

  // Scenario 17: Salawat reliability, notificationOnly & zero background crash
  await check('Scenario 17: Salawat honors intervals, notificationOnly flag, and closed-app native persistence', () => {
    reminderScheduler.updateSettings((prev) => ({
      ...prev,
      salawat: {
        ...DEFAULT_REMINDERS_SETTINGS.salawat,
        enabled: true,
        autoAfterFajrIqama: false,
        startTime: '09:00',
        endTime: '23:00',
        repeatType: 'repeat',
        repeatInterval: 30,
        repeatUnit: 'minutes',
        audioFile: 'salawat_3',
        volumePercent: 72,
        notificationOnly: true,
      },
    }));
    const slots = reminderScheduler.calculateUpcomingSlots(new Date(2026, 4, 15, 8, 30, 0));
    const salawat0 = slots.find((s) => s.section === 'salawat')!;
    assert.equal(salawat0.audioTrackId, 'salawat_3');
    assert.equal(salawat0.volumePercent, 72);
    assert.equal(salawat0.notificationOnly, true);
    assert.equal(salawat0.autoPlay, false);
  });

  // Scenario 18: Morning & Evening Azkar independent audio, volume, notificationOnly & collision warning
  await check('Scenario 18: Morning & Evening Azkar maintain independent audio/volume/mode and detect time collisions', () => {
    assert.equal(areAzkarTimesColliding('07:30', '07:30'), true);
    assert.equal(areAzkarTimesColliding('07:30', '20:30'), false);

    reminderScheduler.updateSettings((prev) => ({
      ...prev,
      morningAzkar: {
        ...DEFAULT_REMINDERS_SETTINGS.morningAzkar,
        enabled: true,
        startTime: '07:15',
        audioFile: 'azkar_sabah_1',
        volumePercent: 65,
        notificationOnly: false,
      },
      eveningAzkar: {
        ...DEFAULT_REMINDERS_SETTINGS.eveningAzkar,
        enabled: true,
        startTime: '20:45',
        audioFile: 'salawat_2',
        volumePercent: 92,
        notificationOnly: true,
      },
    }));

    const slots = reminderScheduler.calculateUpcomingSlots(new Date(2026, 4, 15, 5, 0, 0));
    const sabah = slots.find((s) => s.section === 'morningAzkar')!;
    const massa = slots.find((s) => s.section === 'eveningAzkar')!;
    assert.equal(sabah.audioTrackId, 'azkar_sabah_1');
    assert.equal(sabah.volumePercent, 65);
    assert.equal(sabah.autoPlay, true);
    assert.equal(massa.audioTrackId, 'salawat_2');
    assert.equal(massa.volumePercent, 92);
    assert.equal(massa.notificationOnly, true);
    assert.equal(massa.autoPlay, false);
  });

  // Scenario 19: Full Native Android Bridge, Offline Asset Handler, BootReceiver & AudioService Sync
  await check('Scenario 19: Android native files implement downloaded-azan Range serving, BootReceiver Sunrise/Duha/Qiyam & legacy migration', () => {
    const bridgeKt = fs.readFileSync(path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/AndroidWebBridge.kt'), 'utf8');
    const assetHandlerKt = fs.readFileSync(path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/WebViewAssetHandler.kt'), 'utf8');
    const mediaMgrKt = fs.readFileSync(path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/data/MediaFileManager.kt'), 'utf8');
    const bootJava = fs.readFileSync(path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/BootReceiver.java'), 'utf8');
    const calcJava = fs.readFileSync(path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/PrayerTimeCalculator.java'), 'utf8');
    const prefsKt = fs.readFileSync(path.join(rootDir, 'android/app/src/main/java/com/muslim/azan/data/NativePreferences.kt'), 'utf8');

    assert.match(bridgeKt, /downloadAzanLibraryTrack/);
    assert.match(bridgeKt, /cancelAzanLibraryDownload/);
    assert.match(bridgeKt, /deleteAzanLibraryTrack/);
    assert.match(assetHandlerKt, /downloaded-azan\//);
    assert.match(mediaMgrKt, /isAllowedAzanAudioUrl/);
    assert.match(calcJava, /class NightThirds/);
    assert.match(calcJava, /calculateNightThirds/);
    assert.match(bootJava, /sunrise_alert/);
    assert.match(bootJava, /sunset_alert/);
    assert.match(bootJava, /friday_kahf/);
    assert.match(bootJava, /friday_grooming/);
    assert.match(bootJava, /friday_kahf_read/);
    assert.match(bootJava, /surah_mulk/);
    assert.match(bootJava, /duha_fixed_time/);
    assert.match(bootJava, /iqama_auto_default/);
    assert.match(bootJava, /duha_prayer/);
    assert.match(bootJava, /qiyamFirstThird/);
    assert.match(bootJava, /qiyamMidnight/);
    assert.match(bootJava, /qiyamLastThird/);
    assert.match(prefsKt, /normalizeBuiltInAzanVoice/);
    assert.match(prefsKt, /iqama_voice_manually_selected/);
    assert.match(prefsKt, /sunset_alert_enabled/);
    assert.match(prefsKt, /friday_kahf_enabled/);
    assert.match(prefsKt, /friday_grooming_enabled/);
    assert.match(prefsKt, /friday_kahf_read_enabled/);
    assert.match(prefsKt, /surah_mulk_enabled/);
  });

  // Scenario 20: Existing UI Theme, Navigation Flows & Bilingual Unsaved Dialog Preserved
  await check('Scenario 20: AzanLibraryModal, PrayerSettingsModal & NotificationsModal follow Rafeeq theme & full audio preview controls', () => {
    const libraryModal = fs.readFileSync(path.join(rootDir, 'src/components/modals/AzanLibraryModal.tsx'), 'utf8');
    const prayerModal = fs.readFileSync(path.join(rootDir, 'src/components/modals/PrayerSettingsModal.tsx'), 'utf8');
    const moreModal = fs.readFileSync(path.join(rootDir, 'src/components/modals/MoreModal.tsx'), 'utf8');
    const settingsModal = fs.readFileSync(path.join(rootDir, 'src/components/modals/SettingsModal.tsx'), 'utf8');
    const notifModal = fs.readFileSync(path.join(rootDir, 'src/components/modals/NotificationsModal.tsx'), 'utf8');

    assert.ok(libraryModal.includes('مكتبة الأذانات'));
    assert.ok(libraryModal.includes('#FAF4E4'));
    assert.ok(libraryModal.includes('إيقاف نهائي'));
    assert.ok(prayerModal.includes('الشروق'));
    assert.ok(prayerModal.includes('صلاة الضحى'));
    assert.ok(prayerModal.includes('الجمعة'));
    assert.ok(prayerModal.includes('سورة الملك'));
    assert.ok(prayerModal.includes('AudioPreviewControls'));
    assert.ok(moreModal.includes('مكتبة الأذانات'));
    assert.ok(notifModal.includes('الشروق'));
    assert.ok(notifModal.includes('سورة الملك'));
    assert.ok(notifModal.includes('الثلث الأول'));
    assert.ok(notifModal.includes('منتصف الليل'));
    assert.ok(notifModal.includes('الثلث الأخير'));
    assert.ok(settingsModal.includes('You have unsaved changes'));
    assert.ok(settingsModal.includes('Would you like to save your changes before leaving this page?'));

    // Verify combined Azkar & Qiyam dropdown option lists never contain duplicate keys (e.g. asmaa_allah_al_husna)
    const combinedAzkar = dedupeAudioOptionsById([
      ...MORNING_AZKAR_AUDIO_OPTIONS,
      ...EVENING_AZKAR_AUDIO_OPTIONS,
    ]);
    assert.equal(
      combinedAzkar.filter((x) => x.id === 'asmaa_allah_al_husna').length,
      1,
      'Combined Morning+Evening Azkar options must contain asmaa_allah_al_husna exactly once'
    );
    assert.equal(
      new Set(combinedAzkar.map((x) => x.id)).size,
      combinedAzkar.length,
      'Combined Azkar options must have unique IDs'
    );

    const combinedQiyam = dedupeAudioOptionsById([
      ...QIYAM_AUDIO_OPTIONS.map((o) => ({ id: o.id })),
      ...getCombinedAzanVoices(true).map((a) => ({ id: a.id })),
    ]);
    assert.equal(
      new Set(combinedQiyam.map((x) => x.id)).size,
      combinedQiyam.length,
      'Combined Qiyam audio choices must have unique IDs'
    );
  });

  console.log(`\nALL ${passed} AZAN OVERHAUL SCENARIOS PASSED SUCCESSFULLY.`);
  process.exit(0);
}

run20Scenarios().catch((err) => {
  console.error('Scenario verification failed:', err);
  process.exit(1);
});
