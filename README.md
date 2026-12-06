# HSI Watch

Local **watch-only** board for Hedron HEX Stake Instances (HSIs) and open loan-liquidation auctions on **Ethereum** and **PulseChain**.

Sibling to [HEX Watch](https://github.com/ihelpmaybe/HEX-watch) (stake tracker). This app does **not** merge into HEX Watch and does **not** place bids or create listings.

You add public addresses. The app reads HSIM ownership and Hedron `liquidationList` data over public RPCs / explorer log APIs. Watchlist + auction cache stay in `localStorage`. No seed phrases, private keys, wallet connection, or signing. There is **no** always-on server to keep up — it is a static Pages face.

Fair-use HEX brand styling. **Unofficial** — not affiliated with HEX.COM or Hedron. Not financial advice.

## Not affiliated

This project is an independent build. It is not Hedron’s official UI and not a bidding desk. Bid and create listings only on Hedron / Icosa after you leave this board.

## Live

https://ihelpmaybe.github.io/HSI-watch/

Visit slug: `hsi-watch`

## Features

1. **Owned HSIs** — watchlist → detokenized + tokenized HSIs via Hedron HSIM (`hsiCount` / `hsiLists` / NFT enumeration).
2. **Auctions** — open Hedron loan liquidations from recent `LoanLiquidateStart` explorer logs (not a full-chain RPC crawl), enriched with live bid + stake basics. Deep links to Hedron / Icosa / explorer.
3. **Addresses** — add / remove / label public addresses.
4. **Help** — FAQ, screen guide, and contract breakdown inside the app.

Auctions load **lazily** when you open that tab and cache locally so Owned HSIs stays snappy.

## Help (in the app)

Open **Help** on the live board for:

- What Alpha / Deals / My HSIs / Wallets do
- FAQ (watch-only, no bidding, localStorage, Brief vs Detail)
- Contract cards (HEX · eHEX · HDRN · ICSA · HSIM · HSI template · WAATSA · flow) with explorer links

## Run

```bash
npm install
npm run dev
```

Requires Node 22+.

## Smoke path

1. Open **Wallets** → **Load demo data** (or add a public address).
2. Open **My HSIs** → refresh → see HSI cards (principal / shares / days).
3. Open **Deals** → board fills from explorer-indexed recent liquidations (seconds, not a multi-minute RPC scan). Bid only on Hedron/Icosa.
4. Open **Help** once to read contracts + FAQ.

## Use on a phone

Open the live page in Chrome (or another browser):  
`https://ihelpmaybe.github.io/HSI-watch/`

Do **not** use Install app / Add to Home screen. This is a normal web page — no installable web app, no service-worker update channel.

Local production preview:

```bash
npm run build
npm run preview
```

## Deploy

Live face is GitHub Pages for this repo (`gh-pages`), URL path `/HSI-watch/`.

```bash
BASE_PATH=/HSI-watch/ npm run build
```

Publish `dist` to the `gh-pages` branch (the Pages workflow builds the same way when the github-pages environment allows the `source` branch).

## Teach

Class kit under [`teach/`](./teach/COURSE.md) — course, PPTX, speech, teach-others, Google Slides path.

## Stack

- React + Vite + TypeScript
- [viem](https://viem.sh) read-only JSON-RPC
- Hedron HSIM `0x8BD3d1472A656e312E94fB1BbdD599B8C51D18e3`
- Hedron (HDRN) `0x3819f64f282bf135d62168C1e513280dAF905e06`

## Privacy

- Watchlist and auction cache stay in `localStorage`
- Network calls send only public addresses / public contract reads
- No Google/Meta analytics SDK. Optional anonymous session visit count via the ihelpmaybe hub pixel (dedicated visits sheet only).

## Security

See [`SECURITY.md`](./SECURITY.md).

## License

MIT — see `LICENSE`.
