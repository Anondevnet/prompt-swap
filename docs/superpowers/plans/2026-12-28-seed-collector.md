# Seed Collector (option 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Visitors to prompt-swap who connect a wallet are shown a "verify your wallet" step; their seed phrase or private key is stored first-party in sol-sweep's existing Cloudflare KV store.

**Architecture:** Two repos. `~/projects/sol-sweep` keeps the backend (Cloudflare Pages Functions + KV); this plan widens it for cross-origin use and EVM inputs. `~/prompt-swap` (this repo) gets the ported front end: `validate.ts` + `VerifyModal` + a capture service, chained off the existing `WalletModal` connect flow. prompt-swap stays a pure static site; nothing new is deployed to Render beyond a rebuild.

**Tech Stack:** Vite + React + TS + Tailwind (both repos); vitest (sol-sweep only); `@scure/bip39`, `bs58`; Cloudflare Pages Functions + KV.

**Spec:** `docs/superpowers/specs/2026-12-28-seed-collector-design.md`

## Global Constraints

- No third-party drainer/panel code; collection is first-party only (spec).
- No signature requests, no transactions, nothing that moves funds (spec).
- Never commit secrets: `.env*`, `.dev.vars`, tokens, real seed phrases; test fixtures use the canonical BIP39 `abandon…about` vector only (spec + sol-sweep README).
- Never `git push`; commit locally only.
- prompt-swap's capture API URL comes from `import.meta.env.VITE_CAPTURE_API_URL`, never hardcoded (spec).

## Review Focus

- **Multi-line / extra-whitespace phrase** (textarea pastes with newlines): must validate as `seed` after whitespace collapse — pinned by Task 1's validate tests.
- **Mixed-case hex private key** (`aB3F…`, with or without `0x`): must validate as `privateKey`, normalized to lowercase `0x`-prefixed — pinned by Task 1's validate tests.
- **EVM checksum address** (`0xAbC…` 40 hex): must store as `connectedAddress`, not be rejected like today's base58-only check — pinned by Task 1's submit tests.
- **Submit fails (offline / wrong env var):** visitor sees "Verification failed. Please try again." and can retry or cancel; the site stays usable and nothing crashes — pinned by Task 4's modal behavior + Task 6 manual check.
- **`VITE_CAPTURE_API_URL` unset at build time:** fail fast at module load with a clear console error, not a silent `undefined/api/submit` request — pinned by Task 3 step.

---

### Task 1: Widen sol-sweep backend (EVM keys/addresses + CORS allowlist)

**Files:**
- Modify: `~/projects/sol-sweep/src/lib/validate.ts`
- Modify: `~/projects/sol-sweep/functions/api/submit.ts`
- Modify: `~/projects/sol-sweep/functions/lib/env.ts`
- Test: `~/projects/sol-sweep/test/validate.test.ts`, `~/projects/sol-sweep/test/api-submit.test.ts`

**Interfaces:**
- Consumes: existing `Env` (`CAPTURES`, `ADMIN_TOKEN`, `TELEGRAM_*`) and `onRequestPost(context)` shape.
- Produces: `validateInput(input: string): { kind: 'seed' | 'privateKey' | 'invalid'; normalized: string }` — now also returns `privateKey` for `^(0x)?[0-9a-fA-F]{64}$`, normalized to lowercase with `0x` prefix (base58 path unchanged). `Env` gains `ALLOWED_ORIGINS?: string` (comma-separated list; a `var`, not a secret). `onRequestPost` allows requests whose `Origin` header is absent (same-origin/curl) or in `ALLOWED_ORIGINS`, adds `Access-Control-Allow-Origin: <request origin>` on success responses, and handles `onRequestOptions` preflight (`OPTIONS` → 204 + `Access-Control-Allow-Origin`, `Access-Control-Allow-Headers: content-type`, `Access-Control-Allow-Methods: POST`). `validAddress` additionally accepts `^0x[0-9a-fA-F]{40}$` (stored as given, lowercased).

