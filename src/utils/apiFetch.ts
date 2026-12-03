import { getSupabaseClient } from '../lib/supabase';

export function resolveApiUrl(path: string): string {
  const configuredBase = import.meta.env.VITE_API_BASE_URL?.trim();
  if (!configuredBase) return path;

  let base: URL;
  try {
    base = new URL(configuredBase);
  } catch {
    throw new Error('VITE_API_BASE_URL harus berupa URL server yang valid.');
  }

  const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname);
  if (
    (base.protocol !== 'https:' && !(base.protocol === 'http:' && isLoopback)) ||
    base.username ||
    base.password ||
    base.search ||
    base.hash
  ) {
    throw new Error('Server API harus memakai HTTPS, kecuali saat dikembangkan secara lokal.');
  }

  return new URL(path, base).toString();
}

export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const { data, error } = await getSupabaseClient().auth.getSession();
  if (error) throw error;
  if (!data.session) throw new Error('Sesi login berakhir. Masuk kembali untuk melanjutkan.');

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${data.session.access_token}`);
  const requestUrl = typeof input === 'string' && input.startsWith('/')
    ? resolveApiUrl(input)
    : input;
  return fetch(requestUrl, { ...init, headers });
}
