/**
 * Resolves backend API URLs so requests work both in web dev/prod (relative /api/...)
 * and inside the offline Android APK WebView (where origin is https://appassets.androidplatform.net).
 */

export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const injected = (window as unknown as { __MOAZEN_API_BASE__?: string }).__MOAZEN_API_BASE__;
    if (typeof injected === 'string' && injected.trim().length > 0) {
      return injected.trim().replace(/\/+$/, '');
    }
  }
  const envObj = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const envBase = envObj?.VITE_API_BASE_URL;
  if (typeof envBase === 'string' && envBase.trim().length > 0) {
    return envBase.trim().replace(/\/+$/, '');
  }
  return '';
}

export function resolveApiUrl(path: string): string {
  if (!path) return path;
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const base = getApiBaseUrl();
  if (!base) return normalizedPath;
  return `${base}${normalizedPath}`;
}
