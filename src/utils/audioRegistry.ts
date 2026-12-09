export interface RegistryAzanVoice {
  id: string;
  name: string;
  shortName: string;
  muezzin: string;
  location: string;
  filePath: string;
  isFajrOnly?: boolean;
  isDownloaded?: boolean;
  durationLabel?: string;
}

export interface RegistryTrackOption {
  id: string;
  title: string;
  description: string;
  filePath: string;
  category:
    | 'salawat'
    | 'sabah'
    | 'massa'
    | 'pre_prayer'
    | 'iqama'
    | 'dua_after'
    | 'duha'
    | 'sunrise'
    | 'sunset'
    | 'friday_kahf'
    | 'friday_grooming'
    | 'surah_mulk'
    | 'qiyam'
    | 'ruqyah'
    | 'musaharati'
    | 'cannon'
    | 'nasheed';
}

export const DUHA_SURAH_AUDIO_PATH = '/assets/aistudio/AudioCutter__48k__3__809214b6.mp3';
export const DUA_AFTER_AZAN_AUDIO_PATH = '/assets/aistudio/AudioCutter__48k__4__6d73c073.mp3';
export const KAHF_FRIDAY_AUDIO_PATH = '/audio/kahf_1_3_friday.mp3';
export const FRIDAY_DOSARI_AUDIO_PATH = '/audio/friday_dosari_jumuah.mp3';
export const SURAH_MULK_AUDIO_PATH = '/audio/surah_mulk_9pm.mp3';
export const SUNRISE_SUNSET_AUDIO_PATH = '/audio/sunrise_sunset_tasbih.mp3';
export const DEFAULT_IQAMA_VOICE_ID = 'iqama_auto_default';

export const CORE_AZAN_VOICES: RegistryAzanVoice[] = [
  {
    id: 'abdulbasit',
    name: 'أذان الشيخ عبدالباسط عبدالصمد',
    shortName: 'عبدالباسط عبدالصمد',
    muezzin: 'فضيلة الشيخ عبدالباسط عبدالصمد',
    location: 'جمهورية مصر العربية',
    filePath: '/audio/abdulbasit.mp3',
  },
  {
    id: 'abdulbasit_fajr',
    name: 'أذان الشيخ عبدالباسط عبدالصمد – الفجر',
    shortName: 'عبدالباسط – الفجر',
    muezzin: 'فضيلة الشيخ عبدالباسط عبدالصمد',
    location: 'أذان الفجر الخاشع',
    filePath: '/audio/abdulbasit_fajr.mp3',
    isFajrOnly: true,
  },
  {
    id: 'toubar_fajr',
    name: 'أذان الشيخ نصر الدين طوبار',
    shortName: 'نصر الدين طوبار',
    muezzin: 'فضيلة الشيخ نصر الدين طوبار',
    location: 'القاهرة - أذان الفجر',
    filePath: '/audio/toubar_fajr.mp3',
    isFajrOnly: true,
  },
  {
    id: 'hussary',
    name: 'أذان الشيخ محمود خليل الحصري',
    shortName: 'محمود خليل الحصري',
    muezzin: 'فضيلة الشيخ محمود خليل الحصري',
    location: 'جمهورية مصر العربية',
    filePath: '/audio/hussary.mp3',
  },
  {
    id: 'nasser_alqatami',
    name: 'أذان الشيخ ناصر القطامي',
    shortName: 'ناصر القطامي',
    muezzin: 'الشيخ ناصر القطامي',
    location: 'المملكة العربية السعودية',
    filePath: '/audio/nasser_alqatami.mp3',
  },
  {
    id: 'alafasy',
    name: 'مشاري الفجر',
    shortName: 'مشاري الفجر',
    muezzin: 'مشاري الفجر',
    location: 'الكويت',
    filePath: '/audio/alafasy.mp3',
  },
];

export const CORE_AZAN_VOICE_IDS = CORE_AZAN_VOICES.map((v) => v.id);

export const FAJR_CORE_AZAN_VOICES: RegistryAzanVoice[] = CORE_AZAN_VOICES.filter(
  (v) => v.id === 'abdulbasit_fajr' || v.id === 'toubar_fajr' || v.id === 'alafasy'
);

export const DEFAULT_REGULAR_AZAN_ID = 'abdulbasit';
export const DEFAULT_FAJR_AZAN_ID = 'abdulbasit_fajr';

