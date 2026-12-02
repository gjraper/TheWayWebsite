# 0004 — Image pipeline and asset budget

- **Status:** Accepted
- **Date:** 2026-12

## Context

The old site served full-size JPEGs and a large logo/favicon, loaded fonts from Google Fonts and
icons from the Font Awesome CDN. Most visitors are on phones looking for the service time and
address. Vercel builds should stay simple and fast.

## Decision

- Originals live in `assets-src/images/`. `npm run images` (sharp, `scripts/optimize-images.mjs`)
  generates responsive **AVIF / WebP / JPEG** at 640 / 960 / 1280 / 1600 px (never upscaled), a blurred
  inline placeholder, compressed logo and icon sets, and `src/content/images.generated.json`.
- Generated files are **committed**; Vercel never runs sharp.
- Components reference images **by name** (`<Plate image="stage" />`); `ResponsiveImage` builds
  `<picture>` + `srcset` with intrinsic aspect ratio.
- Fonts self-hosted via `@fontsource-variable`; icons are inline SVG components.
- Budget (ARCHITECTURE §6): JS ≤ 60 KB gzip per page, CSS ≤ 25 KB gzip, largest image at
  640-px AVIF ≤ 80 KB and largest AVIF ≤ 200 KB per photo, Lighthouse Performance ≥ 95. Image file names carry a content hash, so `/images/scenes/*` and Vite's `/assets/*` are cached `immutable`; WebP is skipped for a photo when it isn't smaller than the JPEG, and the logo ships as palette PNG (smaller than WebP).

## Consequences

- Fast, layout-shift-free images; no third-party asset hosts (better privacy and reliability).
- Repo grows by the generated variants (acceptable at this scale).
- Anyone adding a photo must run `npm run images` and commit outputs — documented in
  [CONTENT.md](../CONTENT.md) and enforced by `asset-optimizer` and `qa-verifier`.
