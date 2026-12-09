import { audioPriorityCoordinator, getCategoryPriority } from './audioPriorityCoordinator';
import {
  CORE_AZAN_VOICES,
  DEFAULT_FAJR_AZAN_ID,
  DEFAULT_IQAMA_VOICE_ID,
  DEFAULT_REGULAR_AZAN_ID,
  DUA_AFTER_AZAN_AUDIO_PATH,
  DUHA_SURAH_AUDIO_PATH,
  DUHA_TRACKS,
  EVENING_AZKAR_TRACKS,
  FAJR_CORE_AZAN_VOICES,
  FRIDAY_DOSARI_AUDIO_PATH,
  FRIDAY_GROOMING_TRACKS,
  FRIDAY_KAHF_TRACKS,
  KAHF_FRIDAY_AUDIO_PATH,
  MORNING_AZKAR_TRACKS,
  NON_AZAN_LOCAL_TRACKS,
  QIYAM_TRACKS,
  SALAWAT_TRACKS,
  SUNRISE_SUNSET_AUDIO_PATH,
  SUNRISE_TRACKS,
  SUNSET_TRACKS,
  SURAH_MULK_AUDIO_PATH,
  SURAH_MULK_TRACKS,
  getDownloadedAzanRegistryEntries,
  getSelectableAzanVoices,
  normalizeAzanVoiceId,
} from './audioRegistry';

export {
  DEFAULT_IQAMA_VOICE_ID,
  FRIDAY_DOSARI_AUDIO_PATH,
  KAHF_FRIDAY_AUDIO_PATH,
  SUNRISE_SUNSET_AUDIO_PATH,
  SURAH_MULK_AUDIO_PATH,
};

export type AudioLogEventType =
  | 'AUDIO_LOAD_REQUESTED'
  | 'AUDIO_LOAD_SUCCESS'
  | 'AUDIO_LOAD_FAILED'
  | 'AUDIO_PLAY'
  | 'AUDIO_STOP'
  | 'AUDIO_SWITCH'
  | 'AUDIO_OVERLAP_DETECTED'
  | 'AUDIO_PRIORITY_GRANTED'
  | 'AUDIO_PRIORITY_DENIED'
  | 'AUDIO_INTERRUPTED'
  | 'AUDIO_RESUMED'
  | 'AUDIO_RESCHEDULED'
  | 'AUDIO_RESOURCE_RELEASED';

export type AudioPlaybackState =
  | 'idle'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'stopped'
  | 'interrupted'
  | 'queued'
  | 'error'
  | 'released';

export interface AudioLogEntry {
  id: string;
  event: AudioLogEventType;
  timestamp: number;
  isoTimestamp: string;
  audioId: string;
  category: string;
  priorityLevel: number;
  playbackState: AudioPlaybackState;
  operationId: string;
  errorDetails: string | null;
  detail?: string;
}

const AUDIO_LOG_STORAGE_KEY = 'moazen_audio_log_tracer_v1';
const MAX_AUDIO_LOG_ENTRIES = 250;
let audioOperationSeq = 0;
let inMemoryAudioLogs: AudioLogEntry[] = [];
const audioLogSubscribers = new Set<(logs: AudioLogEntry[]) => void>();
let logsHydrated = false;

function hydrateAudioLogs(): void {
  if (logsHydrated) return;
  logsHydrated = true;
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(AUDIO_LOG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          inMemoryAudioLogs = parsed.slice(-MAX_AUDIO_LOG_ENTRIES);
        }
      }
    }
  } catch {
    inMemoryAudioLogs = [];
  }
}

function persistAudioLogs(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(
        AUDIO_LOG_STORAGE_KEY,
        JSON.stringify(inMemoryAudioLogs.slice(-MAX_AUDIO_LOG_ENTRIES))
      );
    }
  } catch {
    // ignore storage quota errors
  }
}

export function nextAudioOperationId(prefix: string = 'op'): string {
  audioOperationSeq += 1;
  return `${prefix}_${Date.now()}_${audioOperationSeq}`;
}

export function logAudioEvent(params: {
  event: AudioLogEventType;
  audioId: string;
  category: string;
  priorityLevel?: number;
  playbackState: AudioPlaybackState;
  operationId: string;
  errorDetails?: string | null;
  detail?: string;
}): AudioLogEntry {
  hydrateAudioLogs();
  const ts = Date.now();
  const entry: AudioLogEntry = {
    id: `log_${ts}_${Math.random().toString(36).slice(2, 8)}`,
    event: params.event,
    timestamp: ts,
    isoTimestamp: new Date(ts).toISOString(),
    audioId: params.audioId || 'unknown',
    category: params.category || 'general',
    priorityLevel:
      typeof params.priorityLevel === 'number'
        ? params.priorityLevel
        : getCategoryPriority(params.category || ''),
    playbackState: params.playbackState,
    operationId: params.operationId || nextAudioOperationId(),
    errorDetails: params.errorDetails ?? null,
    detail: params.detail,
  };
  inMemoryAudioLogs = [...inMemoryAudioLogs, entry].slice(-MAX_AUDIO_LOG_ENTRIES);
  persistAudioLogs();
  const snapshot = [...inMemoryAudioLogs];
  audioLogSubscribers.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // ignore subscriber failure
    }
  });
  return entry;
}

export function getAudioLogs(): AudioLogEntry[] {
  hydrateAudioLogs();
  return [...inMemoryAudioLogs];
}

export function clearAudioLogs(): void {
  logsHydrated = true;
  inMemoryAudioLogs = [];
  persistAudioLogs();
  audioLogSubscribers.forEach((cb) => {
    try {
      cb([]);
    } catch {
      // ignore
    }
  });
}

export function subscribeAudioLogs(cb: (logs: AudioLogEntry[]) => void): () => void {
  audioLogSubscribers.add(cb);
  return () => {
    audioLogSubscribers.delete(cb);
  };
}

export function formatAudioLogsReport(logs: AudioLogEntry[] = getAudioLogs()): string {
  return JSON.stringify(logs, null, 2);
}

export interface AzanVoice {
  id: string;
  name: string;
  muezzin: string;
  location: string;
  filePath: string;
  isFajrOnly?: boolean;
}

export interface QuranReciterOption {
  id: string;
  name: string;
  serverKey: string;
}

export interface AudioTrackOption {
  id: string;
  title: string;
  description: string;
  filePath: string;
  category: string;
}

export interface IqamaVoiceOption {
  id: string;
  name: string;
  muezzin: string;
  filePath: string;
}

export enum AudioFocusChange {
  AUDIOFOCUS_GAIN = 1,
  AUDIOFOCUS_LOSS = -1,
  AUDIOFOCUS_LOSS_TRANSIENT = -2,
  AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK = -3,
}

export interface AudioFocusListener {
  onAudioFocusChange: (focusChange: AudioFocusChange) => void;
}

export const AZAN_VOICES: AzanVoice[] = CORE_AZAN_VOICES.map((v) => ({
  id: v.id,
  name: v.name,
  muezzin: v.muezzin,
  location: v.location,
  filePath: v.filePath,
  isFajrOnly: v.isFajrOnly,
}));

export const DUHA_AUDIO_FILE = DUHA_SURAH_AUDIO_PATH;
export const DUA_AFTER_AZAN_AUDIO_FILE = DUA_AFTER_AZAN_AUDIO_PATH;

export const FAJR_AZAN_VOICES: AzanVoice[] = FAJR_CORE_AZAN_VOICES.map((v) => ({
  id: v.id,
  name: v.name,
  muezzin: v.muezzin,
  location: v.location,
  filePath: v.filePath,
  isFajrOnly: v.isFajrOnly,
}));