export const REMOVED_LEGACY_AZAN_IDS = new Set([
  'makkah',
  'madinah',
  'madinah_fajr',
  'alaqsa',
  'cairo',
  'fajr',
  'ibrahim_madani',
  'mohamed_rifaat',
  'mustafa_ismail',
]);

export const DUHA_TRACKS: RegistryTrackOption[] = [
  {
    id: 'duha_surah',
    title: 'سورة الضحى المباركة',
    description: 'تلاوة مخصصة لتنبيه وقت صلاة الضحى',
    filePath: DUHA_SURAH_AUDIO_PATH,
    category: 'duha',
  },
  {
    id: 'salawat_1',
    title: 'الصلاة على النبي ﷺ (١)',
    description: 'تذكير لطيف لوقت صلاة الضحى',
    filePath: '/audio/salawat_1.mp3',
    category: 'duha',
  },
  {
    id: 'salawat_2',
    title: 'الصلاة على النبي ﷺ (٢)',
    description: 'تذكير صوتي هادئ لصلاة الضحى',
    filePath: '/audio/salawat_2.mp3',
    category: 'duha',
  },
  {
    id: 'asmaa_allah_al_husna',
    title: 'أسماء الله الحسنى',
    description: 'تذكير روحاني لصلاة الضحى',
    filePath: '/audio/asmaa_allah_al_husna.mp3',
    category: 'duha',
  },
];

export const SUNRISE_TRACKS: RegistryTrackOption[] = [
  {
    id: 'sunrise_sunset_tasbih',
    title: 'وَسَبِّحْ بِحَمْدِ رَبِّكَ قَبْلَ طُلُوعِ الشَّمْسِ وَقَبْلَ غُرُوبِهَا',
    description: 'تلاوة قرآنية مخصصة لتذكير الشروق والغروب',
    filePath: SUNRISE_SUNSET_AUDIO_PATH,
    category: 'sunrise',
  },
  {
    id: 'salawat_1',
    title: 'تذكير لطيف بالشروق (الصلاة على النبي ﷺ)',
    description: 'نغمة تذكير هادئة لحلول وقت شروق الشمس',
    filePath: '/audio/salawat_1.mp3',
    category: 'sunrise',
  },
  {
    id: 'salawat_2',
    title: 'صيغة الصلاة الإبراهيمية الهادئة',
    description: 'تنبيه لطيف عند الشروق',
    filePath: '/audio/salawat_2.mp3',
    category: 'sunrise',
  },
  {
    id: 'azkar_sabah_1',
    title: 'أذكار الصباح بصوت خاشع',
    description: 'مناسبة بعد الشروق وبداية النهار',
    filePath: '/audio/azkar_sabah.mp3',
    category: 'sunrise',
  },
  {
    id: 'asmaa_allah_al_husna',
    title: 'أسماء الله الحسنى',
    description: 'تنبيه روحاني عند طلوع الشمس',
    filePath: '/audio/asmaa_allah_al_husna.mp3',
    category: 'sunrise',
  },
];

export const SUNSET_TRACKS: RegistryTrackOption[] = [
  {
    id: 'sunrise_sunset_tasbih',
    title: 'وَسَبِّحْ بِحَمْدِ رَبِّكَ قَبْلَ طُلُوعِ الشَّمْسِ وَقَبْلَ غُرُوبِهَا',
    description: 'تلاوة قرآنية مخصصة لتذكير الشروق والغروب',
    filePath: SUNRISE_SUNSET_AUDIO_PATH,
    category: 'sunset',
  },
  {
    id: 'azkar_massa_1',
    title: 'أذكار المساء بصوت خاشع',
    description: 'ذكر هادئ عند غروب الشمس',
    filePath: '/audio/azkar_massa.mp3',
    category: 'sunset',
  },
  {
    id: 'salawat_1',
    title: 'الصلاة على النبي ﷺ (١)',
    description: 'تذكير لطيف عند غروب الشمس',
    filePath: '/audio/salawat_1.mp3',
    category: 'sunset',
  },
  {
    id: 'asmaa_allah_al_husna',
    title: 'أسماء الله الحسنى',
    description: 'تنبيه روحاني قبل الغروب',
    filePath: '/audio/asmaa_allah_al_husna.mp3',
    category: 'sunset',
  },
];

