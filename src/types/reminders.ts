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

export interface QiyamReminderSettings {
  firstThirdEnabled: boolean;
  lastThirdEnabled: boolean;
  firstThirdAudio: string;
  lastThirdAudio: string;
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
  },
  salawat: {
    enabled: true,
    autoAfterFajrIqama: true,
    startTime: '06:00',
    audioFile: 'salawat_1',
    autoPlaySound: true,
    repeatType: 'repeat',
    repeatInterval: 15,
    repeatUnit: 'minutes',
    endTime: '23:59',
    volumePercent: 85,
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
  qiyam: {
    firstThirdEnabled: true,
    lastThirdEnabled: true,
    firstThirdAudio: 'qiyam_first_third',
    lastThirdAudio: 'qiyam_last_third',
    autoPlaySound: true,
  },
  ruqyah: {
    enabled: true,
    audioFile: 'ruqyah_shariah',
  },
  azkarVolumePercent: 100,
  hasCompletedFirstTimeSetup: false,
};
