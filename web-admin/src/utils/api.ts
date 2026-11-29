export const BACKEND_URL: string =
  (import.meta as any).env?.VITE_API_URL || 'http://localhost:3001';

export const ADMIN_API = `${BACKEND_URL}/api/v1/admin`;

export function getAdminAuthHeaders(extra?: HeadersInit): HeadersInit {
  const token =
    typeof window !== 'undefined'
      ? localStorage.getItem('jobflash_admin_token') || ''
      : '';
  return {
    ...(extra as Record<string, string> | undefined),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export function adminFetch(url: string, init: RequestInit = {}): Promise<Response> {
  return fetch(url, {
    ...init,
    headers: getAdminAuthHeaders(init.headers),
  });
}
