export type RepeatUnit = 'minutes' | 'hours';

export interface MorningAzkarSettings {
  enabled: boolean;
  startTime: string;
  audioFile: string;
  autoPlaySound: boolean;
  repeatType: 'once' | 'repeat';
  repeatInterval: number;
  repeatUnit: RepeatUnit;
  endTime: string;
  volumePercent?: number;
  notificationOnly?: boolean;
}

export interface EveningAzkarSettings {
  enabled: boolean;
  startTime: string;
  audioFile: string;
  autoPlaySound: boolean;
  repeatType: 'once' | 'repeat';
  repeatInterval: number;
  repeatUnit: RepeatUnit;
  endTime: string;
  volumePercent?: number;
  notificationOnly?: boolean;
}

export interface SalawatSettings {
  enabled: boolean;
  autoAfterFajrIqama?: boolean;
  startTime: string;
  audioFile: string;
  autoPlaySound: boolean;
  repeatType: 'once' | 'repeat';
  repeatInterval: number;
  repeatUnit: RepeatUnit;
  endTime: string;
  volumePercent?: number;
  notificationOnly?: boolean;
}

export interface MusaharatiSettings {
  enabled: boolean;
  time: string;
  audioFile: string;
  onlyInRamadan: boolean;
}

export interface IftarCannonSettings {
  enabled: boolean;
  audioFile: string;
  leadTimeSeconds: number;
}

export interface ImsakReminderSettings {
  enabled: boolean;
  minutesBeforeFajr: number;
}

export interface IftarReminderSettings {
  enabled: boolean;
}

export interface PrePrayerAlertSettings {
  enabled: boolean;
  minutesBeforePrayer: number;
  audioFile: string;
  autoPlaySound: boolean;
}

export interface SunriseAlertSettings {
  enabled: boolean;
  audioFile: string;
  volumePercent: number;
  notificationOnly: boolean;
  offsetMinutes?: number;
}

export interface SunsetAlertSettings {
  enabled: boolean;
  audioFile: string;
  volumePercent: number;
  notificationOnly: boolean;
  offsetMinutes?: number;
}

export interface FridayKahfSettings {
  enabled: boolean;
  time: string;
  audioFile: string;
  volumePercent: number;
  notificationOnly: boolean;
}

export interface FridayGroomingSettings {
  enabled: boolean;
  time: string;
  audioFile: string;
  volumePercent: number;
  notificationOnly: boolean;
}

export interface FridayKahfReadSettings {
  enabled: boolean;
  time: string;
}

export interface SurahMulkSettings {
  enabled: boolean;
  time: string;
  audioFile: string;
  volumePercent: number;
  notificationOnly: boolean;
}

export interface DuhaAlertSettings {
  enabled: boolean;
  fixedTime?: string;
  minutesAfterSunrise: number;
  audioFile: string;
  volumePercent: number;
  notificationOnly: boolean;
}

export interface QiyamReminderSettings {
  firstThirdEnabled: boolean;
  midnightEnabled?: boolean;
  lastThirdEnabled: boolean;
  firstThirdAudio: string;
  midnightAudio?: string;
  lastThirdAudio: string;
  firstThirdVolumePercent?: number;
  midnightVolumePercent?: number;
  lastThirdVolumePercent?: number;
  firstThirdLeadMinutes?: number;
  midnightLeadMinutes?: number;
  lastThirdLeadMinutes?: number;
  firstThirdNotificationOnly?: boolean;
  midnightNotificationOnly?: boolean;
  lastThirdNotificationOnly?: boolean;
  autoPlaySound: boolean;
}

export interface RuqyahReminderSettings {
  enabled: boolean;
  audioFile: string;
}

export interface ComprehensiveRemindersSettings {
  defaultsVersion?: number;
  morningAzkar: MorningAzkarSettings;
  eveningAzkar: EveningAzkarSettings;
  salawat: SalawatSettings;
  musaharati: MusaharatiSettings;
  iftarCannon: IftarCannonSettings;
  imsakReminder: ImsakReminderSettings;
  iftarReminder: IftarReminderSettings;
  prePrayerAlert: PrePrayerAlertSettings;
  sunriseAlert?: SunriseAlertSettings;
  sunsetAlert?: SunsetAlertSettings;
  fridayKahf?: FridayKahfSettings;
  fridayGrooming?: FridayGroomingSettings;
  fridayKahfRead?: FridayKahfReadSettings;
  surahMulk?: SurahMulkSettings;
  duhaAlert?: DuhaAlertSettings;
  qiyam: QiyamReminderSettings;
  ruqyah: RuqyahReminderSettings;
  azkarVolumePercent: number;
  hasCompletedFirstTimeSetup: boolean;
}

