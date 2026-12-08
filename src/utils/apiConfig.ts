/**
 * Resolves backend API URLs so requests work both in web dev/prod (relative /api/...)
 * and inside the offline Android APK WebView (where origin is https://appassets.androidplatform.net).
 */

export const API_BASE_STORAGE_KEY = 'moazen_api_base_url';

function normalizeBaseUrl(raw: string | null | undefined): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (!/^https?:\/\/[^/\s]+/i.test(trimmed)) return '';
  return trimmed.replace(/\/+$/, '');
}

export function isRunningInAndroidWebView(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.location.hostname === 'appassets.androidplatform.net';
  } catch {
    return false;
  }
}

export function getApiBaseUrl(): string {
  if (typeof localStorage !== 'undefined') {
    try {
      const stored = normalizeBaseUrl(localStorage.getItem(API_BASE_STORAGE_KEY));
      if (stored) return stored;
    } catch {
      // ignore storage errors
    }
  }
  if (typeof window !== 'undefined') {
    const injected = normalizeBaseUrl(
      (window as unknown as { __MOAZEN_API_BASE__?: string }).__MOAZEN_API_BASE__
    );
    if (injected) return injected;
  }
  const envObj = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const envBase = normalizeBaseUrl(envObj?.VITE_API_BASE_URL);
  if (envBase) return envBase;
  return '';
}

export function setApiBaseUrl(url: string): string {
  const normalized = normalizeBaseUrl(url);
  if (typeof localStorage !== 'undefined') {
    try {
      if (normalized) {
        localStorage.setItem(API_BASE_STORAGE_KEY, normalized);
      } else {
        localStorage.removeItem(API_BASE_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('moazenApiBaseUpdated', { detail: { baseUrl: normalized } }));
  }
  return normalized;
}

export function getApiBaseConfigInfo(): {
  baseUrl: string;
  source: 'storage' | 'window' | 'env' | 'relative';
  isStandaloneApk: boolean;
  isConfiguredForExternalApk: boolean;
} {
  const isStandaloneApk = isRunningInAndroidWebView();
  if (typeof localStorage !== 'undefined') {
    try {
      const stored = normalizeBaseUrl(localStorage.getItem(API_BASE_STORAGE_KEY));
      if (stored) {
        return {
          baseUrl: stored,
          source: 'storage',
          isStandaloneApk,
          isConfiguredForExternalApk: true,
        };
      }
    } catch {
      // ignore
    }
  }
  if (typeof window !== 'undefined') {
    const injected = normalizeBaseUrl(
      (window as unknown as { __MOAZEN_API_BASE__?: string }).__MOAZEN_API_BASE__
    );
    if (injected) {
      return {
        baseUrl: injected,
        source: 'window',
        isStandaloneApk,
        isConfiguredForExternalApk: true,
      };
    }
  }
  const envObj = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const envBase = normalizeBaseUrl(envObj?.VITE_API_BASE_URL);
  if (envBase) {
    return {
      baseUrl: envBase,
      source: 'env',
      isStandaloneApk,
      isConfiguredForExternalApk: true,
    };
  }
  return {
    baseUrl: '',
    source: 'relative',
    isStandaloneApk,
    isConfiguredForExternalApk: !isStandaloneApk,
  };
}

export function isApiServerAvailable(): boolean {
  const info = getApiBaseConfigInfo();
  return !info.isStandaloneApk || info.isConfiguredForExternalApk;
}

export function resolveApiUrl(path: string): string {
  if (!path) return path;
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const base = getApiBaseUrl();
  if (!base) return normalizedPath;
  return `${base}${normalizedPath}`;
}
