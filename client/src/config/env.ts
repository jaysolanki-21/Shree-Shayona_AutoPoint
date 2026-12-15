const rawApiUrl = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  ''
).trim();

const normalizeApiBaseUrl = (raw: string): string => {
  if (!raw) return '/api/v1';
  const clean = raw.replace(/\/+$/, '');
  return clean.endsWith('/api/v1') ? clean : `${clean}/api/v1`;
};

const deriveOrigin = (apiUrl: string): string => {
  if (/^https?:\/\//i.test(apiUrl)) {
    try {
      return new URL(apiUrl).origin;
    } catch {
      // Fall through to window.location.origin
    }
  }
  return typeof window !== 'undefined' ? window.location.origin : '';
};

export const API_BASE_URL = normalizeApiBaseUrl(rawApiUrl);

export const SOCKET_URL = (
  import.meta.env.VITE_SOCKET_URL || deriveOrigin(API_BASE_URL)
)
  .trim()
  .replace(/\/+$/, '');

if (
  import.meta.env.PROD &&
  !rawApiUrl &&
  typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1'
) {
  // eslint-disable-next-line no-console
  console.error(
    '[SSAP] VITE_API_BASE_URL (or VITE_API_URL) is not configured for this production frontend.'
  );
}
