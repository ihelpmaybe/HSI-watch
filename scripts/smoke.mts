/**
 * Node smoke test — polyfill localStorage, load Pulse quotes + auctions, print facepalms.
 */
import { loadQuotesBoth, estimateHdrnBuyFill } from '../src/quotes.ts'
import { compactNumber, tokenMoney, formatHexBasis, tokenInHex, basisRegime, formatVsPrincipal, vsPrincipalPct } from '../src/format.ts'
import { loadAuctions } from '../src/auctions.ts'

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

function check(name: string, ok: boolean, detail?: string) {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`)
}

const q = await loadQuotesBoth()
const pls = q.pulsechain
const eth = q.ethereum

check('PLS hexUsd', pls.hexUsd != null && pls.hexUsd > 0, String(pls.hexUsd))
check('PLS hdrnUsd', pls.hdrnUsd != null && pls.hdrnUsd > 0, String(pls.hdrnUsd))
check('PLS icsaUsd', pls.icsaUsd != null && pls.icsaUsd > 0, String(pls.icsaUsd))
check('PLS shareRate', pls.shareRate != null && pls.shareRate >= 10n, String(pls.shareRate))
check('PLS hdrnBuy pool', !!pls.hdrnBuy)
check('PLS icsaSell pool', !!pls.icsaSell)
check('ETH hexUsd', eth.hexUsd != null && eth.hexUsd > 0, String(eth.hexUsd))
check('ETH shareRate', eth.shareRate != null && eth.shareRate >= 10n, String(eth.shareRate))

console.log('display', tokenMoney(pls.hexUsd), tokenMoney(pls.icsaUsd), tokenMoney(pls.hdrnUsd))
const ih = tokenInHex(pls.icsaUsd, pls.hexUsd)
const hh = tokenInHex(pls.hdrnUsd, pls.hexUsd)
console.log('basis', formatHexBasis(ih), formatHexBasis(hh), '|', basisRegime(ih, hh).label)

const c36 = compactNumber(36355, 0)
check('compactNumber keeps 36k stakes readable', c36 === '36,355' || c36 === '36355', `got ${c36}`)

const bidWei = 27_782_628n * 10n ** 9n
const fill = estimateHdrnBuyFill(pls, bidWei)
check('HDRN fill for ~28M', fill.ok && fill.fillUsd != null, `${fill.fillUsdLabel} ${fill.slippageLabel}`)

console.log('vsPrincipal tiny/big →', formatVsPrincipal(vsPrincipalPct(0.29, 108)))

console.log('\nLoading Pulse auctions (can take a bit)…')
const t0 = Date.now()
const result = await loadAuctions({ ethereum: eth, pulsechain: pls }, 'pulsechain')
console.log(`loaded in ${((Date.now() - t0) / 1000).toFixed(1)}s`)
check('got rows', result.rows.length > 0, `${result.rows.length} rows`)
check('no hard errors', result.errors.length === 0, result.errors.join('; ') || 'none')

const byKind = {
  live: result.rows.filter((r) => r.kind === 'live').length,
  liquidatable: result.rows.filter((r) => r.kind === 'liquidatable').length,
  upcoming: result.rows.filter((r) => r.kind === 'upcoming').length,
}
console.log('kinds', byKind)

const sample = result.rows.slice(0, 8).map((r) => ({
  kind: r.kind,
  hex: r.stakedHexNum,
  daysLeft: r.daysRemaining,
  pay: r.bidFillUsd,
  exit: r.icsaExitUsd,
  edge: r.arbEdgeUsd,
  signal: r.arbSignal,
  minted: r.mintedDays,
  urgency: r.urgencyLabel,
  buyHdrn: Boolean(r.buyHdrnUrl),
}))
console.log(JSON.stringify(sample, null, 2))

const missingBuy = result.rows.filter((r) => r.kind !== 'upcoming' && !r.buyHdrnUrl)
check('buyHdrnUrl on actionable rows', missingBuy.length === 0, `missing ${missingBuy.length}`)

const missingExit = result.rows.filter(
  (r) => r.stakedDays > 0 && r.mintedDays != null && r.mintedDays < r.stakedDays && r.icsaExitUsdNum == null,
)
check('ICSA exit when borrowable', missingExit.length === 0, `missing ${missingExit.length}`)

const nonsense = result.rows.filter(
  (r) =>
    r.arbSignal === 'Looks profitable' &&
    r.bidFillUsdNum != null &&
    r.icsaExitUsdNum != null &&
    r.icsaExitUsdNum <= r.bidFillUsdNum,
)
check('profitable ⇒ exit > pay', nonsense.length === 0, `bad ${nonsense.length}`)

const longLockEdge = result.rows.filter((r) => (r.arbEdgeUsdNum ?? 0) > 5 && r.daysRemaining > 2000)
console.log(
  'NOTE long-lock paper profits (>5$ edge, >2000d left):',
  longLockEdge.length,
  longLockEdge.slice(0, 3).map((r) => ({
    hex: r.stakedHexNum,
    edge: r.arbEdgeUsd,
    days: r.daysRemaining,
    kind: r.kind,
  })),
)

const endedMeta = result.rows.filter(
  (r) => r.kind === 'upcoming' && (r.urgencyLabel || '').includes('ended'),
)
check('upcoming not labeled ended', endedMeta.length === 0)

console.log('\nDone.')
