export function triggerLightHaptic(durationMs: number = 14): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(durationMs);
    }
    const bridge =
      typeof window !== 'undefined'
        ? (window as unknown as {
            AndroidPrayerBridge?: { performLightHaptic?: () => void };
          }).AndroidPrayerBridge
        : undefined;
    if (bridge && typeof bridge.performLightHaptic === 'function') {
      bridge.performLightHaptic();
    }
  } catch {
    // ignore haptic failure
  }
}
