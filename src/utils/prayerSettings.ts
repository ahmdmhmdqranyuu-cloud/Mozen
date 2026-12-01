import { PrayerConfig, PrayerKey, UserProfile } from '../types';

export const ALL_PRAYER_KEYS: PrayerKey[] = [
  'fajr',
  'sunrise',
  'duha',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
];

export const PRAYER_ARABIC_NAMES: Record<PrayerKey, string> = {
  fajr: 'الفجر',
  sunrise: 'الشروق',
  duha: 'صلاة الضحى',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
};

const PRAYER_CONFIGS_STORAGE_KEY = 'moazen_prayer_configs_v1';

export function isObligatoryPrayer(key: PrayerKey): boolean {
  return key !== 'sunrise' && key !== 'duha';
}

export function loadStoredPrayerConfigs(): Partial<Record<PrayerKey, PrayerConfig>> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(PRAYER_CONFIGS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<Record<PrayerKey, PrayerConfig>>) : {};
  } catch {
    return {};
  }
}

export function saveStoredPrayerConfigs(configs: Partial<Record<PrayerKey, PrayerConfig>>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(PRAYER_CONFIGS_STORAGE_KEY, JSON.stringify(configs));
  } catch {
    // ignore storage failure
  }
}

export function getPrayerConfig(user: UserProfile, key: PrayerKey): PrayerConfig {
  const obligatory = isObligatoryPrayer(key);
  const storedMap = loadStoredPrayerConfigs();
  const existing = user.prayerConfigs?.[key] || storedMap[key];

  const defaultVoice =
    key === 'fajr'
      ? user.fajrAzanVoice || 'abdulbasit_fajr'
      : key === 'duha'
      ? 'duha_surah'
      : obligatory
      ? user.azanVoice || 'makkah'
      : 'salawat_1';

  const rawOffset = user.manualPrayerAdjustments?.[key] ?? existing?.offsetMinutes ?? 0;
  const clampedOffset = Math.max(-60, Math.min(60, Math.round(Number(rawOffset) || 0)));
  const explicitEnabled = user.prayerAzanEnabled?.[key];

  if (existing) {
    return {
      prayerKey: key,
      arabicName: PRAYER_ARABIC_NAMES[key],
      offsetMinutes: clampedOffset,
      soundEnabled: existing.soundEnabled,
      volumePercent: Math.max(0, Math.min(100, existing.volumePercent ?? 100)),
      preAlertEnabled: existing.preAlertEnabled ?? obligatory,
      preAlertMinutes: Math.max(1, Math.min(60, existing.preAlertMinutes ?? 15)),
      preAlertVoice: existing.preAlertVoice || 'pre_prayer_15m',
      silentDuringPrayer: Boolean(existing.silentDuringPrayer),
      azanVoice: existing.azanVoice || user.prayerAzanVoices?.[key] || defaultVoice,
      alertMode: existing.alertMode || (obligatory ? 'full_azan' : 'short_tone'),
      iqamaVoice: existing.iqamaVoice || (obligatory ? 'iqama_1' : 'none'),
      duaAfterPrayerEnabled: existing.duaAfterPrayerEnabled ?? obligatory,
      didYouPrayEnabled: existing.didYouPrayEnabled !== false,
    };
  }

  return {
    prayerKey: key,
    arabicName: PRAYER_ARABIC_NAMES[key],
    offsetMinutes: clampedOffset,
    soundEnabled:
      typeof explicitEnabled === 'boolean'
        ? explicitEnabled
        : obligatory || key === 'duha'
        ? user.soundEnabled !== false
        : false,
    volumePercent: 100,
    preAlertEnabled: obligatory ? user.prePrayerReminderEnabled !== false : false,
    preAlertMinutes: user.prePrayerReminderMinutes || 15,
    preAlertVoice: 'pre_prayer_15m',
    silentDuringPrayer: false,
    azanVoice: user.prayerAzanVoices?.[key] || defaultVoice,
    alertMode: obligatory || key === 'duha' ? 'full_azan' : 'short_tone',
    iqamaVoice: obligatory ? user.iqamaVoice || 'iqama_1' : 'none',
    duaAfterPrayerEnabled: obligatory,
    didYouPrayEnabled: true,
  };
}

