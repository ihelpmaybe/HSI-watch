# HEX HSI Watch

Local **watch-only** board for Hedron HEX Stake Instances (HSIs) and open loan-liquidation auctions on **Ethereum** and **PulseChain**.

Sibling to [HEX Watch](https://github.com/ihelpmaybe/HEX-watch) (stake tracker). This app does **not** merge into HEX Watch and does **not** place bids or create listings.

You add public addresses. The app reads HSIM ownership and Hedron `liquidationList` data over public RPCs / explorer log APIs. Watchlist + auction cache stay in `localStorage`. No seed phrases, private keys, wallet connection, or signing.

Fair-use HEX brand styling. **Unofficial** — not affiliated with HEX.COM or Hedron.

## Features (v1)

1. **Owned HSIs** — watchlist → detokenized + tokenized HSIs via Hedron HSIM (`hsiCount` / `hsiLists` / NFT enumeration).
2. **Auctions** — open Hedron loan liquidations from recent `LoanLiquidateStart` explorer logs (not a full-chain RPC crawl), enriched with live bid + stake basics. Deep links to Hedron / Icosa / explorer.
3. **Addresses** — add / remove / label public addresses.

Auctions load **lazily** when you open that tab and cache locally so Owned HSIs stays snappy.

## Run

```bash
npm install
npm run dev
```

## Smoke path

1. Open **Addresses** (a sample HSI owner is seeded on first launch) or add `0x7Bc305aDd61a819C139FC78852896e6871219750`.
2. Open **Owned HSIs** → refresh → see HSI cards (principal / shares / days).
3. Open **Auctions** → board fills from explorer-indexed recent liquidations (seconds, not a multi-minute RPC scan). Bid only on Hedron/Icosa.

## Install on phone (PWA)

Hosted on **GitHub Pages** after you publish the repo:

1. Open the Pages URL in Chrome.
2. Menu → **Install app** / **Add to Home screen**.

Local production preview:

```bash
npm run build
npm run preview
```

## Deploy

GitHub Pages serves the `gh-pages` branch at `https://ihelpmaybe.github.io/HSI-watch/`.

Build with the project path, then publish `dist`:

```bash
BASE_PATH=/HSI-watch/ npm run build
```

`.github/workflows/pages.yml` is the Actions version of that build. This machine’s GitHub login cannot upload workflow files, so the live site is the built branch.

## Stack

- React + Vite + TypeScript + PWA (`vite-plugin-pwa`)
- [viem](https://viem.sh) read-only JSON-RPC
- Hedron HSIM `0x8BD3d1472A656e312E94fB1BbdD599B8C51D18e3`
- Hedron (HDRN) `0x3819f64f282bf135d62168C1e513280dAF905e06`

## Privacy

- Watchlist and auction cache stay in `localStorage`
- Network calls send only public addresses / public contract reads
- No analytics SDK and no project backend

## License

MIT — see `LICENSE`.
