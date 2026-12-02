/** In-app Help copy. */

export type HelpLink = { label: string; href: string }

export type HelpContract = {
  name: string
  address: string
  role: string
  sameOnBothChains?: boolean
}

export type HelpSection = {
  id: string
  title: string
  paragraphs: string[]
  bullets?: string[]
  links?: HelpLink[]
  contracts?: HelpContract[]
}

export const HELP_SECTIONS: HelpSection[] = [
  {
    id: 'what',
    title: 'What this is',
    paragraphs: [
      'HSI Watch is an unofficial, watch-only board for Hedron HEX Stake Instances (HSIs) and open loan-liquidation auctions on Ethereum and PulseChain.',
      'It is the sibling of HEX Watch (stake tracker). This app does not merge into HEX Watch, does not place bids, and does not create listings.',
      'You add public addresses. The app reads HSIM ownership and Hedron liquidation data over public RPCs / explorer APIs. Watchlist and caches stay on this device. No seed phrases, wallet connect, or signing.',
      'Look and feel follow the public HEX.COM brand kit (fonts, gradient, hexagon). Marks are used under fair use for an unofficial companion — not the HEX team. Act on Hedron / Icosa / go.hex.com.',
    ],
  },
  {
    id: 'screens',
    title: 'What each screen does',
    paragraphs: [
      'Top nav switches the main board. Brief / Detail (top right) changes how much explanation each card shows — not which chain data is loaded.',
    ],
    bullets: [
      'Alpha — opportunity-style board: owned HSI ideas + deal highlights. Entry point for “what can I look at next.”',
      'Deals — open Hedron loan liquidations (live / liquidatable / upcoming), sorted by edge, ending soon, or size. Deep links out to Hedron / Icosa / explorers to act.',
      'My HSIs — HSIs owned by your watched addresses (detokenized + tokenized via HSIM). Principal, shares, days, sell-edge style verdicts.',
      'Wallets · RPCs — add / label / remove public addresses, load or clear demo data, and paste custom HTTPS RPCs (yours tried first on refresh).',
      'Help — this guide.',
    ],
  },
  {
    id: 'how',
    title: 'How data is loaded',
    paragraphs: [
      'Owned HSIs: for each watched address, the app reads HSIM counts and lists (and NFT enumeration when tokenized), then reads each HSI clone for stake basics.',
      'Deals / auctions: recent LoanLiquidateStart-style activity is pulled from explorer-indexed logs (not a full-chain RPC crawl), then enriched with live bid + stake fields.',
      'Auctions load when you open Deals or Alpha and cache locally so My HSIs stays snappy. Refresh re-fetches.',
      'Chain filter (Both / ETH / PLS) only changes which chain rows you see — addresses are the same 0x on both chains for this stack.',
    ],
  },
  {
    id: 'demo',
    title: 'Demo data',
    paragraphs: [
      'Demo · HSI owner is a public sample wallet with known HSIs (same sample used in HEX Watch).',
      'Cards and the wallet list show a Demo chip. Clear demo data removes that sample without deleting wallets you added.',
    ],
  },
  {
    id: 'contracts',
    title: 'Contracts this app reads',
    paragraphs: [
      'Native HEX / Hedron / Icosa / HSIM addresses match on Ethereum and PulseChain (state fork). eHEX on Pulse is bridged HEX (ERC-20 only — no stake interface).',
      'This UI only reads. Bidding, minting, or loan actions happen on Hedron / Icosa UIs you open yourself.',
    ],
    contracts: [
      {
        name: 'HEX',
        address: '0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39',
        role: 'Underlying HEX stake engine inside HSI clones.',
        sameOnBothChains: true,
      },
      {
        name: 'eHEX (Pulse bridged)',
        address: '0x57fde0a71132198BBeC939B98976993d8D89D225',
        role: 'Bridged HEX on PulseChain — ERC-20 only. Not a stake contract.',
        sameOnBothChains: false,
      },
      {
        name: 'Hedron (HDRN)',
        address: '0x3819f64f282bf135d62168C1e513280dAF905e06',
        role: 'Hedron token + loan / liquidation list surfaces used for deals.',
        sameOnBothChains: true,
      },
      {
        name: 'Icosa (ICSA)',
        address: '0xfc4913214444aF5c715cc9F7b52655e788A569ed',
        role: 'Icosa token; exit / quote context on deal and owned cards.',
        sameOnBothChains: true,
      },
      {
        name: 'HSIM',
        address: '0x8BD3d1472A656e312E94fB1BbdD599B8C51D18e3',
        role: 'HEX Stake Instance Manager — ownership lists for My HSIs.',
        sameOnBothChains: true,
      },
      {
        name: 'HSI template',
        address: '0x64De999CE2FCbCf4f37AB16341de78DDF8722aD2',
        role: 'Implementation template HSIM clones. Not a live user stake by itself.',
        sameOnBothChains: true,
      },
      {
        name: 'WAATSA',
        address: '0x2520E62474bA3085693f856B3E93fa6C92a4EF48',
        role: 'We Are All the SA — Icosa NFT stake tickets (read when relevant).',
        sameOnBothChains: true,
      },
      {
        name: 'Hedron flow',
        address: '0xF447BE386164dADfB5d1e7622613f289F17024D8',
        role: 'Royalty / payment flow sink referenced by protocol — not an admin key this app controls.',
        sameOnBothChains: true,
      },
    ],
  },
  {
    id: 'faq',
    title: 'FAQ',
    paragraphs: [],
    bullets: [
      'Can this bid for me? No. Watch-only. Deals deep-link out; you act in the protocol UI.',
      'Can this steal my HSIs? No. No connect, approve, or sign.',
      'Where is my list stored? localStorage on this device (watchlist + auction cache).',
      'Why is Deals empty or slow? Explorer log windows and RPC limits. Refresh; try again; or paste a custom HTTPS RPC under Wallets · RPCs.',
      'Brief vs Detail? Copy density only. Same underlying numbers.',
      'Alpha vs Deals? Alpha is a curated “what to look at” board; Deals is the full auction table.',
      'Same address on ETH and PLS? Yes for these contracts — filter chooses which chain’s state you display.',
      'Phone install / PWA? Use as a normal web page. Do not rely on Add to Home Screen as an installable app.',
      'Official? No. Unofficial. Verify every address on an explorer you trust before acting.',
    ],
  },
  {
    id: 'links',
    title: 'Useful links',
    paragraphs: ['External sites open in a new tab.'],
    links: [
      { label: 'Live HSI Watch', href: 'https://ihelpmaybe.github.io/HSI-watch/' },
      { label: 'Sibling · HEX Watch', href: 'https://ihelpmaybe.github.io/hex-watch/' },
      { label: 'HEX Daily Stats', href: 'https://ihelpmaybe.github.io/pulse-hex-daily/' },
      { label: 'Source on GitHub', href: 'https://github.com/ihelpmaybe/HSI-watch' },
      { label: 'HEX.COM', href: 'https://hex.com/' },
      { label: 'go.HEX', href: 'https://go.hex.com/' },
      { label: 'PulseX', href: 'https://pulsex.com/' },
    ],
  },
]
