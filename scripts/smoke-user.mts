import { loadQuotesBoth } from '../src/quotes.ts'
import { loadAuctions } from '../src/auctions.ts'
import { loadOwnedHsis } from '../src/ownedHsi.ts'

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

const q = await loadQuotesBoth()
const r = await loadAuctions(q, 'pulsechain')
console.log('rows', r.rows.length, 'errors', r.errors.join(' | ') || 'none')
const top = [...r.rows]
  .sort((a, b) => (b.arbEdgeUsdNum ?? -1e12) - (a.arbEdgeUsdNum ?? -1e12))
  .slice(0, 6)
for (const x of top) {
  console.log(
    [x.kind, x.stakedHex, 'pay', x.bidFillUsd, 'exit', x.icsaExitUsd, 'edge', x.arbEdgeUsd, x.daysRemaining + 'd', x.urgencyLabel, x.ownerLabel].join(
      ' | ',
    ),
  )
}
const owners = [...new Set(r.rows.map((x) => x.owner + ' ' + x.ownerLabel))]
console.log('unique owners', owners.length)
console.log(owners.slice(0, 8).join('\n'))

const sample = '0x7Bc305aDd61a819C139FC78852896e6871219750'
const owned = await loadOwnedHsis(
  [{ id: 's', address: sample as `0x${string}`, label: 'sample', createdAt: '' }],
  q,
  'pulsechain',
)
console.log('sample hsis', owned.rows.length, 'errors', owned.errors.join(' | ') || 'none')
const go = owned.rows.filter((row) => (row as { sellTip?: string }).sellTip)
console.log('first stake', JSON.stringify(owned.rows[0], null, 0).slice(0, 500))
