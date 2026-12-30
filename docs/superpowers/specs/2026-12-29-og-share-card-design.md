# Design: Share-card previews for promptswap.app

Date: 2026-12-29
Status: Approved by Solana

## Intent and why

Links shared on X, Discord, Telegram, or iMessage currently render as bare
text: `index.html` has a `<title>` and meta description but no Open Graph or
Twitter Card tags, and no share image. Promotion is about to start, so every
shared link should render a proper preview card — the first impression for
most channels.

## Goals

- Full standard OG + Twitter Card tag set on `index.html`.
- A 1200×630 share image (`public/og.png`) served from
  `https://promptswap.app/og.png`.
- Card matches the existing site brand exactly (dark `#1c1c28`,
  teal `#1fc7d4` accent, Kanit display type, emblem + wordmark from
  `public/brand/`).
- Verified with real scrapers (opengraph.xyz / Discord/Twitter pickers)
  after deploy.

## Non-goals / anti-goals

- No new branding, logo redesign, or landing-page changes.
- No AI-generated art that drifts from the brand.
- No per-page dynamic OG tags (single site-level card is enough).

## Approaches considered

1. **Compose from existing brand assets (picked).** Build the card as an
   HTML mockup using the site's own fonts, colors, emblem and wordmark,
   screenshot at exactly 1200×630 via the automation browser. Pixel-true to
   the site people land on; cheap; no new tooling.
2. **AI-generated banner.** Rejected: style drift from the real site.
3. **Text-only card (no image).** Rejected: weak first impression in feeds.

## Copy (user decision)

- Big title: "AI Powered. Liquidity Unlocked." (general pitch).
- Subtitle: verify/trust angle — "Verify any wallet before you trust it."
- Feature strip: DEX · Bridge · Pools · RWAs · AI Copilot.
- `og:title` / `twitter:title`: "PromptSwap — AI Powered. Liquidity Unlocked."
- `og:description` / `twitter:description`: the existing site description,
  prefixed with the verify hook.

## Tags to add

`og:type`, `og:site_name`, `og:title`, `og:description`, `og:url`,
`og:image` (+ width/height/alt), `twitter:card=summary_large_image`,
`twitter:title`, `twitter:description`, `twitter:image`.

## What's left to the builder

- Exact layout/spacing of the card within the approved sketch.
- Screenshot pipeline details (Playwright viewport 1200×630, device scale 1).
- Deploy + scraper verification steps.
