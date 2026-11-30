/**
 * Node smoke — four-play board verdicts from live Pulse quotes (+ auctions when needed).
 */
import { loadQuotesBoth } from '../src/quotes.ts'
import { loadAuctionCache, loadAuctions } from '../src/auctions.ts'
import { buildOpportunityBoard } from '../src/opportunityBoard.ts'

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
const board = buildOpportunityBoard(quotes.pulsechain, pulseRows, 10_000)

console.log('=== Four-play verdicts (Pulse) ===')
console.log('headline:', board.headline)
console.log('best auction edge:', board.bestEdgeLabel, board.bestAuction?.kind ?? 'none')
console.log('create-HSI:', {
  stance: board.createArb.stance,
  edge: board.createArb.edgeLabel,
  pct: board.createArb.edgePct?.toFixed(1),
})

for (const play of board.plays) {
  console.log({
    id: play.id,
    verdict: play.verdict,
    primary: play.primary,
    title: play.title,
    summary: play.summary,
  })
}

const ids = board.plays.map((p) => p.id)
const expected = ['buy_icsa', 'hunt_auctions', 'make_hsi', 'wait']
if (ids.join() !== expected.join()) {
  throw new Error(`Expected play ids ${expected.join(', ')}; got ${ids.join(', ')}`)
}

const primaries = board.plays.filter((p) => p.primary)
if (primaries.length !== 1) {
  throw new Error(`Expected exactly one primary play; got ${primaries.length}`)
}

for (const play of board.plays) {
  if (!['good', 'watch', 'pass'].includes(play.verdict)) {
    throw new Error(`Bad verdict on ${play.id}: ${play.verdict}`)
  }
}

console.log('OK — four plays with one primary focus:', primaries[0].id, primaries[0].verdict)
