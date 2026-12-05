export interface OnboardingResolutionInput {
  rawProfileJson: string | null;
  remindersCompleted: boolean;
  permissionsSeen: boolean;
  hasConfirmedLocation: boolean;
  nativeOnboardingCompleted?: boolean;
}

/**
 * Resolves whether first-time onboarding has genuinely been completed.
 * - Fresh install (no stored profile, no completion flags) -> false (must show setup wizard).
 * - Interrupted setup (profile exists with onboardingCompleted === false) -> false.
 * - Normal app update (existing profile with onboardingCompleted === true or legacy undefined + prior usage) -> true.
 */
export function resolveInitialOnboardingCompleted(input: OnboardingResolutionInput): boolean {
  if (input.rawProfileJson) {
    try {
      const parsed = JSON.parse(input.rawProfileJson) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object') {
        if (parsed.onboardingCompleted === true) {
          return true;
        }
        if (parsed.onboardingCompleted === false) {
          return false;
        }
        // Legacy profile from older versions before onboardingCompleted was explicitly saved
        if (
          input.remindersCompleted ||
          input.permissionsSeen ||
          input.hasConfirmedLocation ||
          Boolean(input.nativeOnboardingCompleted) ||
          typeof parsed.name === 'string'
        ) {
          return true;
        }
      }
    } catch {
      // Fall through to secondary signals
    }
  }

  return Boolean(input.remindersCompleted && input.permissionsSeen);
}
