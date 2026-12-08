import { PrayerConfig, PrayerKey, UserProfile } from '../types';
import { DEFAULT_IQAMA_VOICE_ID } from './audioRegistry';

export const ALL_PRAYER_KEYS: PrayerKey[] = [
  'fajr',
  'sunrise',
  'duha',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
];

export const OBLIGATORY_PRAYER_KEYS: PrayerKey[] = [
  'fajr',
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

export type EditablePrayerField =
  | 'offsetMinutes'
  | 'soundEnabled'
  | 'volumePercent'
  | 'preAlertEnabled'
  | 'preAlertMinutes'
  | 'preAlertVoice'
  | 'silentDuringPrayer'
  | 'azanVoice'
  | 'alertMode'
  | 'iqamaEnabled'
  | 'iqamaMinutes'
  | 'iqamaVoice'
  | 'duaAfterPrayerEnabled'
  | 'duaAfterVoice'
  | 'didYouPrayEnabled';

export const EDITABLE_PRAYER_FIELDS: EditablePrayerField[] = [
  'offsetMinutes',
  'soundEnabled',
  'volumePercent',
  'preAlertEnabled',
  'preAlertMinutes',
  'preAlertVoice',
  'silentDuringPrayer',
  'azanVoice',
  'alertMode',
  'iqamaEnabled',
  'iqamaMinutes',
  'iqamaVoice',
  'duaAfterPrayerEnabled',
  'duaAfterVoice',
  'didYouPrayEnabled',
];

export function isObligatoryPrayer(key: PrayerKey): boolean {
  return key !== 'sunrise' && key !== 'duha';
}

export function defaultIqamaMinutesForPrayer(key: PrayerKey): number {
  if (!isObligatoryPrayer(key)) return 0;
  return key === 'maghrib' ? 7 : 15;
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
      ? user.azanVoice || 'abdulbasit'
      : 'salawat_1';

  const rawOffset = user.manualPrayerAdjustments?.[key] ?? existing?.offsetMinutes ?? 0;
  const clampedOffset = Math.max(-60, Math.min(60, Math.round(Number(rawOffset) || 0)));
  const explicitEnabled = user.prayerAzanEnabled?.[key];
  const defaultIqamaMins = defaultIqamaMinutesForPrayer(key);
  const resolvedIqamaMinutes = obligatory
    ? Math.max(
        1,
        Math.min(
          60,
          Math.round(Number(existing?.iqamaMinutes ?? user.iqamaIntervals?.[key] ?? defaultIqamaMins))
        )
      )
    : 0;

  if (existing) {
    const rawIqamaVoice = existing.iqamaVoice;
    const resolvedIqamaEnabled =
      typeof existing.iqamaEnabled === 'boolean'
        ? existing.iqamaEnabled
        : obligatory
        ? user.iqamaEnabled !== false && rawIqamaVoice !== 'none'
        : false;
    const resolvedIqamaVoice =
      rawIqamaVoice && rawIqamaVoice !== 'none'
        ? rawIqamaVoice
        : obligatory
        ? user.iqamaVoice && user.iqamaVoice !== 'none'
          ? user.iqamaVoice
          : DEFAULT_IQAMA_VOICE_ID
        : 'none';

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
      iqamaEnabled: resolvedIqamaEnabled,
      iqamaMinutes: resolvedIqamaMinutes,
      iqamaVoice: resolvedIqamaVoice,
      duaAfterPrayerEnabled: existing.duaAfterPrayerEnabled ?? obligatory,
      duaAfterVoice: existing.duaAfterVoice || 'dua_after_azan',
      didYouPrayEnabled: existing.didYouPrayEnabled !== false,
    };
  }

  const fallbackIqamaVoice = obligatory
    ? user.iqamaVoice && user.iqamaVoice !== 'none'
      ? user.iqamaVoice
      : DEFAULT_IQAMA_VOICE_ID
    : 'none';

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
    iqamaEnabled: obligatory ? user.iqamaEnabled !== false && user.iqamaVoice !== 'none' : false,
    iqamaMinutes: resolvedIqamaMinutes,
    iqamaVoice: fallbackIqamaVoice,
    duaAfterPrayerEnabled: obligatory,
    duaAfterVoice: 'dua_after_azan',
    didYouPrayEnabled: true,
  };
}