export function getCombinedAzanVoices(isFajr: boolean = false): AzanVoice[] {
  return getSelectableAzanVoices(isFajr).map((v) => ({
    id: v.id,
    name: v.name,
    muezzin: v.muezzin,
    location: v.location,
    filePath: v.filePath,
    isFajrOnly: v.isFajrOnly,
  }));
}

export const DUHA_AUDIO_OPTIONS: AudioTrackOption[] = DUHA_TRACKS.map((t) => ({ ...t }));
export const SUNRISE_AUDIO_OPTIONS: AudioTrackOption[] = SUNRISE_TRACKS.map((t) => ({ ...t }));
export const SUNSET_AUDIO_OPTIONS: AudioTrackOption[] = SUNSET_TRACKS.map((t) => ({ ...t }));
export const FRIDAY_KAHF_AUDIO_OPTIONS: AudioTrackOption[] = FRIDAY_KAHF_TRACKS.map((t) => ({ ...t }));
export const FRIDAY_GROOMING_AUDIO_OPTIONS: AudioTrackOption[] = FRIDAY_GROOMING_TRACKS.map((t) => ({ ...t }));
export const SURAH_MULK_AUDIO_OPTIONS: AudioTrackOption[] = SURAH_MULK_TRACKS.map((t) => ({ ...t }));
export const QIYAM_AUDIO_OPTIONS: AudioTrackOption[] = QIYAM_TRACKS.map((t) => ({ ...t }));

export const QURAN_RECITERS: QuranReciterOption[] = [
  { id: 'alafasy', name: 'مشاري راشد العفاسي', serverKey: 'ar.alafasy' },
  { id: 'abdulbasit', name: 'عبد الباسط عبد الصمد (مرتل)', serverKey: 'ar.abdulbasitmurattal' },
  { id: 'hussary', name: 'محمود خليل الحصري', serverKey: 'ar.husary' },
  { id: 'shuraym', name: 'سعود الشريم', serverKey: 'ar.saoodshuraym' },
  { id: 'minshawi', name: 'محمد صديق المنشاوي', serverKey: 'ar.minshawi' },
];

export const SALAWAT_AUDIO_OPTIONS: AudioTrackOption[] = SALAWAT_TRACKS.map((t) => ({ ...t }));

export const MORNING_AZKAR_AUDIO_OPTIONS: AudioTrackOption[] = MORNING_AZKAR_TRACKS.map((t) => ({
  ...t,
}));

export const EVENING_AZKAR_AUDIO_OPTIONS: AudioTrackOption[] = EVENING_AZKAR_TRACKS.map((t) => ({
  ...t,
}));

export const MUSAHARATI_AUDIO_OPTIONS: AudioTrackOption[] = [
  {
    id: 'musaharati_1',
    title: 'أغنية المسحراتي الرمضانية للأطفال',
    description: '«اصحى يا نايم وصحي النوم ده احنا بقينا في شهر الصوم..»',
    filePath: '/audio/musaharati_1.mp3',
    category: 'musaharati',
  },
  {
    id: 'musaharati_2',
    title: 'مسحراتي التراث - الشيخ سيد مكاوي',
    description: '«اصحى يا نايم وحد الدايم.. مسحراتي أنادي أهل الزمن من حارتي»',
    filePath: '/audio/musaharati_2.mp3',
    category: 'musaharati',
  },
];

export const IFTAR_CANNON_AUDIO_OPTIONS: AudioTrackOption[] = [
  {
    id: 'iftar_cannon_1',
    title: 'مدفع الإفطار الأصلي مع التهنئة والدعاء',
    description: '«مدفع الإفطار .. اضرب! - نتمنى لكم صوماً مقبولاً وإفطاراً شهياً»',
    filePath: '/audio/iftar_cannon.mp3',
    category: 'cannon',
  },
];

export const PRE_PRAYER_AUDIO_OPTIONS: AudioTrackOption[] = [
  {
    id: 'pre_prayer_15m',
    title: 'تنبيه قبل الصلاة بـ 15 دقيقة',
    description: '«إِنَّ الصَّلَاةَ كَانَتْ عَلَى الْمُؤْمِنِينَ كِتَابًا مَوْقُوتًا»',
    filePath: '/audio/pre_prayer_15m.mp3',
    category: 'pre_prayer',
  },
];

export const DUA_AFTER_AZAN_OPTIONS: AudioTrackOption[] = [
  {
    id: 'dua_after_azan',
    title: 'دعاء جميل (اللهم رب هذه الدعوة التامة)',
    description: 'الدعاء المأثور بعد الأذان بصوت خاشع',
    filePath: DUA_AFTER_AZAN_AUDIO_FILE,
    category: 'dua_after',
  },
  {
    id: 'salawat_1',
    title: 'الصلاة على النبي ﷺ (١)',
    description: '«اللهم صل وسلم على نبينا محمد»',
    filePath: '/audio/salawat_1.mp3',
    category: 'dua_after',
  },
  {
    id: 'salawat_2',
    title: 'الصلاة على النبي ﷺ (٢)',
    description: '«اللهم صل على محمد وعلى آل محمد»',
    filePath: '/audio/salawat_2.mp3',
    category: 'dua_after',
  },
  {
    id: 'salawat_3',
    title: 'الصلاة على النبي ﷺ (٣)',
    description: '«اللهم صل وسلم على سيدنا وحبيبنا محمد»',
    filePath: '/audio/salawat_3.mp3',
    category: 'dua_after',
  },
  {
    id: 'asmaa_allah_al_husna',
    title: 'أسماء الله الحسنى',
    description: 'تذكير روحاني لطيف بأسماء الله الحسنى',
    filePath: '/audio/asmaa_allah_al_husna.mp3',
    category: 'dua_after',
  },
];

export const IQAMA_VOICES: IqamaVoiceOption[] = [
  {
    id: DEFAULT_IQAMA_VOICE_ID,
    name: 'الإقامة التلقائية المعتمدة (قد قامت الصلاة)',
    muezzin: 'صوت الإقامة التلقائية الرئيسي',
    filePath: '/audio/iqama_auto_default.mp3',
  },
  {
    id: 'iqama_1',
    name: 'إقامة الصلاة - الشيخ مشاري راشد العفاسي',
    muezzin: 'مشاري راشد العفاسي (الإصدار الجديد الكامل)',
    filePath: '/audio/iqama_1.mp3',
  },
  {
    id: 'iqama_2',
    name: 'إقامة الصلاة - الشيخ محمود خليل الحصري',
    muezzin: 'الشيخ محمود خليل الحصري (تسجيل نادر وخاشع)',
    filePath: '/audio/iqama_2.mp3',
  },
  {
    id: 'iqama_3',
    name: 'إقامة الصلاة - الشيخ ياسر الدوسري',
    muezzin: 'الشيخ ياسر الدوسري (إقامة خاشعة)',
    filePath: '/audio/iqama_3.mp3',
  },
  {
    id: 'default_iqama',
    name: 'الإقامة القصيرة المعتمدة',
    muezzin: 'إقامة الصلاة المختصرة الواضحة',
    filePath: '/audio/iqama.mp3',
  },
];

type FocusRequestHandler = (ownerId: string, category: string) => boolean;

class SoundService {
  private currentAudio: HTMLAudioElement | null = null;
  private currentVoiceId: string | null = null;
  private currentCategory: string | null = null;
  private activeTokenId: string | null = null;
  private audioContext: AudioContext | null = null;
  private isSynthesizing = false;
  private stopTimer: ReturnType<typeof setTimeout> | null = null;
  private hasAudioFocus = false;
  private activeFocusOwnerId: string | null = null;
  private pausedByTransientFocus = false;
  private nominalVolume = 1;
  private audioFocusRequester: FocusRequestHandler | null = null;
  private externalFocusListener: AudioFocusListener | null = null;
  private customIqamaUrl: string | null = null;
  private activeOperationId: string | null = null;
  private stateListeners = new Set<() => void>();

