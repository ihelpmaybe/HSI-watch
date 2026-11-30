import type { AuctionRow } from './auctions'
import { estimateCreateHsiArb, type CreateHsiArbEstimate } from './createHsiArb'
import { money } from './format'
import type { QuoteSet } from './quotes'

export type PlayId = 'buy_icsa' | 'hunt_auctions' | 'make_hsi' | 'wait'

/** Stance for hunters — displayed as plain labels, not commands. */
export type PlayVerdict = 'good' | 'watch' | 'pass'

export const PLAY_VERDICT_LABEL: Record<PlayVerdict, string> = {
  good: 'Looks good',
  watch: 'On watch',
  pass: 'Pass',
}

export interface PlayCard {
  id: PlayId
  title: string
  verdict: PlayVerdict
  primary: boolean
  summary: string
  detail: string
  ctaLabel: string
  ctaHref: string
}

export interface OpportunityBoard {
  createArb: CreateHsiArbEstimate
  bestAuction: AuctionRow | null
  bestEdgeUsd: number | null
  bestEdgeLabel: string
  plays: PlayCard[]
  headline: string
}

/** Cash-out under $25 is dust. A multi-year lock is not a spot HEX buy. */
const MIN_CASH_EDGE = 25

function longLock(row: AuctionRow): boolean {
  const principal = row.principalUsdNum
  const exitUsd = row.icsaExitUsdNum
  return (
    (row.daysRemaining ?? 0) > 730 &&
    principal != null &&
    (exitUsd == null || exitUsd < principal * 0.5)
  )
}

function bestAuctionRow(rows: AuctionRow[]): AuctionRow | null {
  let best: AuctionRow | null = null
  for (const r of rows) {
    if (r.arbEdgeUsdNum == null) continue
    if (!best || (best.arbEdgeUsdNum ?? -Infinity) < r.arbEdgeUsdNum) best = r
  }
  return best
}

/**
 * Four named plays from live create-HSI stance + best auction paper edge.
 */