export function savePrayerConfigToUser(user: UserProfile, config: PrayerConfig): UserProfile {
  const clampedOffset = Math.max(-60, Math.min(60, Math.round(Number(config.offsetMinutes) || 0)));
  const normalized: PrayerConfig = {
    ...config,
    arabicName: PRAYER_ARABIC_NAMES[config.prayerKey],
    offsetMinutes: clampedOffset,
    volumePercent: Math.max(0, Math.min(100, config.volumePercent)),
    preAlertMinutes: Math.max(1, Math.min(60, config.preAlertMinutes)),
  };

  const nextConfigs: Partial<Record<PrayerKey, PrayerConfig>> = {
    ...loadStoredPrayerConfigs(),
    ...(user.prayerConfigs || {}),
    [config.prayerKey]: normalized,
  };

  saveStoredPrayerConfigs(nextConfigs);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('prayerSettingsUpdated', {
        detail: { prayerKey: config.prayerKey, offsetMinutes: clampedOffset },
      })
    );
  }

  return {
    ...user,
    prayerConfigs: nextConfigs,
    manualPrayerAdjustments: {
      ...(user.manualPrayerAdjustments || {}),
      [config.prayerKey]: clampedOffset,
    },
    prayerAzanEnabled: {
      ...(user.prayerAzanEnabled || {}),
      [config.prayerKey]: normalized.soundEnabled,
    },
    prayerAzanVoices: {
      ...(user.prayerAzanVoices || {}),
      [config.prayerKey]: normalized.azanVoice,
    },
  };
}

export function applyPrayerConfigToAllUser(user: UserProfile, template: PrayerConfig): UserProfile {
  const nextConfigs: Partial<Record<PrayerKey, PrayerConfig>> = {
    ...loadStoredPrayerConfigs(),
    ...(user.prayerConfigs || {}),
  };
  const nextOffsets: Partial<Record<PrayerKey, number>> = {
    ...(user.manualPrayerAdjustments || {}),
  };
  const nextEnabled: Partial<Record<PrayerKey, boolean>> = {
    ...(user.prayerAzanEnabled || {}),
  };
  const nextVoices: Partial<Record<PrayerKey, string>> = {
    ...(user.prayerAzanVoices || {}),
  };

  const regularAzanVoices = new Set([
    'makkah',
    'madinah',
    'alaqsa',
    'cairo',
    'alafasy',
    'abdulbasit',
    'hussary',
    'mohamed_rifaat',
    'mustafa_ismail',
    'nasser_alqatami',
  ]);

  ALL_PRAYER_KEYS.forEach((key) => {
    const current = getPrayerConfig(user, key);
    const voice =
      key === 'fajr' && template.prayerKey !== 'fajr' && regularAzanVoices.has(template.azanVoice)
        ? current.azanVoice
        : template.azanVoice;

    const updated: PrayerConfig = {
      ...current,
      soundEnabled: template.soundEnabled,
      volumePercent: Math.max(0, Math.min(100, template.volumePercent)),
      preAlertEnabled: template.preAlertEnabled,
      preAlertMinutes: Math.max(1, Math.min(60, template.preAlertMinutes)),
      preAlertVoice: template.preAlertVoice,
      silentDuringPrayer: template.silentDuringPrayer,
      azanVoice: voice,
      alertMode: template.alertMode,
      iqamaVoice: template.iqamaVoice,
      duaAfterPrayerEnabled: template.duaAfterPrayerEnabled,
      didYouPrayEnabled: template.didYouPrayEnabled !== false,
    };

    nextConfigs[key] = updated;
    nextOffsets[key] = updated.offsetMinutes;
    nextEnabled[key] = updated.soundEnabled;
    nextVoices[key] = updated.azanVoice;
  });

  saveStoredPrayerConfigs(nextConfigs);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('prayerSettingsUpdated', {
        detail: { appliedAll: true },
      })
    );
  }

  return {
    ...user,
    prayerConfigs: nextConfigs,
    manualPrayerAdjustments: nextOffsets,
    prayerAzanEnabled: nextEnabled,
    prayerAzanVoices: nextVoices,
  };
}

export function computeDidYouPrayTriggerMs(
  prayerTimeMs: number,
  iqamaMinutes: number,
  hasIqama: boolean
): number {
  const extraIqama = hasIqama && Number.isFinite(iqamaMinutes) && iqamaMinutes > 0 ? iqamaMinutes : 0;
  return prayerTimeMs + (extraIqama + 5) * 60_000;
}

const DID_YOU_PRAY_AR: Record<PrayerKey, string> = {
  fajr: 'الفجر',
  sunrise: 'الشروق',
  duha: 'الضحى',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
};

const DID_YOU_PRAY_EN: Record<PrayerKey, string> = {
  fajr: 'Fajr',
  sunrise: 'Sunrise',
  duha: 'Duha',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
};

export function formatDidYouPrayMessage(
  prayerKey: PrayerKey,
  language: string
): { title: string; body: string } {
  if (language === 'en') {
    return {
      title: 'Have you prayed?',
      body: `Have you prayed ${DID_YOU_PRAY_EN[prayerKey] || 'this prayer'}?`,
    };
  }
  return {
    title: 'هل صليت؟',
    body: `هل صليت ${DID_YOU_PRAY_AR[prayerKey] || 'الصلاة'}؟`,
  };
}

export function didYouPrayDedupKey(date: Date, prayerKey: PrayerKey): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}_${prayerKey}`;
}