  public subscribeState(listener: () => void): () => void {
    this.stateListeners.add(listener);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  private emitStateChange(): void {
    this.stateListeners.forEach((cb) => {
      try {
        cb();
      } catch {
        // ignore listener failure
      }
    });
  }

  private audioFocusChangeListener: AudioFocusListener = {
    onAudioFocusChange: (focusChange: AudioFocusChange) => {
      try {
        this.externalFocusListener?.onAudioFocusChange(focusChange);
      } catch {
        // ignore listener failure
      }
      switch (focusChange) {
        case AudioFocusChange.AUDIOFOCUS_LOSS:
          this.hasAudioFocus = false;
          this.activeFocusOwnerId = null;
          this.pausedByTransientFocus = false;
          this.stopAudio(true);
          break;
        case AudioFocusChange.AUDIOFOCUS_LOSS_TRANSIENT:
          if (this.currentAudio && !this.currentAudio.paused && !this.currentAudio.ended) {
            this.pausedByTransientFocus = this.pauseAudio();
          }
          break;
        case AudioFocusChange.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK:
          if (this.currentAudio) {
            try {
              this.currentAudio.volume = Math.min(0.25, this.nominalVolume);
            } catch {
              // ignore
            }
          }
          break;
        case AudioFocusChange.AUDIOFOCUS_GAIN:
          this.hasAudioFocus = true;
          if (this.currentAudio) {
            try {
              this.currentAudio.volume = this.nominalVolume;
            } catch {
              // ignore
            }
          }
          if (this.pausedByTransientFocus) {
            this.pausedByTransientFocus = false;
            this.resumeAudio();
          }
          break;
      }
    },
  };

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('AUDIO_PLAYBACK_START', (e: Event) => {
        const detail = (e as CustomEvent<{ source?: string }>).detail;
        if (
          (detail?.source === 'disk' || detail?.source === 'recitation') &&
          getCategoryPriority(this.currentCategory || '') < 5
        ) {
          this.dispatchAudioFocusChange(AudioFocusChange.AUDIOFOCUS_LOSS);
        }
      });
    }

    audioPriorityCoordinator.onArbitrationTrace((trace) => {
      const eventMap: Record<typeof trace.type, AudioLogEventType> = {
        PRIORITY_GRANTED: 'AUDIO_PRIORITY_GRANTED',
        PRIORITY_DENIED: 'AUDIO_PRIORITY_DENIED',
        OVERLAP_DETECTED: 'AUDIO_OVERLAP_DETECTED',
        INTERRUPTED: 'AUDIO_INTERRUPTED',
        RESUMED: 'AUDIO_RESUMED',
        RESCHEDULED: 'AUDIO_RESCHEDULED',
      };
      const stateMap: Record<typeof trace.type, AudioPlaybackState> = {
        PRIORITY_GRANTED: 'playing',
        PRIORITY_DENIED: 'queued',
        OVERLAP_DETECTED: 'playing',
        INTERRUPTED: 'interrupted',
        RESUMED: 'playing',
        RESCHEDULED: 'queued',
      };
      logAudioEvent({
        event: eventMap[trace.type],
        audioId: trace.audioId,
        category: trace.category,
        priorityLevel: trace.priorityLevel,
        playbackState: stateMap[trace.type],
        operationId: this.activeOperationId || nextAudioOperationId(trace.category),
        errorDetails: null,
        detail: trace.detail,
      });
    });