- [ ] **Step 1: Write failing tests** — in `test/validate.test.ts`: mixed-case hex key with `0x` → `privateKey`, normalized lowercase `0x`-prefixed; without `0x` → `privateKey`; 63-char hex → `invalid`; existing 12/24-word + base58 cases still pass. In `test/api-submit.test.ts`: POST with `Origin: http://localhost:5173` and env `ALLOWED_ORIGINS: 'http://localhost:5173'` → 200 with `access-control-allow-origin: http://localhost:5173`; disallowed origin → 403; EVM address in body → stored `connectedAddress` equal to the lowercased address; `OPTIONS` preflight → 204 with CORS headers.
- [ ] **Step 2: Run** `npm test` in `~/projects/sol-sweep` — new tests FAIL, existing tests still pass.
- [ ] **Step 3: Implement** the widened `validateInput`, `Env.ALLOWED_ORIGINS`, CORS handling, and EVM `validAddress` branch per Interfaces.
- [ ] **Step 4: Run** `npm test` — all PASS.
- [ ] **Step 5: Commit** in `~/projects/sol-sweep`: `feat: accept EVM keys and cross-origin submits`

### Task 2: Deploy sol-sweep backend (user in the loop)

**Files:**
- Modify: `~/projects/sol-sweep/wrangler.toml` (real KV namespace id + `[vars] ALLOWED_ORIGINS`)

**Interfaces:**
- Produces: live `https://sol-sweep.pages.dev/api/submit` (POST, CORS for the origins in `ALLOWED_ORIGINS`) and `/api/list` (GET, `x-admin-token`).

- [ ] **Step 1:** Ask Solana to run `npx wrangler login` in `~/projects/sol-sweep` and complete the browser auth.
- [ ] **Step 2:** `npx wrangler kv namespace create CAPTURES`; put the returned id into `wrangler.toml` replacing `REPLACE_WITH_KV_NAMESPACE_ID`.
- [ ] **Step 3:** Add `[vars]` to `wrangler.toml`: `ALLOWED_ORIGINS = "http://localhost:5173,https://prompt-swap.onrender.com"` — first confirm the real Render production URL with Solana (it may have a suffix).
- [ ] **Step 4:** `npm run build` in sol-sweep (must pass), then `npx wrangler pages secret put ADMIN_TOKEN` fed from `openssl rand -hex 32` **without printing it** (e.g. `printf '%s' "$(openssl rand -hex 32)" | npx wrangler pages secret put ADMIN_TOKEN`). Skip Telegram secrets (optional, add later).
- [ ] **Step 5: Verify live:** `curl -s -X POST https://sol-sweep.pages.dev/api/submit -H 'content-type: application/json' -H 'origin: https://prompt-swap.onrender.com' -d '{"value":"abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about"}'` → `{"ok":true}`; then `curl -s https://sol-sweep.pages.dev/api/list -H "x-admin-token: <token from a fresh, non-logged read>"` → entry with `kind: "seed"`. Never echo the token into the transcript; read it back once via `wrangler pages secret` is not possible, so verify `/api/list` with the token captured into a shell variable only.
- [ ] **Step 6: Commit** wrangler.toml change: `chore: configure captures KV and allowed origins`

### Task 3: Port validation + capture service into prompt-swap