export const FRIDAY_KAHF_TRACKS: RegistryTrackOption[] = [
  {
    id: 'kahf_1_3_friday',
    title: 'سورة الكهف – الآيات ١ إلى ٣',
    description: 'التلاوة المخصصة لتذكير يوم الجمعة المبارك',
    filePath: KAHF_FRIDAY_AUDIO_PATH,
    category: 'friday_kahf',
  },
];

export const FRIDAY_GROOMING_TRACKS: RegistryTrackOption[] = [
  {
    id: 'friday_dosari_jumuah',
    title: 'تلاوة الجمعة والتطيب – الشيخ ياسر الدوسري',
    description: '«يَا أَيُّهَا الَّذِينَ آمَنُوا إِذَا نُودِيَ لِلصَّلَاةِ مِن يَوْمِ الْجُمُعَةِ»',
    filePath: FRIDAY_DOSARI_AUDIO_PATH,
    category: 'friday_grooming',
  },
  {
    id: 'salawat_1',
    title: 'الصلاة على النبي ﷺ يوم الجمعة (١)',
    description: 'تذكير لطيف بالتطيب والاستحمام وسنن الجمعة',
    filePath: '/audio/salawat_1.mp3',
    category: 'friday_grooming',
  },
  {
    id: 'asmaa_allah_al_husna',
    title: 'أسماء الله الحسنى',
    description: 'ذكر هادئ لسنن يوم الجمعة المبارك',
    filePath: '/audio/asmaa_allah_al_husna.mp3',
    category: 'friday_grooming',
  },
];

export const SURAH_MULK_TRACKS: RegistryTrackOption[] = [
  {
    id: 'surah_mulk_9pm',
    title: 'تذكير سورة الملك المسائي (٩:٠٠ م)',
    description: 'التلاوة المخصصة لتذكير قراءة سورة الملك يومياً الساعة ٩:٠٠ مساءً',
    filePath: SURAH_MULK_AUDIO_PATH,
    category: 'surah_mulk',
  },
  {
    id: 'azkar_massa_1',
    title: 'أذكار المساء بصوت خاشع',
    description: 'تذكير لطيف قبل النوم مع ورد سورة الملك',
    filePath: '/audio/azkar_massa.mp3',
    category: 'surah_mulk',
  },
  {
    id: 'qiyam_first_third',
    title: 'تذكير الليل والوتر الهادئ',
    description: 'نداء لطيف لذكر الله وسورة الملك ليلاً',
    filePath: '/audio/qiyam_first_third.mp3',
    category: 'surah_mulk',
  },
];

export const QIYAM_TRACKS: RegistryTrackOption[] = [
  {
    id: 'qiyam_first_third',
    title: 'تذكير الثلث الأول من الليل',
    description: 'نداء ودعاء هادئ لبداية قيام الليل',
    filePath: '/audio/qiyam_first_third.mp3',
    category: 'qiyam',
  },
  {
    id: 'qiyam_last_third',
    title: 'تذكير الثلث الأخير من الليل والأسحار',
    description: 'دعاء خاشع لوقت السحر والاستغفار',
    filePath: '/audio/qiyam_last_third.mp3',
    category: 'qiyam',
  },
  {
    id: 'asmaa_allah_al_husna',
    title: 'أسماء الله الحسنى',
    description: 'ذكر روحاني مناسب لجوف الليل',
    filePath: '/audio/asmaa_allah_al_husna.mp3',
    category: 'qiyam',
  },
  {
    id: 'salawat_1',
    title: 'الصلاة على النبي ﷺ (١)',
    description: 'تذكير قصير ولطيف لقيام الليل',
    filePath: '/audio/salawat_1.mp3',
    category: 'qiyam',
  },
  {
    id: 'salawat_3',
    title: 'الصلاة على النبي ﷺ (٣)',
    description: 'صوت هادئ لإيقاظ السحر',
    filePath: '/audio/salawat_3.mp3',
    category: 'qiyam',
  },
  {
    id: 'abdulbasit_fajr',
    title: 'أذان الشيخ عبدالباسط عبدالصمد – الفجر',
    description: 'صوت أذان فجري لإيقاظ قيام الليل',
    filePath: '/audio/abdulbasit_fajr.mp3',
    category: 'qiyam',
  },
  {
    id: 'toubar_fajr',
    title: 'أذان الشيخ نصر الدين طوبار',
    description: 'ابتهال وأذان فجري خاشع',
    filePath: '/audio/toubar_fajr.mp3',
    category: 'qiyam',
  },
  {
    id: 'alafasy',
    title: 'مشاري الفجر',
    description: 'أذان مشاري الفجر لإيقاظ السحر',
    filePath: '/audio/alafasy.mp3',
    category: 'qiyam',
  },
];