export function normalizePrayerConfig(config: PrayerConfig): PrayerConfig {
  const obligatory = isObligatoryPrayer(config.prayerKey);
  const clampedOffset = Math.max(-60, Math.min(60, Math.round(Number(config.offsetMinutes) || 0)));
  const defaultIqamaMins = defaultIqamaMinutesForPrayer(config.prayerKey);
  const clampedIqamaMins = obligatory
    ? Math.max(1, Math.min(60, Math.round(Number(config.iqamaMinutes ?? defaultIqamaMins))))
    : 0;
  const resolvedIqamaEnabled =
    typeof config.iqamaEnabled === 'boolean'
      ? config.iqamaEnabled
      : obligatory
      ? config.iqamaVoice !== 'none'
      : false;
  const resolvedIqamaVoice =
    config.iqamaVoice && config.iqamaVoice !== 'none'
      ? config.iqamaVoice
      : obligatory
      ? DEFAULT_IQAMA_VOICE_ID
      : 'none';

  return {
    ...config,
    arabicName: PRAYER_ARABIC_NAMES[config.prayerKey],
    offsetMinutes: clampedOffset,
    volumePercent: Math.max(0, Math.min(100, Math.round(Number(config.volumePercent) || 0))),
    preAlertMinutes: Math.max(1, Math.min(60, Math.round(Number(config.preAlertMinutes) || 15))),
    iqamaEnabled: resolvedIqamaEnabled,
    iqamaMinutes: clampedIqamaMins,
    iqamaVoice: resolvedIqamaVoice,
    duaAfterVoice: config.duaAfterVoice || 'dua_after_azan',
    didYouPrayEnabled: config.didYouPrayEnabled !== false,
  };
}

export function computeModifiedPrayerFields(
  baseline: PrayerConfig,
  draft: PrayerConfig
): EditablePrayerField[] {
  const normBase = normalizePrayerConfig(baseline);
  const normDraft = normalizePrayerConfig(draft);
  return EDITABLE_PRAYER_FIELDS.filter((field) => normBase[field] !== normDraft[field]);
}

export function buildPrayerConfigDraftsMap(
  user: UserProfile,
  keys: PrayerKey[] = ALL_PRAYER_KEYS
): Record<PrayerKey, PrayerConfig> {
  const result = {} as Record<PrayerKey, PrayerConfig>;
  keys.forEach((key) => {
    result[key] = getPrayerConfig(user, key);
  });
  return result;
}

export function hasAnyPrayerDraftChanges(
  baselines: Partial<Record<PrayerKey, PrayerConfig>>,
  drafts: Partial<Record<PrayerKey, PrayerConfig>>,
  keys: PrayerKey[] = OBLIGATORY_PRAYER_KEYS
): boolean {
  return keys.some((key) => {
    const b = baselines[key];
    const d = drafts[key];
    if (!b || !d) return false;
    return computeModifiedPrayerFields(b, d).length > 0;
  });
}

export function commitPrayerDraftChanges(
  user: UserProfile,
  baselines: Partial<Record<PrayerKey, PrayerConfig>>,
  drafts: Partial<Record<PrayerKey, PrayerConfig>>,
  mode: 'all_modified_only' | 'current_only',
  activePrayerKey: PrayerKey,
  targetKeys: PrayerKey[] = OBLIGATORY_PRAYER_KEYS
): UserProfile {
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
  const nextIqamaIntervals: Partial<Record<PrayerKey, number>> = {
    ...(user.iqamaIntervals || {}),
  };

  if (mode === 'all_modified_only') {
    const modifiedPatch: Partial<PrayerConfig> = {};
    // Collect modified fields across non-active edited tabs first, then active tab overrides on conflict
    const orderedKeys = [
      ...targetKeys.filter((k) => k !== activePrayerKey),
      activePrayerKey,
    ];
    orderedKeys.forEach((k) => {
      const baseCfg = baselines[k] || getPrayerConfig(user, k);
      const draftCfg = drafts[k];
      if (!draftCfg) return;
      const changed = computeModifiedPrayerFields(baseCfg, draftCfg);
      const normDraft = normalizePrayerConfig(draftCfg);
      changed.forEach((field) => {
        (modifiedPatch as Record<string, unknown>)[field] = normDraft[field];
      });
    });

    targetKeys.forEach((k) => {
      const baseCfg = baselines[k] || getPrayerConfig(user, k);
      const merged = normalizePrayerConfig({
        ...baseCfg,
        ...modifiedPatch,
        prayerKey: k,
        arabicName: PRAYER_ARABIC_NAMES[k],
      });
      nextConfigs[k] = merged;
      nextOffsets[k] = merged.offsetMinutes;
      nextEnabled[k] = merged.soundEnabled;
      nextVoices[k] = merged.azanVoice;
      if (isObligatoryPrayer(k) && typeof merged.iqamaMinutes === 'number') {
        nextIqamaIntervals[k] = merged.iqamaMinutes;
      }
    });
  } else {
    targetKeys.forEach((k) => {
      const baseCfg = baselines[k] || getPrayerConfig(user, k);
      const draftCfg = drafts[k];
      if (!draftCfg) return;
      const changed = computeModifiedPrayerFields(baseCfg, draftCfg);
      if (changed.length === 0 && k !== activePrayerKey) return;
      const committed = normalizePrayerConfig({
        ...draftCfg,
        prayerKey: k,
        arabicName: PRAYER_ARABIC_NAMES[k],
      });
      nextConfigs[k] = committed;
      nextOffsets[k] = committed.offsetMinutes;
      nextEnabled[k] = committed.soundEnabled;
      nextVoices[k] = committed.azanVoice;
      if (isObligatoryPrayer(k) && typeof committed.iqamaMinutes === 'number') {
        nextIqamaIntervals[k] = committed.iqamaMinutes;
      }
    });
  }

  saveStoredPrayerConfigs(nextConfigs);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('prayerSettingsUpdated', {
        detail: { mode, prayerKey: activePrayerKey },
      })
    );
  }

  const iqamaVoiceModified = targetKeys.some((k) => {
    const baseCfg = baselines[k];
    const draftCfg = drafts[k];
    if (!baseCfg || !draftCfg) return false;
    return computeModifiedPrayerFields(baseCfg, draftCfg).includes('iqamaVoice');
  });

  return {
    ...user,
    prayerConfigs: nextConfigs,
    manualPrayerAdjustments: nextOffsets,
    prayerAzanEnabled: nextEnabled,
    prayerAzanVoices: nextVoices,
    iqamaIntervals: nextIqamaIntervals,
    iqamaVoiceManuallySelected:
      iqamaVoiceModified || Boolean(user.iqamaVoiceManuallySelected),
  };
}

