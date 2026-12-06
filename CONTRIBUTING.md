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

Hub Pages build uses `BASE_PATH=/HSI-watch/ npm run build`, then publish `dist` to the hub path (or the repo Pages workflow).

## Docs & teach

- Stranger path lives in `README.md`
- Class kit: `teach/COURSE.md` (+ PPTX, speech, teach-others)
- Keep public copy and commits free of operator diary / process slang

## Dependencies

Exact versions in `package.json`. Dependabot opens PRs — review before merge; no automerge.
