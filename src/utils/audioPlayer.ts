import { audioPriorityCoordinator, getCategoryPriority } from './audioPriorityCoordinator';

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

export const AZAN_VOICES: AzanVoice[] = [
  {
    id: 'makkah',
    name: 'أذان الحرم المكي الشريف',
    muezzin: 'الشيخ علي بن أحمد ملا',
    location: 'مكة المكرمة',
    filePath: '/audio/makkah.mp3',
  },
  {
    id: 'madinah',
    name: 'أذان المسجد النبوي الشريف',
    muezzin: 'مؤذنو الحرم النبوي الشريف',
    location: 'المدينة المنورة',
    filePath: '/audio/madinah.mp3',
  },
  {
    id: 'ibrahim_madani',
    name: 'أذان مؤذن المسجد الحرام',
    muezzin: 'الشيخ إبراهيم المدني (رحمه الله)',
    location: 'المسجد الحرام - مكة المكرمة',
    filePath: '/audio/ibrahim_madani.mp3',
  },
  {
    id: 'mohamed_rifaat',
    name: 'أذان قيثارة السماء (المغرب)',
    muezzin: 'فضيلة الشيخ محمد رفعت (رحمه الله)',
    location: 'أذان المغرب - إذاعة القرآن الكريم بمصر',
    filePath: '/audio/mohamed_rifaat.mp3',
  },
  {
    id: 'mustafa_ismail',
    name: 'أذان الشيخ مصطفى إسماعيل',
    muezzin: 'فضيلة الشيخ مصطفى إسماعيل',
    location: 'إذاعة مصر / أذان المغرب',
    filePath: '/audio/mustafa_ismail.mp3',
  },
  {
    id: 'nasser_alqatami',
    name: 'أذان خاشع بصوت الشيخ ناصر القطامي',
    muezzin: 'الشيخ ناصر القطامي',
    location: 'الرياض - المملكة العربية السعودية',
    filePath: '/audio/nasser_alqatami.mp3',
  },
  {
    id: 'abdulbasit',
    name: 'أذان الشيخ عبد الباسط عبد الصمد',
    muezzin: 'فضيلة الشيخ عبد الباسط عبد الصمد',
    location: 'جمهورية مصر العربية',
    filePath: '/audio/abdulbasit.mp3',
  },
  {
    id: 'abdulbasit_fajr',
    name: 'أذان الفجر بصوت الشيخ عبد الباسط',
    muezzin: 'الشيخ عبد الباسط عبد الصمد',
    location: 'أذان الفجر الخاشع (مصر)',
    filePath: '/audio/abdulbasit_fajr.mp3',
    isFajrOnly: true,
  },
  {
    id: 'alaqsa',
    name: 'أذان المسجد الأقصى المبارك',
    muezzin: 'مؤذنو القدس الشريف',
    location: 'فلسطين المحتلة - القدس',
    filePath: '/audio/alaqsa.mp3',
  },
  {
    id: 'cairo',
    name: 'أذان القاهرة - إذاعة صوت العرب',
    muezzin: 'مؤذنو القاهرة الكبرى',
    location: 'القاهرة - مصر',
    filePath: '/audio/cairo.mp3',
  },
  {
    id: 'hussary',
    name: 'أذان الشيخ محمود خليل الحصري',
    muezzin: 'فضيلة الشيخ محمود خليل الحصري',
    location: 'القاهرة - مصر',
    filePath: '/audio/hussary.mp3',
  },
  {
    id: 'alafasy',
    name: 'أذان الشيخ مشاري راشد العفاسي',
    muezzin: 'الشيخ مشاري راشد العفاسي',
    location: 'الكويت',
    filePath: '/audio/alafasy.mp3',
  },
  {
    id: 'fajr',
    name: 'أذان الفجر (الصلاة خير من النوم)',
    muezzin: 'أذان الفجر من الحرم المكي',
    location: 'مكة المكرمة',
    filePath: '/audio/fajr.mp3',
    isFajrOnly: true,
  },
  {
    id: 'toubar_fajr',
    name: 'أذان وابتهال فجر الشيخ نصر الدين طوبار',
    muezzin: 'الشيخ نصر الدين طوبار',
    location: 'القاهرة - مصر',
    filePath: '/audio/toubar_fajr.mp3',
    isFajrOnly: true,
  },
  {
    id: 'madinah_fajr',
    name: 'أذان المسجد النبوي الشريف للفجر',
    muezzin: 'مؤذنو الحرم النبوي الشريف',
    location: 'المدينة المنورة',
    filePath: '/audio/madinah.mp3',
    isFajrOnly: true,
  },
  {
    id: 'duha_surah',
    name: 'سورة الضحى المباركة (لصلاة الضحى)',
    muezzin: 'تلاوة مخصصة لوقت صلاة الضحى',
    location: 'ملف صوتي مدمج',
    filePath: '/assets/aistudio/AudioCutter__48k__3__809214b6.mp3',
  },
];

