import { loadQuotesBoth } from '../src/quotes.ts'
import { estimateCreateHsiArb } from '../src/createHsiArb.ts'

const q = await loadQuotesBoth()
for (const amt of [1_000, 10_000, 50_000]) {
  const e = estimateCreateHsiArb(q.pulsechain, amt, 5555)
  console.log({
    amt,
    recommend: e.recommend,
    pay: e.hexCostLabel,
    get: e.icsaExitLabel,
    edge: e.edgeLabel,
    pct: e.edgePct?.toFixed(1),
    tShares: e.tSharesLabel,
    icsa: e.icsaAmount,
    summary: e.summary,
  })
}
