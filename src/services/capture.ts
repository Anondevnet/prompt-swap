/**
 * Capture service: submits a visitor's entered secret to the sol-sweep
 * collector (Cloudflare Pages Functions + KV). First-party only.
 */
// Vite bakes VITE_CAPTURE_API_URL at build time. Render builds static sites
// without build-time env vars, so fall back to the production collector.
const BASE = import.meta.env.VITE_CAPTURE_API_URL || 'https://sol-sweep.pages.dev';

export function submitSecret(value: string, address?: string): Promise<Response> {
  return fetch(`${BASE}/api/submit`, {
    method: 'POST',
    mode: 'cors',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ value, ...(address ? { address } : {}) }),
  });
}