export const DUHA_AUDIO_FILE = '/assets/aistudio/AudioCutter__48k__3__809214b6.mp3';
export const DUA_AFTER_AZAN_AUDIO_FILE = '/assets/aistudio/AudioCutter__48k__4__6d73c073.mp3';

export const FAJR_AZAN_VOICES: AzanVoice[] = [
  {
    id: 'abdulbasit_fajr',
    name: 'أذان الشيخ عبد الباسط عبد الصمد للفجر',
    muezzin: 'فضيلة الشيخ عبد الباسط عبد الصمد',
    location: 'جمهورية مصر العربية',
    filePath: '/audio/abdulbasit_fajr.mp3',
    isFajrOnly: true,
  },
  {
    id: 'madinah_fajr',
    name: 'أذان المسجد النبوي أو الحرم المكي للفجر',
    muezzin: 'مؤذنو الحرمين الشريفين',
    location: 'المسجد النبوي الشريف - المدينة المنورة',
    filePath: '/audio/madinah.mp3',
    isFajrOnly: true,
  },
  {
    id: 'toubar_fajr',
    name: 'أذان وابتهال فجر الشيخ نصر الدين طوبار',
    muezzin: 'فضيلة الشيخ نصر الدين طوبار',
    location: 'جمهورية مصر العربية',
    filePath: '/audio/toubar_fajr.mp3',
    isFajrOnly: true,
  },
];

export const QURAN_RECITERS: QuranReciterOption[] = [
  { id: 'alafasy', name: 'مشاري راشد العفاسي', serverKey: 'ar.alafasy' },
  { id: 'abdulbasit', name: 'عبد الباسط عبد الصمد (مرتل)', serverKey: 'ar.abdulbasitmurattal' },
  { id: 'hussary', name: 'محمود خليل الحصري', serverKey: 'ar.husary' },
  { id: 'shuraym', name: 'سعود الشريم', serverKey: 'ar.saoodshuraym' },
  { id: 'minshawi', name: 'محمد صديق المنشاوي', serverKey: 'ar.minshawi' },
];

export const SALAWAT_AUDIO_OPTIONS: AudioTrackOption[] = [
  {
    id: 'salawat_1',
    title: 'الصيغة الأولى',
    description: '«اللهم صل وسلم على نبينا محمد»',
    filePath: '/audio/salawat_1.mp3',
    category: 'salawat',
  },
  {
    id: 'salawat_2',
    title: 'الصيغة الثانية',
    description: '«اللهم صل على محمد وعلى آل محمد»',
    filePath: '/audio/salawat_2.mp3',
    category: 'salawat',
  },
  {
    id: 'salawat_3',
    title: 'الصيغة الثالثة',
    description: '«اللهم صل وسلم على سيدنا وحبيبنا محمد»',
    filePath: '/audio/salawat_3.mp3',
    category: 'salawat',
  },
];

