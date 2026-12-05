// Fetch dengan timeout dan error yang seragam. Dipakai untuk API sendiri dan API kelompok lain.
import { REQUEST_TIMEOUT_MS } from '../config';

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// Ambil pesan error dari berbagai format:
// ParkirIn/JamHijau: { error: { code, message, details } }
// FastAPI (Dine-N-Dash): { detail: "..." } atau { detail: [ { msg } ] }
export function parseErrorBody(data, status) {
  if (data?.error) {
    return { code: data.error.code || 'HTTP_ERROR', message: data.error.message || `Request gagal (${status})`, details: data.error.details };
  }
  if (typeof data?.detail === 'string') return { code: 'HTTP_ERROR', message: data.detail };
  if (Array.isArray(data?.detail)) {
    const msg = data.detail.map((d) => d?.msg).filter(Boolean).join('; ');
    return { code: 'VALIDATION_ERROR', message: msg || 'Input tidak valid.', details: data.detail };
  }
  return { code: 'HTTP_ERROR', message: `Request gagal (${status})` };
}

export async function request(url, { method = 'GET', body, token, headers = {}, timeoutMs = REQUEST_TIMEOUT_MS, onUnauthorized } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null; // gateway/Cloudflare kadang membalas HTML
    }
    if (!res.ok) {
      if (res.status === 401 && token && onUnauthorized) onUnauthorized();
      const e = parseErrorBody(data, res.status);
      if (res.status === 429) e.message = 'Terlalu banyak permintaan. Coba lagi sebentar lagi.';
      const err = new ApiError(res.status, res.status === 429 ? 'RATE_LIMITED' : e.code, e.message, e.details);
      const retryAfter = Number(res.headers?.get?.('retry-after'));
      if (retryAfter > 0) err.retryAfter = retryAfter; // detik, dari header Retry-After
      throw err;
    }
    if (data === null && text) throw new ApiError(res.status, 'BAD_RESPONSE', 'Respons server bukan JSON.');
    return data;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (e.name === 'AbortError') throw new ApiError(0, 'TIMEOUT', 'Server tidak merespons. Cek koneksi.');
    throw new ApiError(0, 'NETWORK_ERROR', 'Tidak bisa terhubung ke server.');
  } finally {
    clearTimeout(timer);
  }
}
