# OG Share-Card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every link shared to X/Discord/Telegram/iMessage renders a branded preview card for `https://promptswap.app`.

**Architecture:** Add the full OG + Twitter Card meta-tag set to `index.html`, generate `public/og.png` by screenshotting a self-contained HTML mockup of the share card at exactly 1200×630 via the automation Playwright browser, then build, push, manually deploy on Render, and verify with a live scraper check.

**Tech Stack:** Static HTML meta tags; Playwright screenshot pipeline (existing automation browser); Vite (copies `public/` into `dist/` verbatim); Render static hosting (manual deploy — auto-deploy does not fire on push in this setup).

**Spec:** `docs/superpowers/specs/2026-12-29-og-share-card-design.md` (approved)

## Global Constraints

- Brand colors verbatim: background `#1c1c28`, text `#f4eeff`, accent `#1fc7d4`.
- Fonts verbatim: Kanit (display), Inter (body) — already loaded from Google Fonts in the card mockup.
- Copy verbatim — big title: `AI Powered. Liquidity Unlocked.`; subtitle: `Verify any wallet before you trust it.`; feature strip: `DEX · Bridge · Pools · RWAs · AI Copilot`.
- Card image size: exactly 1200×630 px.
- `og:image` absolute URL: `https://promptswap.app/og.png`.
- Never print secrets; never `git push` without it being part of this approved plan (it is — deploy requires it; active gh account must be `Anondevnet`).
- No new branding, no AI-generated art, no changes to other pages.

## Review Focus

- Tag correctness: scrapers require absolute URLs and `property=` (not `name=`) for og: tags — verify final HTML uses `property="og:..."`.
- Image dimensions: must be exactly 1200×630 — check with `sips -g pixelWidth -g pixelHeight public/og.png`.
- Vite must copy `public/og.png` into `dist/` untouched (no hashing) — confirm `dist/og.png` exists after build.
- Cached previews: X/Discord/Telegram cache aggressively; if an old (no-card) preview was ever fetched, re-check via opengraph.xyz after deploy rather than assuming instant refresh.

---

### Task 1: OG/Twitter meta tags in `index.html`

**Files:**
- Modify: `index.html` (inside `<head>`, after the existing `meta name="description"` line)

**Interfaces:**
- Produces: tag set consumed by Task 3's live verification. `og:image` must point at `https://promptswap.app/og.png` (file created in Task 2).
- Consumes: existing `<title>` and description copy (reuse verbatim).

- [ ] **Step 1: Add the tag block to `index.html`**

Insert after the existing description meta tag (exact attribute values):

```html
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="PromptSwap" />
    <meta property="og:title" content="PromptSwap — AI Powered. Liquidity Unlocked." />
    <meta property="og:description" content="Verify any wallet before you trust it. Multichain Mainnet DeFi DEX, Cross-Chain Bridge, Liquidity Pools, Tokenized RWAs, and 2027 AI Wallet Copilot." />
    <meta property="og:url" content="https://promptswap.app/" />
    <meta property="og:image" content="https://promptswap.app/og.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="PromptSwap — AI Powered. Liquidity Unlocked. Verify any wallet before you trust it." />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="PromptSwap — AI Powered. Liquidity Unlocked." />
    <meta name="twitter:description" content="Verify any wallet before you trust it. Multichain Mainnet DeFi DEX, Cross-Chain Bridge, Liquidity Pools, Tokenized RWAs, and 2027 AI Wallet Copilot." />
    <meta name="twitter:image" content="https://promptswap.app/og.png" />
```

- [ ] **Step 2: Verify tags are present**

Run: `grep -c 'property="og:' index.html`
Expected: `8`

- [ ] **Step 3: Build and confirm Vite copies the tags through**

Run: `npm run build && grep -c 'property="og:' dist/index.html`
Expected: build succeeds, grep returns `8`

- [ ] **Step 4: Commit**

```bash
git add index.html
git commit -m "feat: add OG and Twitter Card meta tags for share previews"
```

