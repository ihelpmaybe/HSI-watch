/**
 * Node smoke — personal Alpha board from live Pulse quotes.
 */
import { loadQuotesBoth } from '../src/quotes.ts'
import { loadAuctionCache, loadAuctions } from '../src/auctions.ts'
import { buildAlphaBoard } from '../src/opportunityAlpha.ts'
import type { OwnedHsi } from '../src/ownedHsi.ts'

const store = new Map<string, string>()
;(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => {
    store.set(k, String(v))
  },
  removeItem: (k) => {
    store.delete(k)
  },
  clear: () => store.clear(),
  key: (i) => [...store.keys()][i] ?? null,
  get length() {
    return store.size
  },
} as Storage

const quotes = await loadQuotesBoth()
const cached = loadAuctionCache()
const auctions =
  cached?.rows?.length && cached.rows.some((r) => r.chain === 'pulsechain')
    ? cached
    : await loadAuctions(quotes, 'both')

const pulseRows = auctions.rows.filter((r) => r.chain === 'pulsechain')

const fakeOwned: OwnedHsi[] = [
  {
    chain: 'pulsechain',
    owner: '0x7Bc305aDd61a819C139FC78852896e6871219750',
    ownerLabel: 'Sample',
    hsi: '0x0000000000000000000000000000000000000001',
    tokenized: false,
    stakeId: 1,
    stakedHearts: '0',
    stakedHex: '42000',
    stakedHexNum: 42_000,
    shares: '1000000000000',
    lockedDay: 1,
    stakedDays: 5555,
    unlockedDay: 5556,
    currentDay: 100,
    progressPct: 2,
    principalUsd: '$100.00',
    principalUsdNum: 100,
    daysRemaining: 5000,
    mintedDays: 10,
    launchBonus: null,
    icsaExitAmount: '10',
    icsaExitUsd: '$80.00',
    icsaExitUsdNum: 80,
    sellEdgeUsd: '-$20.00',
    sellEdgeUsdNum: -20,
    sellVerdict: 'Hold',
    sellTip: 'test',
    explorerUrl: 'https://scan.pulsechain.com',
    icosaUrl: 'https://app.icosa.pro',
    hedronUrl: 'https://hedron.pro/#/dapp',
  },
]

const board = buildAlphaBoard(quotes.pulsechain, pulseRows, fakeOwned, {
  quoteChain: 'PLS',
  watchlistEmpty: false,
})

console.log('=== Alpha board ===')
console.log('summary:', board.summary)
console.log('icsa:', board.market.icsa, board.market.icsaLine)
console.log('hdrn:', board.market.hdrn, board.market.hdrnLine)
console.log(
  'moves:',
  board.moves.map((m) => `${m.tone}:${m.title}`),
)
console.log(
  'stakes:',
  board.stakes.map((s) => `${s.moveTitle} · ${s.hexLabel}`),
)

if (!board.summary) throw new Error('missing summary')
if (board.stakes.length !== 1) throw new Error('expected 1 stake')
if (board.moves.length < 1) throw new Error('expected moves')

const empty = buildAlphaBoard(quotes.pulsechain, pulseRows, [], {
  watchlistEmpty: true,
})
if (!empty.moves.some((m) => m.id === 'add')) {
  throw new Error('empty watchlist should ask for address')
}

console.log('\nOK — wallet-first Alpha board')