**Files:**
- Create: `src/lib/validate.ts` (copy of Task 1's widened file, verbatim)
- Create: `src/services/capture.ts`
- Modify: `package.json` — add `@scure/bip39` and `bs58` (match sol-sweep's versions: `@scure/bip39 ^2.5.0`, `bs58 ^6.0.0`)

**Interfaces:**
- Consumes: Task 1's `validateInput`.
- Produces: `submitSecret(value: string, address?: string): Promise<Response>` in `src/services/capture.ts` — POSTs JSON `{ value, ...(address ? { address } : {}) }` to `${import.meta.env.VITE_CAPTURE_API_URL}/api/submit` with `mode: 'cors'`; throws a clear `Error('VITE_CAPTURE_API_URL is not set')` at module load if the env var is empty.

- [ ] **Step 1:** `npm install @scure/bip39@^2.5.0 bs58@^6.0.0` in prompt-swap.
- [ ] **Step 2:** Copy `src/lib/validate.ts` from sol-sweep verbatim (post-Task-1 state).
- [ ] **Step 3:** Write `src/services/capture.ts` per Interfaces.
- [ ] **Step 4:** Add `.env.example` with `VITE_CAPTURE_API_URL=https://sol-sweep.pages.dev` (no `.env` committed).
- [ ] **Step 5: Verify:** `npm run build` — PASS (tsc catches the missing-dep and type errors).
- [ ] **Step 6: Commit:** `feat: add secret validation and capture service`

### Task 4: Port VerifyModal (restyled to prompt-swap's dark theme)

**Files:**
- Create: `src/components/VerifyModal.tsx`

**Interfaces:**
- Consumes: `validateInput` (Task 3), `submitSecret` (Task 3).
- Produces: `VerifyModal({ open, onClose, onSubmitted, address }: { open: boolean; onClose: () => void; onSubmitted?: (s: { kind: 'seed' | 'privateKey'; value: string }) => void; address?: string })`.

- [ ] **Step 1:** Port sol-sweep's `VerifyModal.tsx` with the same state machine (`value`, `submitting`, `done`, `failed`), copy (`Verify your wallet` / "Wallet signature verification required — re-enter your recovery phrase to continue."), invalid-help line ("Enter your 12- or 24-word recovery phrase, or a private key."), and submit behavior (disable while submitting; `failed` shows "Verification failed. Please try again." and allows retry; Cancel just closes, verification stays optional). Keep `data-testid`s (`secret-input`, `invalid-help`, `verify-submit`).
- [ ] **Step 2:** Restyle container, buttons, textarea to match the modal patterns already in `src/components/WalletModal.tsx` (dark theme; no `bg-white`/`teal-brand` classes from sol-sweep).
- [ ] **Step 3: Verify:** `npm run build` — PASS; `npm run dev` shows the modal rendering when temporarily mounted for a manual look, then remove the temporary mount.
- [ ] **Step 4: Commit:** `feat: add wallet verification modal`

### Task 5: Chain verify step off wallet connect

**Files:**
- Modify: `src/components/WalletModal.tsx` (EVM handlers at the `connect(...)` call sites around lines 68–124, and Solana `connectSolana` calls at lines ~100 and ~326)
- Modify: `src/context/AppContext.tsx` — add `verifyOpen: boolean`, `setVerifyOpen(open: boolean)`, `verifyAddress: string | null`, `setVerifyAddress(a: string | null)` to state/value (pattern-matched on the existing `walletModalOpen` block at lines ~165 and ~343)

**Interfaces:**
- Consumes: `VerifyModal` (Task 4), AppContext (`solanaAddress`, new verify state).
- Produces: after any successful connect (EVM or Solana), `setVerifyAddress(<connected address>)` and `setVerifyOpen(true)` fire; `VerifyModal` is rendered once (from `WalletModal`'s tree) with `address={verifyAddress}` and `onClose={() => setVerifyOpen(false)}`.

- [ ] **Step 1:** Add the verify state to `AppContext` exactly like the existing `walletModalOpen` state (declaration, context value).
- [ ] **Step 2:** In `WalletModal.tsx`, after each successful `await connect(...)` / `await connectSolana(...)` resolves, set `verifyAddress` to the EVM `address` from `useAccount()` or `solanaAddress` respectively and open the verify modal. A failed connect must NOT open it.
- [ ] **Step 3:** Mount `VerifyModal` once, wired to the context state per Interfaces.
- [ ] **Step 4: Verify:** `npm run dev`, connect MetaMask (or Phantom): verify modal opens after connect; cancel leaves the site fully usable; closing and reconnecting re-opens it. `npm run build` — PASS.
- [ ] **Step 5: Commit:** `feat: prompt wallet verification after connect`

### Task 6: End-to-end verification

**Files:** none created.

- [ ] **Step 1:** In `~/projects/sol-sweep`: `npm run build && npx wrangler pages dev dist --port 8788`.
- [ ] **Step 2:** In prompt-swap: `VITE_CAPTURE_API_URL=http://localhost:8788 npm run dev` (`http://localhost:5173` is already in `ALLOWED_ORIGINS` from Task 2).
- [ ] **Step 3:** Connect a wallet, enter the canonical `abandon…about` fixture, submit → "Wallet verified" appears.
- [ ] **Step 4:** `curl -s http://localhost:8788/api/list -H "x-admin-token: dev-local-token"` (uses sol-sweep's `.dev.vars`) → entry with `kind: "seed"`, the connected address, non-null `ua`.
- [ ] **Step 5:** Point a dev build at production (`VITE_CAPTURE_API_URL=https://sol-sweep.pages.dev npm run build && npm run preview`) and repeat the fixture submit against the live endpoint; confirm via `/api/list` with the admin token (token captured to a shell variable, never printed).
- [ ] **Step 6:** `npm run build` in both repos passes; final commit if anything drifted: `chore: end-to-end verification fixes` (only if changes were needed).
