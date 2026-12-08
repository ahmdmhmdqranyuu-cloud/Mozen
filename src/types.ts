import type { AppLanguage } from './utils/i18n';

export type PrayerKey =
  | 'fajr'
  | 'sunrise'
  | 'duha'
  | 'dhuhr'
  | 'asr'
  | 'maghrib'
  | 'isha';

export type DstMode = 'auto' | 'summer' | 'winter';

export type HighLatitudeRule =
  | 'angle_based'
  | 'one_seventh'
  | 'middle_of_night'
  | 'safe_latitude';

export type PrayerAlertMode =
  | 'full_azan'
  | 'short_tone'
  | 'vibrate_only'
  | 'silent';

export interface CityLocation {
  id: string;
  name: string;
  nameEn?: string;
  country: string;
  countryEn?: string;
  countryCode?: string;
  state?: string;
  stateEn?: string;
  district?: string;
  neighborhood?: string;
  street?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
  recommendedMethod?: string;
  accuracyMeters?: number;
  detectedAt?: string;
  source?: 'offline' | 'gps' | 'saved_gps' | 'osm' | 'manual';
  isSavedLocation?: boolean;
}

export interface PrayerTime {
  key: PrayerKey;
  name: string;
  time: string;
  icon: PrayerKey | string;
  isPassed: boolean;
  isActive: boolean;
  timestamp: Date;
}

export interface PrayerConfig {
  prayerKey: PrayerKey;
  arabicName: string;
  offsetMinutes: number;
  soundEnabled: boolean;
  volumePercent: number;
  preAlertEnabled: boolean;
  preAlertMinutes: number;
  preAlertVoice: string;
  silentDuringPrayer: boolean;
  azanVoice: string;
  alertMode: PrayerAlertMode;
  iqamaEnabled?: boolean;
  iqamaMinutes?: number;
  iqamaVoice: string;
  duaAfterPrayerEnabled: boolean;
  duaAfterVoice?: string;
  didYouPrayEnabled: boolean;
}

export interface QuranBookmark {
  id?: string;
  surah?: number;
  ayah?: number;
  page?: number;
  surahName: string;
  juzNumber?: number;
  date?: string;
}

export type AppSoundSectionKey =
  | 'fajrAzan'
  | 'regularAzan'
  | 'prePrayer'
  | 'azkar'
  | 'tasbihDua'
  | 'quran'
  | 'otherAlerts';

export interface SectionAudioConfig {
  enabled: boolean;
  trackId: string;
  secondaryTrackId?: string;
  volumePercent: number;
}

export type AppSoundPreferences = Record<AppSoundSectionKey, SectionAudioConfig>;

export interface RamadanFastingDayRecord {
  fasted: boolean;
  prayedCongregation: boolean;
  taraweeh: boolean;
  charity: boolean;
  quranRead: boolean;
}

export interface UserProfile {
  name: string;
  city: CityLocation;
  calculationMethod: string;
  asrJuristicMethod: 'standard' | 'hanafi';
  language: AppLanguage;
  dstMode?: DstMode;
  highLatitudeRule?: HighLatitudeRule;
  manualPrayerAdjustments?: Partial<Record<PrayerKey, number>>;
  lastReadSurah: number;
  lastReadAyah: number;
  lastReadPage?: number;
  lastReadSurahName?: string;
  lastReadAyahText?: string;
  totalTasbihCount: number;
  bookmarks: QuranBookmark[];
  pageBookmarks?: QuranBookmark[];
  favoriteDuas: string[];
  azanVoice: string;
  fajrAzanVoice?: string;
  prayerAzanVoices?: Partial<Record<PrayerKey, string>>;
  prayerAzanEnabled?: Partial<Record<PrayerKey, boolean>>;
  prayerConfigs?: Partial<Record<PrayerKey, PrayerConfig>>;
  autoPlayAzan?: boolean;
  soundEnabled?: boolean;
  prePrayerReminderEnabled?: boolean;
  prePrayerReminderMinutes?: number;
  prayerNotificationsEnabled?: boolean;
  morningAzkarReminderEnabled?: boolean;
  eveningAzkarReminderEnabled?: boolean;
  quranReminderEnabled?: boolean;
  ramadanSuhoorReminderEnabled?: boolean;
  ramadanIftarReminderEnabled?: boolean;
  iqamaEnabled?: boolean;
  iqamaSoundEnabled?: boolean;
  iqamaIntervals?: Partial<Record<PrayerKey, number>>;
  iqamaVoice?: string;
  iqamaVoiceManuallySelected?: boolean;
  quranFontSize?: 'normal' | 'large' | 'xlarge' | string;
  quranNightMode?: boolean;
  khatmaGoalDays?: number;
  darkMode?: boolean;
  ramadanFastingTracker?: Record<number, RamadanFastingDayRecord>;
  calculationMethodManuallySelected?: boolean;
  appSounds?: Partial<AppSoundPreferences>;
  prayersToday?: Partial<Record<PrayerKey, boolean>>;
  onboardingCompleted?: boolean;
}