export function savePrayerConfigToUser(user: UserProfile, config: PrayerConfig): UserProfile {
  const normalized = normalizePrayerConfig(config);

  const nextConfigs: Partial<Record<PrayerKey, PrayerConfig>> = {
    ...loadStoredPrayerConfigs(),
    ...(user.prayerConfigs || {}),
    [config.prayerKey]: normalized,
  };

  const nextIqamaIntervals: Partial<Record<PrayerKey, number>> = {
    ...(user.iqamaIntervals || {}),
  };
  if (isObligatoryPrayer(config.prayerKey) && typeof normalized.iqamaMinutes === 'number') {
    nextIqamaIntervals[config.prayerKey] = normalized.iqamaMinutes;
  }

  saveStoredPrayerConfigs(nextConfigs);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('prayerSettingsUpdated', {
        detail: { prayerKey: config.prayerKey, offsetMinutes: normalized.offsetMinutes },
      })
    );
  }

  return {
    ...user,
    prayerConfigs: nextConfigs,
    manualPrayerAdjustments: {
      ...(user.manualPrayerAdjustments || {}),
      [config.prayerKey]: normalized.offsetMinutes,
    },
    prayerAzanEnabled: {
      ...(user.prayerAzanEnabled || {}),
      [config.prayerKey]: normalized.soundEnabled,
    },
    prayerAzanVoices: {
      ...(user.prayerAzanVoices || {}),
      [config.prayerKey]: normalized.azanVoice,
    },
    iqamaIntervals: nextIqamaIntervals,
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
  const nextIqamaIntervals: Partial<Record<PrayerKey, number>> = {
    ...(user.iqamaIntervals || {}),
  };

  const fajrOnlyAzanVoices = new Set(['abdulbasit_fajr', 'toubar_fajr']);

  ALL_PRAYER_KEYS.forEach((key) => {
    const current = getPrayerConfig(user, key);
    const isRegularVoice = Boolean(template.azanVoice && !fajrOnlyAzanVoices.has(template.azanVoice));
    const voice =
      key === 'fajr' && template.prayerKey !== 'fajr' && isRegularVoice
        ? current.azanVoice
        : template.azanVoice;

    const updated = normalizePrayerConfig({
      ...current,
      soundEnabled: template.soundEnabled,
      volumePercent: Math.max(0, Math.min(100, template.volumePercent)),
      preAlertEnabled: template.preAlertEnabled,
      preAlertMinutes: Math.max(1, Math.min(60, template.preAlertMinutes)),
      preAlertVoice: template.preAlertVoice,
      silentDuringPrayer: template.silentDuringPrayer,
      azanVoice: voice,
      alertMode: template.alertMode,
      iqamaEnabled: isObligatoryPrayer(key) ? template.iqamaEnabled : false,
      iqamaMinutes: isObligatoryPrayer(key) ? template.iqamaMinutes : 0,
      iqamaVoice: template.iqamaVoice,
      duaAfterPrayerEnabled: template.duaAfterPrayerEnabled,
      duaAfterVoice: template.duaAfterVoice || 'dua_after_azan',
      didYouPrayEnabled: template.didYouPrayEnabled !== false,
    });

    nextConfigs[key] = updated;
    nextOffsets[key] = updated.offsetMinutes;
    nextEnabled[key] = updated.soundEnabled;
    nextVoices[key] = updated.azanVoice;
    if (isObligatoryPrayer(key) && typeof updated.iqamaMinutes === 'number') {
      nextIqamaIntervals[key] = updated.iqamaMinutes;
    }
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
    iqamaIntervals: nextIqamaIntervals,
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