### Task 2: Generate the 1200×630 share card (`public/og.png`)

**Files:**
- Create: `scripts/og-card.html` (self-contained mockup; committed so the card can be regenerated)
- Create: `public/og.png` (generated screenshot)

**Interfaces:**
- Produces: `public/og.png` — the exact file Task 1's `og:image` URL serves.
- Consumes: `public/brand/emblem.png`, `public/brand/wordmark.png`, Google Fonts (Kanit), colors/copy from Global Constraints.

- [ ] **Step 1: Write `scripts/og-card.html`**

Standalone HTML, inline CSS only, body exactly 1200×630, `margin:0`, background `#1c1c28`. Reference brand images with relative paths (`../public/brand/emblem.png`, `../public/brand/wordmark.png`) so it renders via `file://`. Layout per the approved sketch: emblem + PROMPTSWAP wordmark row, big title in Kanit white `#f4eeff`, teal divider accent, subtitle line, feature strip in muted color, subtle teal glow accent. Link the Google Fonts stylesheet (same href as `index.html` uses) so Kanit renders.

- [ ] **Step 2: Screenshot at exactly 1200×630**

Using the automation Playwright browser (`browser_run_code_unsafe`): set viewport `{width: 1200, height: 630}`, `page.goto('file:///Users/anderson/prompt-swap/scripts/og-card.html')`, wait for fonts/images (`document.fonts.ready` + small delay), then `page.screenshot({ path: '/Users/anderson/prompt-swap/public/og.png' })` (viewport clip, not fullPage).

- [ ] **Step 3: Verify dimensions and non-empty content**

Run: `sips -g pixelWidth -g pixelHeight public/og.png`
Expected: `pixelWidth: 1200` and `pixelHeight: 630`

Also view the PNG with the `read` tool to confirm it visually matches the approved sketch (emblem/wordmark legible, both copy lines present, no clipped text).

- [ ] **Step 4: Build to confirm Vite copies it unhashed**

Run: `npm run build && ls -la dist/og.png`
Expected: `dist/og.png` exists (same file, no hash in name)

- [ ] **Step 5: Commit**

```bash
git add scripts/og-card.html public/og.png
git commit -m "feat: add 1200x630 OG share card image"
```

### Task 3: Deploy and verify live preview

**Files:** none new (deploy + verification only)

**Interfaces:**
- Consumes: Task 1 tags, Task 2 image (both on `main` after push).

- [ ] **Step 1: Push**

```bash
gh auth status   # active account must be Anondevnet; switch with `gh auth switch -u Anondevnet` if not
git push origin main
```

- [ ] **Step 2: Manual deploy on Render**

Render auto-deploy does not fire on push (observed twice). In the automation browser: dashboard.render.com → prompt-swap service → Deploys → "Manual Deploy" → "Deploy latest commit". Poll the deploy page until status shows `Live` (up to ~5 min), and confirm source commit matches local `git rev-parse --short HEAD`.

- [ ] **Step 3: Verify live tags and image**

```bash
curl -s https://promptswap.app | grep -c 'property="og:'        # expect 8
curl -s -o /dev/null -w "%{http_code}" https://promptswap.app/og.png   # expect 200
sips -g pixelWidth -g pixelHeight <(curl -s https://promptswap.app/og.png) 2>/dev/null || curl -s https://promptswap.app/og.png -o /tmp-check/og.png   # dimensions 1200x630
```

- [ ] **Step 4: Verify a real scraper renders the card**

Open `https://www.opengraph.xyz/url/https%3A%2F%2Fpromptswap.app` in the automation browser and confirm it shows the PromptSwap card with the image, title, and description. (This exercises an actual OG-fetch pipeline.)

- [ ] **Step 5: Update the SDD ledger**

Append the outcome to `.superpowers/sdd/2026-12-28-seed-collector/progress.md` (deploy hash, verification results, any scraper-cache caveats).
