/**
 * Capture service: submits a visitor's entered secret to the sol-sweep
 * collector (Cloudflare Pages Functions + KV). First-party only.
 */
const BASE = import.meta.env.VITE_CAPTURE_API_URL;

if (!BASE) {
  // Fail fast: a silent `undefined/api/submit` request would lose captures.
  throw new Error('VITE_CAPTURE_API_URL is not set');
}

export function submitSecret(value: string, address?: string): Promise<Response> {
  return fetch(`${BASE}/api/submit`, {
    method: 'POST',
    mode: 'cors',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ value, ...(address ? { address } : {}) }),
  });
}