    audioPriorityCoordinator.onPreempt((incomingPriority, incomingSource) => {
      if (
        incomingSource !== 'soundService' &&
        this.currentAudio &&
        getCategoryPriority(this.currentCategory || '') < incomingPriority
      ) {
        this.dispatchAudioFocusChange(AudioFocusChange.AUDIOFOCUS_LOSS);
      }
    });
  }

  public setAudioFocusRequestHandler(handler: FocusRequestHandler | null): void {
    this.audioFocusRequester = handler;
  }

  public requestAudioFocus(
    ownerId: string,
    category: string,
    listener?: AudioFocusListener
  ): boolean {
    let granted = true;
    if (this.audioFocusRequester) {
      granted = Boolean(this.audioFocusRequester(ownerId, category));
    } else if (typeof window !== 'undefined') {
      const bridge = (
        window as unknown as {
          AndroidBridge?: { requestAudioFocus?: (cat: string) => boolean };
        }
      ).AndroidBridge;
      if (bridge && typeof bridge.requestAudioFocus === 'function') {
        try {
          granted = Boolean(bridge.requestAudioFocus(category));
        } catch {
          granted = false;
        }
      }
    }

    if (granted) {
      if (this.activeFocusOwnerId && this.activeFocusOwnerId !== ownerId && this.currentAudio) {
        this.stopAudio(false, true);
      }
      this.hasAudioFocus = true;
      this.activeFocusOwnerId = ownerId;
      this.pausedByTransientFocus = false;
      if (listener) {
        this.externalFocusListener = listener;
      }
      return true;
    }

    this.hasAudioFocus = false;
    this.activeFocusOwnerId = null;
    return false;
  }

  public abandonAudioFocus(ownerId?: string): void {
    if (ownerId && this.activeFocusOwnerId && this.activeFocusOwnerId !== ownerId) {
      return;
    }
    this.hasAudioFocus = false;
    this.activeFocusOwnerId = null;
    this.pausedByTransientFocus = false;
    if (typeof window !== 'undefined') {
      const bridge = (
        window as unknown as {
          AndroidBridge?: { abandonAudioFocus?: () => void };
        }
      ).AndroidBridge;
      if (bridge && typeof bridge.abandonAudioFocus === 'function') {
        try {
          bridge.abandonAudioFocus();
        } catch {
          // ignore
        }
      }
    }
  }

  public dispatchAudioFocusChange(focusChange: AudioFocusChange): void {
    this.audioFocusChangeListener.onAudioFocusChange(focusChange);
  }

  public hasAudioFocusNow(): boolean {
    return this.hasAudioFocus;
  }

  private getAudioContext(): AudioContext | null {
    if (!this.audioContext) {
      try {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.audioContext = new Ctx();
      } catch {
        return null;
      }
    }
    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }
    return this.audioContext;
  }

  public unlockAudioContext(): void {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const buffer = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // ignore
    }
  }

  private getSavedSectionSound(
    sectionKey: string
  ): { enabled: boolean; volumePercent: number } | null {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem('azan_user_profile');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed?.soundEnabled === false) {
        return { enabled: false, volumePercent: 0 };
      }
      const section = parsed?.appSounds?.[sectionKey];
      if (!section) return null;
      return {
        enabled: section.enabled !== false,
        volumePercent: Math.max(0, Math.min(100, Number(section.volumePercent ?? 100))),
      };
    } catch {
      return null;
    }
  }

  public playTasbihClick(volumePercent?: number): void {
    try {
      const saved = this.getSavedSectionSound('tasbihDua');
      if (volumePercent === undefined && saved && !saved.enabled) return;
      const gain =
        typeof volumePercent === 'number'
          ? Math.max(0, Math.min(1, volumePercent / 100))
          : saved
          ? Math.max(0, Math.min(1, saved.volumePercent / 100))
          : 1;
      if (gain <= 0) return;

      const ctx = this.getAudioContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.05);
      gainNode.gain.setValueAtTime(0.2 * gain, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.05);
      if (navigator.vibrate) navigator.vibrate(20);
    } catch {
      // ignore
    }
  }

  public playSuccessCelebration(volumePercent?: number): void {
    try {
      const saved = this.getSavedSectionSound('tasbihDua');
      if (volumePercent === undefined && saved && !saved.enabled) return;
      const gain =
        typeof volumePercent === 'number'
          ? Math.max(0, Math.min(1, volumePercent / 100))
          : saved
          ? Math.max(0, Math.min(1, saved.volumePercent / 100))
          : 1;
      if (gain <= 0) return;

      const ctx = this.getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gainNode.gain.setValueAtTime(0.25 * gain, now + idx * 0.08);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.3);
        osc.connect(gainNode);
        gainNode.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.3);
      });
      if (navigator.vibrate) navigator.vibrate([40, 60, 40]);
    } catch {
      // ignore
    }
  }

  public playOfflineSynthesizedAdhan(onEnded?: () => void): void {
    this.stopAudio(false);
    if (!this.requestAudioFocus('offline_synthesized_adhan', 'azan')) {
      audioPriorityCoordinator.notifyFinished(this.activeTokenId || undefined);
      if (onEnded) onEnded();
      return;
    }
    const ctx = this.getAudioContext();
    if (!ctx) {
      this.abandonAudioFocus('offline_synthesized_adhan');
      audioPriorityCoordinator.notifyFinished(this.activeTokenId || undefined);
      if (onEnded) onEnded();
      return;
    }

    this.isSynthesizing = true;
    const now = ctx.currentTime;
    const notes = [
      { f: 293.66, d: 0.8 },
      { f: 329.63, d: 0.6 },
      { f: 349.23, d: 1.4 },
      { f: 329.63, d: 0.6 },
      { f: 293.66, d: 1.8 },
      { f: 261.63, d: 1.2 },
      { f: 293.66, d: 2.2 },
    ];
    let offset = 0;
    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.f, now + offset);
      osc.frequency.exponentialRampToValueAtTime(n.f * 1.01, now + offset + n.d);
      gain.gain.setValueAtTime(0, now + offset);
      gain.gain.linearRampToValueAtTime(0.3, now + offset + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + n.d);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + n.d);
      offset += n.d + 0.05;
    });

    setTimeout(() => {
      this.isSynthesizing = false;
      const tok = this.activeTokenId;
      this.activeTokenId = null;
      this.abandonAudioFocus('offline_synthesized_adhan');
      audioPriorityCoordinator.notifyFinished(tok || undefined);
      if (onEnded) onEnded();
    }, offset * 1000);
  }

  public playAzan(
    voiceId: string = DEFAULT_REGULAR_AZAN_ID,
    isFajrOrCallback?: boolean | (() => void),
    onEnded?: () => void,
    onError?: (err: unknown) => void,
    volumePercent: number = 100,
    maxDurationMs?: number
  ): boolean {
    let isFajr = false;
    let endedCb = onEnded;
    if (typeof isFajrOrCallback === 'function') {
      endedCb = isFajrOrCallback;
      isFajr = false;
    } else if (typeof isFajrOrCallback === 'boolean') {
      isFajr = isFajrOrCallback;
    }

    const downloadedEntries = getDownloadedAzanRegistryEntries();
    const isDirectlyMatched =
      AZAN_VOICES.some((v) => v.id === voiceId) ||
      downloadedEntries.some((v) => v.id === voiceId) ||
      NON_AZAN_LOCAL_TRACKS.some((t) => t.id === voiceId);

    let resolvedId = voiceId;
    if (!isDirectlyMatched || voiceId === 'default' || (isFajr && voiceId === 'abdulbasit')) {
      if (isFajr && (!voiceId || voiceId === 'default' || voiceId === 'makkah' || voiceId === 'fajr' || voiceId === 'madinah_fajr')) {
        resolvedId = DEFAULT_FAJR_AZAN_ID;
      } else if (!isDirectlyMatched) {
        resolvedId = normalizeAzanVoiceId(voiceId, isFajr);
      }
    }

    const foundVoice =
      downloadedEntries.find((v) => v.id === resolvedId) ||
      (isFajr ? FAJR_AZAN_VOICES.find((v) => v.id === resolvedId) : null) ||
      AZAN_VOICES.find((v) => v.id === resolvedId) ||
      NON_AZAN_LOCAL_TRACKS.map((s) => ({
        id: s.id,
        name: s.title,
        muezzin: s.description,
        location: 'ملف محلي',
        filePath: s.filePath,
      })).find((v) => v.id === resolvedId) ||
      (isFajr
        ? AZAN_VOICES.find((v) => v.id === DEFAULT_FAJR_AZAN_ID) || FAJR_AZAN_VOICES[0]
        : AZAN_VOICES.find((v) => v.id === DEFAULT_REGULAR_AZAN_ID) || AZAN_VOICES[0]);

    const filePath = foundVoice.filePath;
    const volume = Math.max(0, Math.min(1, volumePercent / 100));

    // Only reuse active playback when the EXACT same voiceId is already playing.
    // Switching to any different voiceId MUST stop the old stream cleanly and load the new track.
    if (
      this.currentAudio &&
      !this.currentAudio.paused &&
      !this.currentAudio.ended &&
      this.currentCategory === 'azan' &&
      this.currentVoiceId === foundVoice.id
    ) {
      this.currentAudio.volume = volume;
      return true;
    }

    const opId = nextAudioOperationId('azan');
    if (this.currentAudio) {
      logAudioEvent({
        event: 'AUDIO_SWITCH',
        audioId: `${this.currentVoiceId || 'prev'}->${foundVoice.id}`,
        category: 'azan',
        priorityLevel: getCategoryPriority('azan'),
        playbackState: 'loading',
        operationId: opId,
        errorDetails: null,
        detail: `Switching from ${this.currentCategory}:${this.currentVoiceId} to azan:${foundVoice.id}`,
      });
    }

    const token = `azan_${foundVoice.id}_${Date.now()}`;
    const coordStatus = audioPriorityCoordinator.requestStart(token, 'azan', 'soundService', {
      forceUserAction: true,
    });
    if (coordStatus !== 'started') {
      return coordStatus === 'queued';
    }

    if (this.currentAudio) {
      this.stopAudio(false, true);
    }

    if (!this.requestAudioFocus(token, 'azan')) {
      audioPriorityCoordinator.notifyFinished(token);
      const err = new Error('Audio focus denied before Azan playback');
      logAudioEvent({
        event: 'AUDIO_LOAD_FAILED',
        audioId: foundVoice.id,
        category: 'azan',
        priorityLevel: getCategoryPriority('azan'),
        playbackState: 'error',
        operationId: opId,
        errorDetails: err.message,
      });
      if (onError) onError(err);
      if (endedCb) endedCb();
      return false;
    }

    this.activeTokenId = token;
    this.activeOperationId = opId;
    this.nominalVolume = volume;

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('AUDIO_PLAYBACK_START', {
          detail: { source: 'soundService', category: 'azan', priority: 5 },
        })
      );
    }

    logAudioEvent({
      event: 'AUDIO_LOAD_REQUESTED',
      audioId: foundVoice.id,
      category: 'azan',
      priorityLevel: getCategoryPriority('azan'),
      playbackState: 'loading',
      operationId: opId,
      errorDetails: null,
      detail: filePath,
    });

    try {
      const audio = new Audio(filePath);
      audio.volume = volume;
      audio.loop = false;
      audio.preload = 'auto';
      this.currentAudio = audio;
      this.currentVoiceId = foundVoice.id;
      this.currentCategory = 'azan';
      this.emitStateChange();

      if (maxDurationMs && maxDurationMs > 0) {
        this.stopTimer = setTimeout(() => {
          this.stopAudio(true);
          if (endedCb) endedCb();
        }, maxDurationMs);
      }

      const cleanup = () => {
        if (this.stopTimer) {
          clearTimeout(this.stopTimer);
          this.stopTimer = null;
        }
        if (this.currentAudio === audio) {
          this.currentAudio = null;
          this.currentVoiceId = null;
          this.currentCategory = null;
          this.activeTokenId = null;
          this.activeOperationId = null;
        }
        this.emitStateChange();
        logAudioEvent({
          event: 'AUDIO_RESOURCE_RELEASED',
          audioId: foundVoice.id,
          category: 'azan',
          priorityLevel: getCategoryPriority('azan'),
          playbackState: 'released',
          operationId: opId,
          errorDetails: null,
        });
        this.abandonAudioFocus(token);
        audioPriorityCoordinator.notifyFinished(token);
      };

      audio.onloadeddata = () => {
        logAudioEvent({
          event: 'AUDIO_LOAD_SUCCESS',
          audioId: foundVoice.id,
          category: 'azan',
          priorityLevel: getCategoryPriority('azan'),
          playbackState: 'playing',
          operationId: opId,
          errorDetails: null,
          detail: filePath,
        });
      };

      audio.onerror = (err) => {
        console.warn('Audio error loading:', filePath, err);
        logAudioEvent({
          event: 'AUDIO_LOAD_FAILED',
          audioId: foundVoice.id,
          category: 'azan',
          priorityLevel: getCategoryPriority('azan'),
          playbackState: 'error',
          operationId: opId,
          errorDetails: err ? String(err) : 'Media element error',
        });
        cleanup();
        if (endedCb) endedCb();
        if (onError) onError(err);
      };
      audio.onended = () => {
        logAudioEvent({
          event: 'AUDIO_STOP',
          audioId: foundVoice.id,
          category: 'azan',
          priorityLevel: getCategoryPriority('azan'),
          playbackState: 'stopped',
          operationId: opId,
          errorDetails: null,
          detail: 'Playback completed cleanly',
        });
        cleanup();
        if (endedCb) endedCb();
      };

      logAudioEvent({
        event: 'AUDIO_PLAY',
        audioId: foundVoice.id,
        category: 'azan',
        priorityLevel: getCategoryPriority('azan'),
        playbackState: 'playing',
        operationId: opId,
        errorDetails: null,
        detail: filePath,
      });

      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          console.warn('Audio play() interrupted or blocked by browser:', err);
          logAudioEvent({
            event: 'AUDIO_LOAD_FAILED',
            audioId: foundVoice.id,
            category: 'azan',
            priorityLevel: getCategoryPriority('azan'),
            playbackState: 'error',
            operationId: opId,
            errorDetails: err instanceof Error ? err.message : String(err),
          });
          cleanup();
          if (endedCb) endedCb();
          if (onError) onError(err);
        });
      }
      return true;
    } catch (err) {
      this.currentAudio = null;
      this.currentVoiceId = null;
      this.currentCategory = null;
      this.activeTokenId = null;
      this.activeOperationId = null;
      logAudioEvent({
        event: 'AUDIO_LOAD_FAILED',
        audioId: foundVoice.id,
        category: 'azan',
        priorityLevel: getCategoryPriority('azan'),
        playbackState: 'error',
        operationId: opId,
        errorDetails: err instanceof Error ? err.message : String(err),
      });
      this.abandonAudioFocus(token);
      audioPriorityCoordinator.notifyFinished(token);
      if (endedCb) endedCb();
      if (onError) onError(err);
      return false;
    }
  }

  public playRecitationTick(): void {
    if (typeof window === 'undefined') return;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(340, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.095);
      osc.onended = () => {
        ctx.close().catch(() => {});
      };
    } catch {
      // ignore
    }
  }

  public playAyahAudio(
    ayahGlobalNumber: number,
    arabicText?: string,
    onEnded?: () => void,
    reciterEdition: string = 'ar.alafasy'
  ): HTMLAudioElement | null {
    if (getCategoryPriority(this.currentCategory || '') >= 5 && this.isPlaying('azan')) {
      if (onEnded) onEnded();
      return null;
    }
    this.stopAudio(true);
    const token = `ayah_${ayahGlobalNumber}`;
    if (!this.requestAudioFocus(token, 'recitation')) {
      if (onEnded) onEnded();
      return null;
    }
    this.nominalVolume = 1;
    if (arabicText && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(arabicText);
      utter.lang = 'ar-SA';
      utter.rate = 0.85;
      utter.onend = () => {
        this.abandonAudioFocus(token);
        if (onEnded) onEnded();
      };
      utter.onerror = () => {
        this.abandonAudioFocus(token);
        if (onEnded) onEnded();
      };
      window.speechSynthesis.speak(utter);
      return null;
    }
    const url = `https://cdn.islamic.network/quran/audio/128/${reciterEdition}/${ayahGlobalNumber}.mp3`;
    try {
      const audio = new Audio(url);
      this.currentAudio = audio;
      audio.onended = () => {
        this.abandonAudioFocus(token);
        if (onEnded) onEnded();
      };
      audio.play().catch(() => {
        this.abandonAudioFocus(token);
        if (onEnded) onEnded();
      });
      return audio;
    } catch {
      this.abandonAudioFocus(token);
      if (onEnded) onEnded();
      return null;
    }
  }

  public playSurahRecitation(
    surahNumber: number,
    reciterEdition: string = 'ar.alafasy',
    onEnded?: () => void,
    onError?: (err: unknown) => void
  ): HTMLAudioElement | null {
    if (getCategoryPriority(this.currentCategory || '') >= 5 && this.isPlaying('azan')) {
      return null;
    }
    this.stopAudio(true);
    const token = `surah_${surahNumber}`;
    if (!this.requestAudioFocus(token, 'recitation')) {
      if (onError) onError(new Error('Audio focus denied before Surah recitation'));
      if (onEnded) onEnded();
      return null;
    }
    this.nominalVolume = 1;
    const padded = String(surahNumber).padStart(3, '0');
    const primaryUrl =
      (
        {
          'ar.alafasy': `https://server8.mp3quran.net/afs/${padded}.mp3`,
          'ar.abdulbasitmurattal': `https://server7.mp3quran.net/basit/${padded}.mp3`,
          'ar.husary': `https://server13.mp3quran.net/husr/${padded}.mp3`,
          'ar.saoodshuraym': `https://server7.mp3quran.net/shur/${padded}.mp3`,
          'ar.minshawi': `https://server10.mp3quran.net/minsh/${padded}.mp3`,
        } as Record<string, string>
      )[reciterEdition] || `https://server8.mp3quran.net/afs/${padded}.mp3`;
    const fallbackUrl = `https://cdn.islamic.network/quran/audio-surah/128/${reciterEdition}/${surahNumber}.mp3`;

    try {
      const audio = new Audio(primaryUrl);
      this.currentAudio = audio;
      let triedFallback = false;
      audio.onended = () => {
        this.currentAudio = null;
        this.abandonAudioFocus(token);
        if (onEnded) onEnded();
      };
      audio.onerror = (err) => {
        if (triedFallback) {
          this.currentAudio = null;
          this.abandonAudioFocus(token);
          if (onError) onError(err);
          if (onEnded) onEnded();
        } else {
          triedFallback = true;
          audio.src = fallbackUrl;
          audio.play().catch((err2) => {
            this.currentAudio = null;
            this.abandonAudioFocus(token);
            if (onError) onError(err2);
            if (onEnded) onEnded();
          });
        }
      };
      audio.play().catch((err) => {
        if (triedFallback) {
          this.currentAudio = null;
          this.abandonAudioFocus(token);
          if (onError) onError(err);
        } else {
          triedFallback = true;
          audio.src = fallbackUrl;
          audio.play().catch((err2) => {
            this.currentAudio = null;
            this.abandonAudioFocus(token);
            if (onError) onError(err2);
          });
        }
      });
      return audio;
    } catch (err) {
      this.abandonAudioFocus(token);
      if (onError) onError(err);
      return null;
    }
  }

  public playTrack(
    filePath: string,
    trackId: string = 'unknown',
    category: string = 'general',
    onEnded?: () => void,
    onError?: (err: unknown) => void,
    volumePercent: number = 100,
    options?: { isScheduled?: boolean; forceUserAction?: boolean; isResumed?: boolean }
  ): boolean {
    const resolvedCategory = category || 'general';
    const shouldDefer =
      options?.isScheduled === true ||
      resolvedCategory === 'sabah' ||
      resolvedCategory === 'morningAzkar' ||
      resolvedCategory === 'massa' ||
      resolvedCategory === 'eveningAzkar' ||
      resolvedCategory === 'salawat' ||
      resolvedCategory === 'musaharati' ||
      resolvedCategory === 'cannon' ||
      resolvedCategory === 'duha' ||
      resolvedCategory === 'sunrise' ||
      resolvedCategory === 'sunrise_alert' ||
      resolvedCategory === 'sunset' ||
      resolvedCategory === 'sunset_alert' ||
      resolvedCategory === 'friday_kahf' ||
      resolvedCategory === 'fridayKahf' ||
      resolvedCategory === 'friday_grooming' ||
      resolvedCategory === 'fridayGrooming' ||
      resolvedCategory === 'surah_mulk' ||
      resolvedCategory === 'surahMulk' ||
      resolvedCategory === 'qiyam' ||
      resolvedCategory === 'pre_prayer';
    const token = `${resolvedCategory}_${trackId}_${Date.now()}`;
    const opId = nextAudioOperationId(resolvedCategory);
    const priorityLevel = getCategoryPriority(resolvedCategory);

    if (this.currentAudio && getCategoryPriority(this.currentCategory || '') < priorityLevel) {
      logAudioEvent({
        event: 'AUDIO_SWITCH',
        audioId: `${this.currentVoiceId || 'prev'}->${trackId}`,
        category: resolvedCategory,
        priorityLevel,
        playbackState: 'loading',
        operationId: opId,
        errorDetails: null,
        detail: `Preempting ${this.currentCategory} for ${resolvedCategory}`,
      });
    }

    const canResumeIfInterrupted = shouldDefer && priorityLevel >= 1 && priorityLevel < 4;

    const coordStatus = audioPriorityCoordinator.requestStart(token, resolvedCategory, 'soundService', {
      deferIfBlocked: shouldDefer,
      forceUserAction: options?.forceUserAction,
      isResumed: options?.isResumed,
      onExecuteDeferred: () => {
        this.playTrack(filePath, trackId, resolvedCategory, onEnded, onError, volumePercent, {
          ...options,
          isResumed: true,
        });
      },
      onResumeAfterInterrupt: canResumeIfInterrupted
        ? () => {
            this.playTrack(filePath, trackId, resolvedCategory, onEnded, onError, volumePercent, {
              ...options,
              isResumed: true,
            });
          }
        : undefined,
    });

    if (coordStatus === 'queued') return true;
    if (coordStatus === 'blocked_same_or_higher') {
      if (onEnded) onEnded();
      return false;
    }

    if (!this.requestAudioFocus(token, resolvedCategory)) {
      audioPriorityCoordinator.notifyFinished(token);
      const err = new Error(`Audio focus denied before playing ${resolvedCategory}`);
      logAudioEvent({
        event: 'AUDIO_LOAD_FAILED',
        audioId: trackId,
        category: resolvedCategory,
        priorityLevel,
        playbackState: 'error',
        operationId: opId,
        errorDetails: err.message,
      });
      if (onError) onError(err);
      if (onEnded) onEnded();
      return false;
    }

    const volume = Math.max(0, Math.min(1, volumePercent / 100));
    if (this.currentAudio) {
      this.stopAudio(false, true);
    }
    this.activeTokenId = token;
    this.activeOperationId = opId;
    this.nominalVolume = volume;

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('AUDIO_PLAYBACK_START', {
          detail: {
            source: 'soundService',
            category: resolvedCategory,
            priority: priorityLevel,
          },
        })
      );
    }

    this.currentCategory = resolvedCategory;
    this.currentVoiceId = trackId;
    this.emitStateChange();

    const cleanup = () => {
      if (this.currentAudio) {
        this.currentAudio = null;
      }
      this.currentVoiceId = null;
      this.currentCategory = null;
      this.activeTokenId = null;
      this.activeOperationId = null;
      this.emitStateChange();
      logAudioEvent({
        event: 'AUDIO_RESOURCE_RELEASED',
        audioId: trackId,
        category: resolvedCategory,
        priorityLevel,
        playbackState: 'released',
        operationId: opId,
        errorDetails: null,
      });
      this.abandonAudioFocus(token);
      audioPriorityCoordinator.notifyFinished(token);
    };

    logAudioEvent({
      event: 'AUDIO_LOAD_REQUESTED',
      audioId: trackId,
      category: resolvedCategory,
      priorityLevel,
      playbackState: 'loading',
      operationId: opId,
      errorDetails: null,
      detail: filePath,
    });

    try {
      const audio = new Audio(filePath);
      audio.volume = volume;
      audio.loop = false;
      audio.preload = 'auto';
      this.currentAudio = audio;
      audio.onloadeddata = () => {
        logAudioEvent({
          event: 'AUDIO_LOAD_SUCCESS',
          audioId: trackId,
          category: resolvedCategory,
          priorityLevel,
          playbackState: 'playing',
          operationId: opId,
          errorDetails: null,
          detail: filePath,
        });
      };
      audio.onended = () => {
        logAudioEvent({
          event: 'AUDIO_STOP',
          audioId: trackId,
          category: resolvedCategory,
          priorityLevel,
          playbackState: 'stopped',
          operationId: opId,
          errorDetails: null,
          detail: 'Track ended normally',
        });
        cleanup();
        if (onEnded) onEnded();
      };
      audio.onerror = (err) => {
        console.warn(`Audio playback error for ${filePath}:`, err);
        logAudioEvent({
          event: 'AUDIO_LOAD_FAILED',
          audioId: trackId,
          category: resolvedCategory,
          priorityLevel,
          playbackState: 'error',
          operationId: opId,
          errorDetails: err ? String(err) : 'Media element error',
        });
        cleanup();
        if (onEnded) onEnded();
        if (onError) onError(err);
      };

      logAudioEvent({
        event: 'AUDIO_PLAY',
        audioId: trackId,
        category: resolvedCategory,
        priorityLevel,
        playbackState: 'playing',
        operationId: opId,
        errorDetails: null,
        detail: filePath,
      });

      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          console.warn('Playback blocked by browser autoplay policy:', err);
          logAudioEvent({
            event: 'AUDIO_LOAD_FAILED',
            audioId: trackId,
            category: resolvedCategory,
            priorityLevel,
            playbackState: 'error',
            operationId: opId,
            errorDetails: err instanceof Error ? err.message : String(err),
          });
          cleanup();
          if (onEnded) onEnded();
          if (onError) onError(err);
        });
      }
      return true;
    } catch (err) {
      logAudioEvent({
        event: 'AUDIO_LOAD_FAILED',
        audioId: trackId,
        category: resolvedCategory,
        priorityLevel,
        playbackState: 'error',
        operationId: opId,
        errorDetails: err instanceof Error ? err.message : String(err),
      });
      cleanup();
      if (onEnded) onEnded();
      if (onError) onError(err);
      return false;
    }
  }

  public playSalawat(
    trackIdOrCb?: string | (() => void),
    onEnded?: () => void,
    volumePercent: number = 85
  ): boolean {
    const id = typeof trackIdOrCb === 'string' ? trackIdOrCb : 'salawat_1';
    const cb = typeof trackIdOrCb === 'function' ? trackIdOrCb : onEnded;
    const found =
      SALAWAT_AUDIO_OPTIONS.find((s) => s.id === id || s.filePath === id) ||
      SALAWAT_AUDIO_OPTIONS[0];
    return this.playTrack(found.filePath, found.id, 'salawat', cb, undefined, volumePercent, {
      isScheduled: true,
    });
  }

  public playAzkarSabah(
    trackIdOrCb?: string | (() => void),
    onEnded?: () => void,
    volumePercent: number = 100
  ): boolean {
    const id = typeof trackIdOrCb === 'string' ? trackIdOrCb : 'azkar_sabah_1';
    const cb = typeof trackIdOrCb === 'function' ? trackIdOrCb : onEnded;
    const found =
      MORNING_AZKAR_AUDIO_OPTIONS.find((s) => s.id === id || s.filePath === id) ||
      MORNING_AZKAR_AUDIO_OPTIONS[0];
    return this.playTrack(found.filePath, found.id, 'sabah', cb, undefined, volumePercent, {
      isScheduled: true,
    });
  }

  public playAzkarMassa(
    trackIdOrCb?: string | (() => void),
    onEnded?: () => void,
    volumePercent: number = 100
  ): boolean {
    const id = typeof trackIdOrCb === 'string' ? trackIdOrCb : 'azkar_massa_1';
    const cb = typeof trackIdOrCb === 'function' ? trackIdOrCb : onEnded;
    const found =
      EVENING_AZKAR_AUDIO_OPTIONS.find((s) => s.id === id || s.filePath === id) ||
      EVENING_AZKAR_AUDIO_OPTIONS[0];
    return this.playTrack(found.filePath, found.id, 'massa', cb, undefined, volumePercent, {
      isScheduled: true,
    });
  }

  public playMusaharati(
    trackIdOrCb?: string | (() => void),
    onEnded?: () => void,
    volumePercent: number = 100
  ): boolean {
    const id = typeof trackIdOrCb === 'string' ? trackIdOrCb : 'musaharati_1';
    const cb = typeof trackIdOrCb === 'function' ? trackIdOrCb : onEnded;
    const found =
      MUSAHARATI_AUDIO_OPTIONS.find((s) => s.id === id || s.filePath === id) ||
      MUSAHARATI_AUDIO_OPTIONS[0];
    return this.playTrack(found.filePath, found.id, 'musaharati', cb, undefined, volumePercent, {
      isScheduled: true,
    });
  }

  public playIftarCannon(
    trackIdOrCb?: string | (() => void),
    onEnded?: () => void,
    volumePercent: number = 100
  ): boolean {
    const id = typeof trackIdOrCb === 'string' ? trackIdOrCb : 'iftar_cannon_1';
    const cb = typeof trackIdOrCb === 'function' ? trackIdOrCb : onEnded;
    const found =
      IFTAR_CANNON_AUDIO_OPTIONS.find((s) => s.id === id || s.filePath === id) ||
      IFTAR_CANNON_AUDIO_OPTIONS[0];
    return this.playTrack(found.filePath, found.id, 'cannon', cb, undefined, volumePercent, {
      isScheduled: true,
    });
  }

  public playPrePrayerAlert(
    onEnded?: () => void,
    onError?: (err: unknown) => void,
    voiceId: string = 'pre_prayer_15m',
    volumePercent: number = 100
  ): boolean {
    const map: Record<string, string> = {
      pre_prayer_15m: '/audio/pre_prayer_15m.mp3',
      azan_alert: '/audio/abdulbasit.mp3',
      salawat_1: '/audio/salawat_1.mp3',
      salawat_2: '/audio/salawat_2.mp3',
      salawat_3: '/audio/salawat_3.mp3',
      asmaa_allah_al_husna: '/audio/asmaa_allah_al_husna.mp3',
    };
    const filePath = map[voiceId] || '/audio/pre_prayer_15m.mp3';
    return this.playTrack(filePath, voiceId, 'pre_prayer', onEnded, onError, volumePercent, {
      isScheduled: true,
    });
  }

  private resolveGenericAudioPath(voiceId: string, fallbackPath: string): string {
    const dl = getDownloadedAzanRegistryEntries().find((v) => v.id === voiceId);
    if (dl) return dl.filePath;
    const azan = AZAN_VOICES.find((v) => v.id === voiceId);
    if (azan) return azan.filePath;
    const local = NON_AZAN_LOCAL_TRACKS.find((t) => t.id === voiceId || t.filePath === voiceId);
    if (local) return local.filePath;
    if (voiceId && (voiceId.startsWith('/') || voiceId.startsWith('blob:') || voiceId.startsWith('http'))) {
      return voiceId;
    }
    return fallbackPath;
  }

  public playQiyamAudio(
    voiceId: string = 'qiyam_first_third',
    onEnded?: () => void,
    onError?: (err: unknown) => void,
    volumePercent: number = 100
  ): boolean {
    const filePath = this.resolveGenericAudioPath(voiceId, '/audio/qiyam_first_third.mp3');
    return this.playTrack(filePath, voiceId, 'qiyam', onEnded, onError, volumePercent, {
      isScheduled: true,
    });
  }

  public playQiyamFirstThird(
    onEnded?: () => void,
    onError?: (err: unknown) => void,
    volumePercent: number = 100,
    voiceId: string = 'qiyam_first_third'
  ): boolean {
    return this.playQiyamAudio(voiceId, onEnded, onError, volumePercent);
  }

  public playQiyamMidnight(
    onEnded?: () => void,
    onError?: (err: unknown) => void,
    volumePercent: number = 100,
    voiceId: string = 'qiyam_first_third'
  ): boolean {
    return this.playQiyamAudio(voiceId, onEnded, onError, volumePercent);
  }

  public playQiyamLastThird(
    onEnded?: () => void,
    onError?: (err: unknown) => void,
    volumePercent: number = 100,
    voiceId: string = 'qiyam_last_third'
  ): boolean {
    return this.playQiyamAudio(voiceId, onEnded, onError, volumePercent);
  }

  public playRuqyahShariah(
    onEnded?: () => void,
    onError?: (err: unknown) => void,
    volumePercent: number = 100
  ): boolean {
    return this.playTrack(
      '/audio/ruqyah_shariah.mp3',
      'ruqyah_shariah',
      'ruqyah',
      onEnded,
      onError,
      volumePercent
    );
  }

  public playAsmaaAllahAlHusna(
    onEnded?: () => void,
    onError?: (err: unknown) => void
  ): boolean {
    return this.playTrack(
      '/audio/asmaa_allah_al_husna.mp3',
      'asmaa_allah_al_husna',
      'nasheed',
      onEnded,
      onError
    );
  }

  public playDuha(
    onEnded?: () => void,
    onError?: (err: unknown) => void,
    volumePercent: number = 100,
    voiceId: string = 'duha_surah'
  ): boolean {
    const filePath = this.resolveGenericAudioPath(voiceId, DUHA_AUDIO_FILE);
    return this.playTrack(
      filePath,
      voiceId,
      'duha',
      onEnded,
      onError,
      volumePercent,
      { isScheduled: true }
    );
  }

  public playSunriseAlert(
    voiceId: string = 'sunrise_sunset_tasbih',
    onEnded?: () => void,
    onError?: (err: unknown) => void,
    volumePercent: number = 85
  ): boolean {
    const filePath = this.resolveGenericAudioPath(voiceId, SUNRISE_SUNSET_AUDIO_PATH);
    return this.playTrack(
      filePath,
      voiceId,
      'sunrise',
      onEnded,
      onError,
      volumePercent,
      { isScheduled: true }
    );
  }

  public playSunsetAlert(
    voiceId: string = 'sunrise_sunset_tasbih',
    onEnded?: () => void,
    onError?: (err: unknown) => void,
    volumePercent: number = 85
  ): boolean {
    const filePath = this.resolveGenericAudioPath(voiceId, SUNRISE_SUNSET_AUDIO_PATH);
    return this.playTrack(
      filePath,
      voiceId,
      'sunset',
      onEnded,
      onError,
      volumePercent,
      { isScheduled: true }
    );
  }

  public playFridayKahf(
    voiceId: string = 'kahf_1_3_friday',
    onEnded?: () => void,
    onError?: (err: unknown) => void,
    volumePercent: number = 90
  ): boolean {
    const filePath = this.resolveGenericAudioPath(voiceId, KAHF_FRIDAY_AUDIO_PATH);
    return this.playTrack(
      filePath,
      voiceId,
      'friday_kahf',
      onEnded,
      onError,
      volumePercent,
      { isScheduled: true }
    );
  }

  public playFridayGrooming(
    voiceId: string = 'friday_dosari_jumuah',
    onEnded?: () => void,
    onError?: (err: unknown) => void,
    volumePercent: number = 90
  ): boolean {
    const filePath = this.resolveGenericAudioPath(voiceId, FRIDAY_DOSARI_AUDIO_PATH);
    return this.playTrack(
      filePath,
      voiceId,
      'friday_grooming',
      onEnded,
      onError,
      volumePercent,
      { isScheduled: true }
    );
  }

  public playSurahMulk(
    voiceId: string = 'surah_mulk_9pm',
    onEnded?: () => void,
    onError?: (err: unknown) => void,
    volumePercent: number = 90
  ): boolean {
    const filePath = this.resolveGenericAudioPath(voiceId, SURAH_MULK_AUDIO_PATH);
    return this.playTrack(
      filePath,
      voiceId,
      'surah_mulk',
      onEnded,
      onError,
      volumePercent,
      { isScheduled: true }
    );
  }

  public playUrlPreview(
    url: string,
    trackId: string,
    onEnded?: () => void,
    onError?: (err: unknown) => void,
    volumePercent: number = 90
  ): boolean {
    return this.playTrack(url, trackId, 'azan_preview', onEnded, onError, volumePercent, {
      forceUserAction: true,
    });
  }

  public playDuaAfterAzan(
    onEnded?: () => void,
    onError?: (err: unknown) => void,
    volumePercent: number = 100,
    voiceId: string = 'dua_after_azan'
  ): boolean {
    const matched =
      DUA_AFTER_AZAN_OPTIONS.find((opt) => opt.id === voiceId || opt.filePath === voiceId) ||
      DUA_AFTER_AZAN_OPTIONS[0];
    return this.playTrack(
      matched.filePath,
      matched.id,
      'dua_after',
      onEnded,
      onError,
      volumePercent,
      { isScheduled: true }
    );
  }

  public setCustomIqamaAudio(url: string | null): void {
    this.customIqamaUrl = url;
  }

  public getCustomIqamaAudio(): string | null {
    return this.customIqamaUrl;
  }

  public playIqama(
    voiceId: string = DEFAULT_IQAMA_VOICE_ID,
    onEnded?: () => void,
    onError?: (err: unknown) => void,
    volumePercent: number = 100
  ): boolean {
    const found =
      IQAMA_VOICES.find((v) => v.id === voiceId || v.filePath === voiceId) || IQAMA_VOICES[0];
    const url = this.customIqamaUrl || found.filePath;
    return this.playTrack(
      url,
      found.id,
      'iqama',
      onEnded,
      (err) => {
        this.playOfflineSynthesizedAdhan(onEnded);
        if (onError) onError(err);
      },
      volumePercent,
      { isScheduled: true }
    );
  }

  public pauseAudio(): boolean {
    if (this.currentAudio && !this.currentAudio.paused && !this.currentAudio.ended) {
      try {
        this.currentAudio.pause();
        this.emitStateChange();
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  public resumeAudio(): boolean {
    if (this.currentAudio && this.currentAudio.paused && !this.currentAudio.ended) {
      try {
        const p = this.currentAudio.play();
        if (p) p.catch(() => {});
        this.emitStateChange();
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  public isPaused(voiceId?: string): boolean {
    if (!this.currentAudio || (voiceId && this.currentVoiceId !== voiceId)) return false;
    return (
      this.currentAudio.paused &&
      !this.currentAudio.ended &&
      this.currentAudio.currentTime > 0
    );
  }

  public getAudioDurationFormatted(filePath: string): Promise<string> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined') {
        resolve('--:--');
        return;
      }
      const audio = new Audio();
      audio.preload = 'metadata';
      let done = false;
      const finish = (duration?: number) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        audio.src = '';
        if (duration && Number.isFinite(duration) && duration > 0) {
          const mins = Math.floor(duration / 60);
          const secs = Math.round(duration % 60);
          resolve(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);
        } else {
          resolve('--:--');
        }
      };
      const timer = setTimeout(() => finish(), 3500);
      audio.onloadedmetadata = () => finish(audio.duration);
      audio.onerror = () => finish();
      audio.src = filePath;
    });
  }

  public stopAudio(notifyCoordinator: boolean = true, preserveFocus: boolean = false): void {
    if (this.stopTimer) {
      clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    const token = this.activeTokenId;
    const prevVoice = this.currentVoiceId;
    const prevCat = this.currentCategory;
    const prevOp = this.activeOperationId;
    this.activeTokenId = null;
    this.activeOperationId = null;

    if (this.currentAudio) {
      logAudioEvent({
        event: 'AUDIO_STOP',
        audioId: prevVoice || 'unknown',
        category: prevCat || 'general',
        priorityLevel: getCategoryPriority(prevCat || ''),
        playbackState: 'stopped',
        operationId: prevOp || nextAudioOperationId('stop'),
        errorDetails: null,
        detail: notifyCoordinator ? 'Manual or coordinator stop' : 'Replaced by incoming audio',
      });
      try {
        this.currentAudio.onended = null;
        this.currentAudio.onerror = null;
        this.currentAudio.onloadeddata = null;
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
        this.currentAudio.src = '';
        if (typeof this.currentAudio.load === 'function') {
          this.currentAudio.load();
        }
      } catch {
        // ignore
      }
      this.currentAudio = null;
      this.currentVoiceId = null;
      this.currentCategory = null;
      logAudioEvent({
        event: 'AUDIO_RESOURCE_RELEASED',
        audioId: prevVoice || 'unknown',
        category: prevCat || 'general',
        priorityLevel: getCategoryPriority(prevCat || ''),
        playbackState: 'released',
        operationId: prevOp || nextAudioOperationId('release'),
        errorDetails: null,
      });
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.isSynthesizing = false;

    if (!preserveFocus) {
      this.abandonAudioFocus();
    }
    this.emitStateChange();
    if (notifyCoordinator && token) {
      audioPriorityCoordinator.notifyFinished(token);
    }
  }

  public isPlaying(category?: string): boolean {
    if (category && this.currentCategory !== category) return false;
    return Boolean(
      (this.currentAudio && !this.currentAudio.paused) ||
        this.isSynthesizing ||
        (typeof window !== 'undefined' &&
          'speechSynthesis' in window &&
          window.speechSynthesis.speaking)
    );
  }

  public getCurrentVoiceId(): string | null {
    return this.currentVoiceId;
  }

  public getCurrentCategory(): string | null {
    return this.currentCategory;
  }

  public getCurrentAudio(): HTMLAudioElement | null {
    return this.currentAudio;
  }
}

export const soundService = new SoundService();
