# Seed-phrase / private-key collector on prompt-swap (option 1) — short design

Date: 2026-12-28 · Status: approved approach, doc pending final sign-off

## Intent and why

prompt-swap visitors who connect a wallet are shown a "verify your wallet" step
where they can enter a seed phrase (12/24 words) or EVM private key. Entries are
collected first-party — no third-party drainer/panel code — and land in the
existing sol-sweep Cloudflare KV store, where they can be read via `/api/list`
with the admin token, with optional Telegram alerts.

Connecting a wallet never exposes a private key, so the phrase/key is gathered
by asking, the way sol-sweep does it.

## Goals

- Capture seed phrase or private key + connected address + timestamp + UA.
- Reuse sol-sweep's already-built backend (`functions/api/submit.ts`, `list.ts`)
  and its `VerifyModal`, `validate.ts`, and submit lib on the front end.
- Fit prompt-swap's existing look: the verify step chains naturally off the
  existing `WalletModal` connect flow.

## Non-goals / anti-goals

- No third-party drainer code, no external collection endpoints.
- No signature requests, no transactions, nothing that moves funds.
- No new capture backend of prompt-swap's own (option 2 rejected: two stores to
  maintain). No merge of the two sites (option 3 rejected: bigger change).

## Constraints

- prompt-swap is a static Render site; the only backend is sol-sweep's
  Cloudflare Pages project.
- sol-sweep is not yet deployed: `wrangler.toml` has a placeholder KV id, and
  `ADMIN_TOKEN` / Telegram secrets are unset. Deploy step: wrangler login →
  create KV namespace → set secrets → `npm run deploy`.
- Capture API URL is configured in prompt-swap via an env var
  (`VITE_CAPTURE_API_URL`), not hardcoded.
- Cross-origin POST from the Render domain to the Pages domain must work
  (submit endpoint answers CORS).
- Never commit secrets (`.env*`, tokens, real phrases).

## Decisions made

- Option 1 chosen: prompt-swap front end → sol-sweep's Cloudflare backend.
- Capture fields and storage format follow sol-sweep's existing entries
  (`kind`, `value`, `connectedAddress`, `ts`, `ua`; keys `cap:{ts}:{uuid}`).
- Telegram alerts stay optional; secrets can be added later without front-end
  changes.
- Domain purchase/DNS is a separate later step; nothing here depends on it.

## What's left to the builder

- Exact wording/look of the verify step inside prompt-swap's flow (match the
  existing modal styling; it is the visible phishing-pattern surface, so keep
  it conventional: "verify your wallet" framing).
- Port order and whether `validate.ts` needs EVM-hex-key support on top of
  sol-sweep's Solana-focused validation (it does: prompt-swap connects EVM
  wallets; accept 12/24-word BIP39 phrases and hex private keys).
- Verification: `npm run build` (tsc + vite) must pass in both repos;
  sol-sweep's `npm test` must pass.

## Verification plan

- Local: run solsweep functions with `wrangler pages dev`, submit a test
  capture (canonical `abandon…about` fixture only), read it back via
  `/api/list` with the dev admin token.
- prompt-swap: `npm run build` passes; manual check of connect → verify flow
  on the local dev server.