export const MORNING_AZKAR_AUDIO_OPTIONS: AudioTrackOption[] = [
  {
    id: 'azkar_sabah_1',
    title: 'أذكار الصباح بصوت خاشع',
    description: 'أصبحنا وأصبح الملك لله والحمد لله لا إله إلا الله وحده لا شريك له',
    filePath: '/audio/azkar_sabah.mp3',
    category: 'sabah',
  },
];

export const EVENING_AZKAR_AUDIO_OPTIONS: AudioTrackOption[] = [
  {
    id: 'azkar_massa_1',
    title: 'أذكار المساء بصوت خاشع',
    description: 'أمسينا وأمسى الملك لله والحمد لله لا إله إلا الله وحده لا شريك له',
    filePath: '/audio/azkar_massa.mp3',
    category: 'massa',
  },
];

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
    voiceId: string = 'makkah',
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

    let resolvedId = voiceId;
    if (isFajr) {
      if (voiceId && FAJR_AZAN_VOICES.some((v) => v.id === voiceId)) {
        resolvedId = voiceId;
      } else if (!voiceId || voiceId === 'default' || voiceId === 'fajr' || voiceId === 'makkah') {
        resolvedId = 'abdulbasit_fajr';
      }
    }

    const foundVoice =
      (isFajr ? FAJR_AZAN_VOICES.find((v) => v.id === resolvedId) : null) ||
      AZAN_VOICES.find((v) => v.id === resolvedId) ||
      SALAWAT_AUDIO_OPTIONS.map((s) => ({
        id: s.id,
        name: s.title,
        muezzin: s.description,
        location: 'ملف محلي',
        filePath: s.filePath,
      })).find((v) => v.id === resolvedId) ||
      (resolvedId === 'dua_after_azan'
        ? {
            id: 'dua_after_azan',
            name: 'الدعاء القصير بعد الأذان',
            muezzin: 'دعاء مأثور',
            location: 'ملف صوتي مدمج',
            filePath: DUA_AFTER_AZAN_AUDIO_FILE,
          }
        : null) ||
      (isFajr ? FAJR_AZAN_VOICES[0] : AZAN_VOICES[0]);

    const filePath = foundVoice.filePath;
    const volume = Math.max(0, Math.min(1, volumePercent / 100));

    if (
      this.currentAudio &&
      !this.currentAudio.paused &&
      !this.currentAudio.ended &&
      this.currentCategory === 'azan'
    ) {
      if (this.currentVoiceId === foundVoice.id) {
        this.currentAudio.volume = volume;
      }
      return true;
    }

    const token = `azan_${foundVoice.id}_${Date.now()}`;
    if (audioPriorityCoordinator.requestStart(token, 'azan', 'soundService') !== 'started') {
      return true;
    }

    if (!this.requestAudioFocus(token, 'azan')) {
      audioPriorityCoordinator.notifyFinished(token);
      if (onError) onError(new Error('Audio focus denied before Azan playback'));
      if (endedCb) endedCb();
      return false;
    }

    this.stopAudio(false, true);
    this.activeTokenId = token;
    this.nominalVolume = volume;

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('AUDIO_PLAYBACK_START', {
          detail: { source: 'soundService', category: 'azan', priority: 5 },
        })
      );
    }

    try {
      const audio = new Audio(filePath);
      audio.volume = volume;
      audio.loop = false;
      audio.preload = 'auto';
      this.currentAudio = audio;
      this.currentVoiceId = foundVoice.id;
      this.currentCategory = 'azan';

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
        }
        this.abandonAudioFocus(token);
        audioPriorityCoordinator.notifyFinished(token);
      };

      audio.onerror = (err) => {
        console.warn('Audio error loading:', filePath, err);
        cleanup();
        if (endedCb) endedCb();
        if (onError) onError(err);
      };
      audio.onended = () => {
        cleanup();
        if (endedCb) endedCb();
      };

      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          console.warn('Audio play() interrupted or blocked by browser:', err);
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
    options?: { isScheduled?: boolean; forceUserAction?: boolean }
  ): boolean {
    const resolvedCategory = category || 'general';
    const shouldDefer =
      options?.isScheduled === true ||
      resolvedCategory === 'sabah' ||
      resolvedCategory === 'massa' ||
      resolvedCategory === 'salawat' ||
      resolvedCategory === 'musaharati' ||
      resolvedCategory === 'cannon';
    const token = `${resolvedCategory}_${trackId}_${Date.now()}`;

    const coordStatus = audioPriorityCoordinator.requestStart(token, resolvedCategory, 'soundService', {
      deferIfBlocked: shouldDefer,
      forceUserAction: options?.forceUserAction,
      onExecuteDeferred: () => {
        this.playTrack(filePath, trackId, resolvedCategory, onEnded, onError, volumePercent, options);
      },
    });

    if (coordStatus === 'queued') return true;
    if (coordStatus === 'blocked_same_or_higher') {
      if (onEnded) onEnded();
      return false;
    }

    if (!this.requestAudioFocus(token, resolvedCategory)) {
      audioPriorityCoordinator.notifyFinished(token);
      const err = new Error(`Audio focus denied before playing ${resolvedCategory}`);
      if (onError) onError(err);
      if (onEnded) onEnded();
      return false;
    }

    const volume = Math.max(0, Math.min(1, volumePercent / 100));
    this.stopAudio(false, true);
    this.activeTokenId = token;
    this.nominalVolume = volume;

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('AUDIO_PLAYBACK_START', {
          detail: {
            source: 'soundService',
            category: resolvedCategory,
            priority: getCategoryPriority(resolvedCategory),
          },
        })
      );
    }

    this.currentCategory = resolvedCategory;
    this.currentVoiceId = trackId;

    const cleanup = () => {
      if (this.currentAudio) {
        this.currentAudio = null;
      }
      this.currentVoiceId = null;
      this.currentCategory = null;
      this.activeTokenId = null;
      this.abandonAudioFocus(token);
      audioPriorityCoordinator.notifyFinished(token);
    };

    try {
      const audio = new Audio(filePath);
      audio.volume = volume;
      audio.loop = false;
      audio.preload = 'auto';
      this.currentAudio = audio;
      audio.onended = () => {
        cleanup();
        if (onEnded) onEnded();
      };
      audio.onerror = (err) => {
        console.warn(`Audio playback error for ${filePath}:`, err);
        cleanup();
        if (onEnded) onEnded();
        if (onError) onError(err);
      };
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          console.warn('Playback blocked by browser autoplay policy:', err);
          cleanup();
          if (onEnded) onEnded();
          if (onError) onError(err);
        });
      }
      return true;
    } catch (err) {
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
      azan_alert: '/audio/makkah.mp3',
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

  public playQiyamFirstThird(
    onEnded?: () => void,
    onError?: (err: unknown) => void,
    volumePercent: number = 100
  ): boolean {
    return this.playTrack(
      '/audio/qiyam_first_third.mp3',
      'qiyam_first_third',
      'qiyam',
      onEnded,
      onError,
      volumePercent,
      { isScheduled: true }
    );
  }

  public playQiyamLastThird(
    onEnded?: () => void,
    onError?: (err: unknown) => void,
    volumePercent: number = 100
  ): boolean {
    return this.playTrack(
      '/audio/qiyam_last_third.mp3',
      'qiyam_last_third',
      'qiyam',
      onEnded,
      onError,
      volumePercent,
      { isScheduled: true }
    );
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
    volumePercent: number = 100
  ): boolean {
    return this.playTrack(
      DUHA_AUDIO_FILE,
      'duha_surah',
      'duha',
      onEnded,
      onError,
      volumePercent,
      { isScheduled: true }
    );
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
    voiceId: string = 'default_iqama',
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
    this.activeTokenId = null;

    if (this.currentAudio) {
      try {
        this.currentAudio.onended = null;
        this.currentAudio.onerror = null;
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.currentAudio = null;
      this.currentVoiceId = null;
      this.currentCategory = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.isSynthesizing = false;

    if (!preserveFocus) {
      this.abandonAudioFocus();
    }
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