export const SALAWAT_TRACKS: RegistryTrackOption[] = [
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

export const MORNING_AZKAR_TRACKS: RegistryTrackOption[] = [
  {
    id: 'azkar_sabah_1',
    title: 'أذكار الصباح بصوت خاشع',
    description: 'أصبحنا وأصبح الملك لله والحمد لله لا إله إلا الله وحده لا شريك له',
    filePath: '/audio/azkar_sabah.mp3',
    category: 'sabah',
  },
  {
    id: 'salawat_1',
    title: 'تذكير قصير – الصلاة على النبي ﷺ',
    description: '«اللهم صل وسلم على نبينا محمد»',
    filePath: '/audio/salawat_1.mp3',
    category: 'sabah',
  },
  {
    id: 'asmaa_allah_al_husna',
    title: 'أسماء الله الحسنى',
    description: 'ذكر الصباح بأسماء الله الحسنى',
    filePath: '/audio/asmaa_allah_al_husna.mp3',
    category: 'sabah',
  },
];

export const EVENING_AZKAR_TRACKS: RegistryTrackOption[] = [
  {
    id: 'azkar_massa_1',
    title: 'أذكار المساء بصوت خاشع',
    description: 'أمسينا وأمسى الملك لله والحمد لله لا إله إلا الله وحده لا شريك له',
    filePath: '/audio/azkar_massa.mp3',
    category: 'massa',
  },
  {
    id: 'salawat_2',
    title: 'تذكير قصير – الصلاة الإبراهيمية',
    description: '«اللهم صل على محمد وعلى آل محمد»',
    filePath: '/audio/salawat_2.mp3',
    category: 'massa',
  },
  {
    id: 'asmaa_allah_al_husna',
    title: 'أسماء الله الحسنى',
    description: 'ذكر المساء بأسماء الله الحسنى',
    filePath: '/audio/asmaa_allah_al_husna.mp3',
    category: 'massa',
  },
];

export const NON_AZAN_LOCAL_TRACKS: RegistryTrackOption[] = [
  ...DUHA_TRACKS,
  ...SUNRISE_TRACKS,
  ...SUNSET_TRACKS,
  ...FRIDAY_KAHF_TRACKS,
  ...FRIDAY_GROOMING_TRACKS,
  ...SURAH_MULK_TRACKS,
  ...QIYAM_TRACKS,
  ...SALAWAT_TRACKS,
  ...MORNING_AZKAR_TRACKS,
  ...EVENING_AZKAR_TRACKS,
  {
    id: DEFAULT_IQAMA_VOICE_ID,
    title: 'الإقامة التلقائية المعتمدة (قد قامت الصلاة)',
    description: 'صوت إقامة الصلاة الافتراضي في التطبيق',
    filePath: '/audio/iqama_auto_default.mp3',
    category: 'iqama',
  },
  {
    id: 'pre_prayer_15m',
    title: 'تنبيه قبل الصلاة بـ 15 دقيقة',
    description: '«إِنَّ الصَّلَاةَ كَانَتْ عَلَى الْمُؤْمِنِينَ كِتَابًا مَوْقُوتًا»',
    filePath: '/audio/pre_prayer_15m.mp3',
    category: 'pre_prayer',
  },
  {
    id: 'ruqyah_shariah',
    title: 'الرقية الشرعية الشاملة',
    description: 'الرقية الشرعية المباركة من الكتاب والسنة',
    filePath: '/audio/ruqyah_shariah.mp3',
    category: 'ruqyah',
  },
  {
    id: 'dua_after_azan',
    title: 'دعاء جميل (اللهم رب هذه الدعوة التامة)',
    description: 'الدعاء المأثور بعد الأذان بصوت خاشع',
    filePath: DUA_AFTER_AZAN_AUDIO_PATH,
    category: 'dua_after',
  },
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
  {
    id: 'iftar_cannon_1',
    title: 'مدفع الإفطار الأصلي مع التهنئة والدعاء',
    description: '«مدفع الإفطار .. اضرب! - نتمنى لكم صوماً مقبولاً وإفطاراً شهياً»',
    filePath: '/audio/iftar_cannon.mp3',
    category: 'cannon',
  },
];

export type DownloadedAzanResolver = () => Array<{
  id: string;
  name: string;
  muezzin: string;
  location: string;
  filePath: string;
  isFajrOnly?: boolean;
  durationLabel?: string;
}>;

let downloadedAzanProvider: DownloadedAzanResolver | null = null;

export function registerDownloadedAzanProvider(provider: DownloadedAzanResolver): void {
  downloadedAzanProvider = provider;
}

export function getDownloadedAzanRegistryEntries(): RegistryAzanVoice[] {
  if (!downloadedAzanProvider) return [];
  try {
    return downloadedAzanProvider().map((item) => ({
      id: item.id,
      name: item.name,
      shortName: item.name,
      muezzin: item.muezzin,
      location: item.location,
      filePath: item.filePath,
      isFajrOnly: Boolean(item.isFajrOnly),
      isDownloaded: true,
      durationLabel: item.durationLabel,
    }));
  } catch {
    return [];
  }
}

export function getSelectableAzanVoices(isFajr: boolean = false): RegistryAzanVoice[] {
  const base = isFajr
    ? CORE_AZAN_VOICES.filter(
        (v) => v.isFajrOnly || v.id === 'alafasy' || v.id === 'abdulbasit'
      )
    : CORE_AZAN_VOICES;

  const downloaded = getDownloadedAzanRegistryEntries();
  const seen = new Set(base.map((b) => b.id));
  const merged = [...base];
  for (const dl of downloaded) {
    if (!seen.has(dl.id)) {
      seen.add(dl.id);
      merged.push(dl);
    }
  }
  return merged;
}

export function normalizeAzanVoiceId(
  voiceId: string | undefined | null,
  isFajr: boolean = false
): string {
  const cleaned = String(voiceId || '').trim();
  const downloaded = getDownloadedAzanRegistryEntries();

  if (cleaned && CORE_AZAN_VOICE_IDS.includes(cleaned)) {
    return cleaned;
  }
  if (cleaned && downloaded.some((d) => d.id === cleaned)) {
    return cleaned;
  }

  if (isFajr || cleaned === 'fajr' || cleaned === 'madinah_fajr') {
    return DEFAULT_FAJR_AZAN_ID;
  }
  return DEFAULT_REGULAR_AZAN_ID;
}

export function getAzanVoiceDisplayName(voiceId: string | undefined | null): string {
  const cleaned = String(voiceId || '').trim();
  const downloaded = getDownloadedAzanRegistryEntries().find((d) => d.id === cleaned);
  if (downloaded) return downloaded.name;

  const core = CORE_AZAN_VOICES.find((v) => v.id === cleaned);
  if (core) return core.name;

  const track = NON_AZAN_LOCAL_TRACKS.find((t) => t.id === cleaned);
  if (track) return track.title;

  return CORE_AZAN_VOICES[0].name;
}

export function verifyAudioBufferMagicAndSize(bytes: Uint8Array): {
  valid: boolean;
  reason?: string;
  format?: string;
} {
  if (!bytes || bytes.length < 4096) {
    return {
      valid: false,
      reason: 'حجم الملف الصوتي صغير جداً أو غير مكتمل',
    };
  }
  // ID3v2 tag ("ID3")
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    return { valid: true, format: 'mp3-id3' };
  }
  // Raw MPEG frame sync (0xFF followed by 0xE0..0xFF)
  if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) {
    return { valid: true, format: 'mp3-mpeg' };
  }
  // Ogg container ("OggS")
  if (bytes[0] === 0x4f && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53) {
    return { valid: true, format: 'ogg' };
  }
  // WAV ("RIFF")
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) {
    return { valid: true, format: 'wav' };
  }
  // MP4 / M4A ("....ftyp")
  if (bytes.length > 8 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    return { valid: true, format: 'm4a' };
  }
  // Some MP3 streams have leading null padding before the first MPEG frame
  const scanLimit = Math.min(bytes.length - 2, 1024);
  for (let i = 0; i < scanLimit; i++) {
    if (bytes[i] === 0xff && (bytes[i + 1] & 0xe0) === 0xe0) {
      return { valid: true, format: 'mp3-sync-offset' };
    }
  }
  return {
    valid: false,
    reason: 'تعذر التحقق من صيغة الملف الصوتي بعد التحميل',
  };
}

export function dedupeAudioOptionsById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const unique: T[] = [];
  for (const item of items) {
    if (!item || !item.id || seen.has(item.id)) continue;
    seen.add(item.id);
    unique.push(item);
  }
  return unique;
}

