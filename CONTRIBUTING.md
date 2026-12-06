# Contributing

## Product

Public stranger name: **HSI Watch**. Visit slug: `hsi-watch`. Live face: `https://ihelpmaybe.github.io/HSI-watch/`.

This board stays **watch-only**. Do not add wallet connect, signing, or a shared always-on API.

## Local

```bash
npm install
npm run dev
```

Production preview:

```bash
npm run build
npm run preview
```

Pages build uses `BASE_PATH=/HSI-watch/ npm run build`. Live publishes from the `gh-pages` branch.

## Docs & teach

- Stranger path lives in `README.md`
- Class kit: `teach/COURSE.md` (+ PPTX, speech, teach-others)
- Keep product docs and commits in plain engineering English

## Dependencies

Exact versions in `package.json` (no floating ranges). Renovate opens non-major PRs; Dependabot covers the security surface. Review before merge — no automerge.