export function buildOpportunityBoard(
  quotes: QuoteSet,
  auctionRows: AuctionRow[],
  hexExample = 10_000,
): OpportunityBoard {
  const createArb = estimateCreateHsiArb(quotes, hexExample, 5555)
  const bestAuction = bestAuctionRow(auctionRows)
  const bestEdgeUsd = bestAuction?.arbEdgeUsdNum ?? null
  const bestEdgeLabel = bestEdgeUsd != null ? money(bestEdgeUsd) : '—'

  const actionable = auctionRows.filter((r) => r.kind === 'live' || r.kind === 'liquidatable')
  const hasActionable = actionable.length > 0
  const hasUpcomingEdge = bestAuction?.kind === 'upcoming' && (bestEdgeUsd ?? 0) > 0.5
  const huntEdge =
    bestAuction &&
    (bestAuction.kind === 'live' || bestAuction.kind === 'liquidatable') &&
    (bestEdgeUsd ?? 0) >= MIN_CASH_EDGE &&
    !longLock(bestAuction)
  const dustCash =
    bestAuction &&
    (bestAuction.kind === 'live' || bestAuction.kind === 'liquidatable') &&
    (bestEdgeUsd ?? 0) > 0.05 &&
    !huntEdge

  const buyIcosa: PlayCard = {
    id: 'buy_icsa',
    title: 'ICSA looks cheap vs HEX',
    verdict: createArb.stance === 'buy_icsa' ? 'good' : 'pass',
    primary: createArb.stance === 'buy_icsa',
    summary:
      createArb.stance === 'buy_icsa'
        ? `Spot ICSA is ~${createArb.icsaUndervaluedPct?.toFixed(0) ?? '?'}% under the HEX-implied price.`
        : 'ICSA is not cheap enough versus HEX today.',
    detail: `Spot ${createArb.icsaSpotLabel} · make-HSI breakeven ~${createArb.icsaImpliedLabel}`,
    ctaLabel: 'ICSA on PulseX',
    ctaHref:
      'https://pulsex.com/#/swap?outputCurrency=0xfc4913214444aF5c715cc9F7b52655e788A569ed',
  }

  const huntAuctions: PlayCard = {
    id: 'hunt_auctions',
    title: 'Auction → Icosa cash-out',
    verdict: huntEdge ? 'good' : dustCash || hasUpcomingEdge ? 'watch' : 'pass',
    primary: Boolean(huntEdge) && createArb.stance !== 'buy_icsa',
    summary: huntEdge
      ? `Best live/ready cash-out ~${bestEdgeLabel} (Hedron fill vs ICSA exit).`
      : dustCash
        ? `Best cash-out is only ~${bestEdgeLabel}${bestAuction && longLock(bestAuction) ? ` and the HEX is locked ${bestAuction.daysRemaining}d` : ''}. Not a bid.`
        : hasUpcomingEdge
          ? `Best paper edge ~${bestEdgeLabel} — not liquidatable yet (${bestAuction?.urgencyLabel ?? 'soon'}).`
          : 'No positive auction edges loaded.',
    detail:
      'You pay Hedron to win the HSI, then can sell it to Icosa for ICSA — you are not paying for the full HEX.',
    ctaLabel: hasActionable ? 'See ready / bidding deals' : 'See coming-soon deals',
    ctaHref: '#auction-list',
  }

  const makeHsi: PlayCard = {
    id: 'make_hsi',
    title: 'Make HSI → sell to Icosa',
    verdict: createArb.stance === 'make_hsi' ? 'good' : 'pass',
    primary: createArb.stance === 'make_hsi',
    summary:
      createArb.stance === 'make_hsi'
        ? `Example ${createArb.hexAmount.toLocaleString()} HEX looks profitable (${createArb.edgeLabel}).`
        : `Example ${createArb.hexAmount.toLocaleString()} HEX: ${createArb.edgeLabel} (${createArb.edgePct?.toFixed(0) ?? '—'}%).`,
    detail:
      'You pay full HEX. Icosa takes the HSI when you sell — the stake is not burned.',
    ctaLabel: 'Open Hedron',
    ctaHref: 'https://hedron.pro/#/dapp',
  }

  const wait: PlayCard = {
    id: 'wait',
    title: 'Sit tight',
    verdict:
      !huntEdge && createArb.stance !== 'make_hsi' && createArb.stance !== 'buy_icsa'
        ? 'watch'
        : 'pass',
    primary: false,
    summary: hasUpcomingEdge
      ? 'Upcoming liquidations have paper edges, but clocks are not ready yet.'
      : 'No strong signal today — refresh later.',
    detail: 'This app is watch-only. Prices and loan clocks change daily.',
    ctaLabel: 'Refresh quotes',
    ctaHref: '#refresh',
  }

  const plays = [buyIcosa, huntAuctions, makeHsi, wait]
  // Ensure exactly one primary when possible
  const primaries = plays.filter((p) => p.primary)
  if (primaries.length === 0) {
    const watch = plays.find((p) => p.verdict === 'watch')
    if (watch) watch.primary = true
    else plays[3].primary = true
  } else if (primaries.length > 1) {
    // Prefer buy_icsa > hunt > make_hsi
    const order: PlayId[] = ['buy_icsa', 'hunt_auctions', 'make_hsi', 'wait']
    let kept = false
    for (const id of order) {
      const p = plays.find((x) => x.id === id)
      if (!p?.primary) continue
      if (!kept) {
        kept = true
        continue
      }
      p.primary = false
    }
  }

  const primary = plays.find((p) => p.primary)
  const headline = primary
    ? `Today's read · ${primary.title}`
    : "Today's read · check the paths below"

  return {
    createArb,
    bestAuction,
    bestEdgeUsd,
    bestEdgeLabel,
    plays,
    headline,
  }
}