export const DEFAULT_REMINDERS_SETTINGS: ComprehensiveRemindersSettings = {
  morningAzkar: {
    enabled: true,
    startTime: '08:00',
    audioFile: 'azkar_sabah_1',
    autoPlaySound: true,
    repeatType: 'once',
    repeatInterval: 30,
    repeatUnit: 'minutes',
    endTime: '10:30',
    volumePercent: 100,
    notificationOnly: false,
  },
  eveningAzkar: {
    enabled: true,
    startTime: '21:00',
    audioFile: 'azkar_massa_1',
    autoPlaySound: true,
    repeatType: 'once',
    repeatInterval: 30,
    repeatUnit: 'minutes',
    endTime: '23:00',
    volumePercent: 100,
    notificationOnly: false,
  },
  salawat: {
    enabled: true,
    autoAfterFajrIqama: false,
    startTime: '00:00',
    audioFile: 'salawat_1',
    autoPlaySound: true,
    repeatType: 'repeat',
    repeatInterval: 15,
    repeatUnit: 'minutes',
    endTime: '23:59',
    volumePercent: 85,
    notificationOnly: false,
  },
  musaharati: {
    enabled: true,
    time: '03:30',
    audioFile: 'musaharati_1',
    onlyInRamadan: true,
  },
  iftarCannon: {
    enabled: true,
    audioFile: 'iftar_cannon_1',
    leadTimeSeconds: 16,
  },
  imsakReminder: {
    enabled: true,
    minutesBeforeFajr: 10,
  },
  iftarReminder: {
    enabled: true,
  },
  prePrayerAlert: {
    enabled: true,
    minutesBeforePrayer: 15,
    audioFile: 'pre_prayer_15m',
    autoPlaySound: true,
  },
  sunriseAlert: {
    enabled: true,
    audioFile: 'sunrise_sunset_tasbih',
    volumePercent: 85,
    notificationOnly: false,
    offsetMinutes: 0,
  },
  sunsetAlert: {
    enabled: true,
    audioFile: 'sunrise_sunset_tasbih',
    volumePercent: 85,
    notificationOnly: false,
    offsetMinutes: 0,
  },
  fridayKahf: {
    enabled: true,
    time: '10:00',
    audioFile: 'kahf_1_3_friday',
    volumePercent: 90,
    notificationOnly: false,
  },
  fridayGrooming: {
    enabled: true,
    time: '10:30',
    audioFile: 'friday_dosari_jumuah',
    volumePercent: 90,
    notificationOnly: false,
  },
  fridayKahfRead: {
    enabled: true,
    time: '11:00',
  },
  surahMulk: {
    enabled: true,
    time: '21:00',
    audioFile: 'surah_mulk_9pm',
    volumePercent: 90,
    notificationOnly: false,
  },
  duhaAlert: {
    enabled: true,
    fixedTime: '10:00',
    minutesAfterSunrise: 20,
    audioFile: 'duha_surah',
    volumePercent: 90,
    notificationOnly: false,
  },
  qiyam: {
    firstThirdEnabled: true,
    midnightEnabled: false,
    lastThirdEnabled: true,
    firstThirdAudio: 'qiyam_first_third',
    midnightAudio: 'qiyam_first_third',
    lastThirdAudio: 'qiyam_last_third',
    firstThirdVolumePercent: 85,
    midnightVolumePercent: 85,
    lastThirdVolumePercent: 90,
    firstThirdLeadMinutes: 0,
    midnightLeadMinutes: 0,
    lastThirdLeadMinutes: 0,
    firstThirdNotificationOnly: false,
    midnightNotificationOnly: false,
    lastThirdNotificationOnly: false,
    autoPlaySound: true,
  },
  ruqyah: {
    enabled: true,
    audioFile: 'ruqyah_shariah',
  },
  azkarVolumePercent: 100,
  hasCompletedFirstTimeSetup: false,
};
