import type { AuctionRow } from './auctions'
import { estimateCreateHsiArb } from './createHsiArb'
import { compactNumber, formatHexBasis, money, tokenInHex } from './format'
import type { OwnedHsi } from './ownedHsi'
import type { QuoteSet } from './quotes'

export type PriceLeg = 'rich' | 'cheap' | 'mixed'

export const HDRN_RICH_PER_HEX = 4.2e-6
export const HDRN_CHEAP_PER_HEX = 2.8e-6

const PULSEX_ICSA =
  'https://pulsex.com/#/swap?outputCurrency=0xfc4913214444aF5c715cc9F7b52655e788A569ed'

export interface MarketSnap {
  icsa: PriceLeg
  hdrn: PriceLeg
  icsaLine: string
  hdrnLine: string
  icsaHexLabel: string
  hdrnHexLabel: string
  quoteChain: 'ETH' | 'PLS'
  quotesNote: string | null
}

export type MoveTone = 'go' | 'wait' | 'hold'

export interface AlphaMove {
  id: string
  rank: number
  tone: MoveTone
  title: string
  reason: string
  ctaLabel: string
  ctaHref: string
  meta?: string
}

export interface StakeAdvice {
  key: string
  hexLabel: string
  chainShort: string
  ownerLabel: string
  daysLeft: number
  keepUsd: string
  exitUsd: string
  edgeUsd: string
  edgeNum: number | null
  moveTitle: string
  moveReason: string
  tone: MoveTone
  primaryLabel: string
  primaryHref: string
  secondaryLabel: string
  secondaryHref: string
}

export interface AlphaBoard {
  market: MarketSnap
  summary: string
  moves: AlphaMove[]
  stakes: StakeAdvice[]
  focusedAuction: AuctionRow | null
  auctionActionable: boolean
}

function hdrnLeg(hdrnPerHex: number | null): PriceLeg {
  if (hdrnPerHex == null) return 'mixed'
  if (hdrnPerHex >= HDRN_RICH_PER_HEX) return 'rich'
  if (hdrnPerHex <= HDRN_CHEAP_PER_HEX) return 'cheap'
  return 'mixed'
}

function hexDiscount(row: AuctionRow): number | null {
  if (row.principalUsdNum == null || row.bidFillUsdNum == null) return null
  const gap = row.principalUsdNum - row.bidFillUsdNum
  return Number.isFinite(gap) ? gap : null
}

function isLongLock(row: AuctionRow): boolean {
  const principal = row.principalUsdNum
  const exitUsd = row.icsaExitUsdNum
  return (
    (row.daysRemaining ?? 0) > 730 &&
    principal != null &&
    (exitUsd == null || exitUsd < principal * 0.5)
  )
}

function bestAuction(rows: AuctionRow[]): AuctionRow | null {
  const ranked = rows.filter((r) => r.arbEdgeUsdNum != null || hexDiscount(r) != null)
  const actionable = ranked.filter((r) => r.kind === 'live' || r.kind === 'liquidatable')
  const pool = actionable.length > 0 ? actionable : ranked
  const cash = pool.filter((r) => !isLongLock(r))
  const pickFrom = cash.length > 0 ? cash : pool
  let best: AuctionRow | null = null
  let bestScore = -Infinity
  for (const r of pickFrom) {
    const score = isLongLock(r)
      ? (r.arbEdgeUsdNum ?? -Infinity)
      : (hexDiscount(r) ?? r.arbEdgeUsdNum ?? -Infinity)
    if (score > bestScore) {
      best = r
      bestScore = score
    }
  }
  return best
}

function stakeAdvice(row: OwnedHsi, market: MarketSnap): StakeAdvice {
  const edge = row.sellEdgeUsdNum
  const fatExit = edge != null && edge > 0.5
  const badExit = edge != null && edge < -0.5
  const chainShort = row.chain === 'ethereum' ? 'ETH' : 'PLS'

  let tone: MoveTone = 'hold'
  let moveTitle = 'Keep this stake'
  let moveReason =
    market.icsa === 'cheap'
      ? 'ICSA is cheap vs HEX — selling to Icosa looks weak.'
      : 'No strong loan or exit signal on this tape.'
  let primaryLabel = 'Open Icosa'
  let primaryHref = row.icosaUrl

  if (fatExit && market.icsa !== 'cheap') {
    tone = 'go'
    moveTitle = 'Sell to Icosa'
    moveReason = `Exit beats keeping HEX by ~${row.sellEdgeUsd} at spot.`
    primaryLabel = 'Sell on Icosa'
    primaryHref = row.icosaUrl
  } else if (market.hdrn === 'rich') {
    tone = 'go'
    moveTitle = 'Loan HDRN → sell it'
    moveReason =
      market.icsa === 'cheap'
        ? 'HDRN is rich vs HEX. Loan and sell HDRN; don’t dump the stake into cheap ICSA.'
        : 'HDRN is rich vs HEX — borrow against this HSI and sell the HDRN.'
    primaryLabel = 'Open Hedron'
    primaryHref = row.hedronUrl
  } else if (badExit || market.icsa === 'cheap') {
    tone = 'hold'
    moveTitle = 'Keep HEX'
    moveReason = badExit
      ? `Icosa exit is ~${row.sellEdgeUsd} vs keeping the stake.`
      : 'ICSA is cheap — holding HEX is the cleaner call.'
    primaryLabel = 'Open Icosa'
    primaryHref = row.icosaUrl
  }

  return {
    key: `${row.chain}:${row.hsi}`,
    hexLabel: `${compactNumber(row.stakedHexNum || 0, 0)} HEX`,
    chainShort,
    ownerLabel: row.ownerLabel,
    daysLeft: row.daysRemaining,
    keepUsd: row.principalUsd,
    exitUsd: row.icsaExitUsd,
    edgeUsd: row.sellEdgeUsd,
    edgeNum: edge,
    moveTitle,
    moveReason,
    tone,
    primaryLabel,
    primaryHref,
    secondaryLabel: 'Explorer',
    secondaryHref: row.explorerUrl,
  }
}

/** Tape + your HSIs → ranked moves. No flowchart. */
export function buildAlphaBoard(
  quotes: QuoteSet,
  auctionRows: AuctionRow[],
  ownedRows: OwnedHsi[],
  opts?: {
    quoteChain?: 'ETH' | 'PLS'
    chainFilterBoth?: boolean
    watchlistEmpty?: boolean
    ownedLoading?: boolean
  },
): AlphaBoard {
  const quoteChain = opts?.quoteChain ?? 'PLS'
  const createArb = estimateCreateHsiArb(quotes, 10_000, 5555)
  const icsaPerHex = tokenInHex(quotes.icsaUsd, quotes.hexUsd)
  const hdrnPerHex = tokenInHex(quotes.hdrnUsd, quotes.hexUsd)
  const icsa: PriceLeg =
    createArb.stance === 'buy_icsa' ? 'cheap' : createArb.stance === 'make_hsi' ? 'rich' : 'mixed'
  const hdrn = hdrnLeg(hdrnPerHex)

  const market: MarketSnap = {
    icsa,
    hdrn,
    icsaHexLabel: formatHexBasis(icsaPerHex),
    hdrnHexLabel: formatHexBasis(hdrnPerHex),
    icsaLine:
      icsa === 'cheap'
        ? `ICSA looks cheap vs HEX (${formatHexBasis(icsaPerHex)}) — weak time to exit stakes for ICSA.`
        : icsa === 'rich'
          ? `ICSA looks rich vs HEX (${formatHexBasis(icsaPerHex)}) — exits / make-HSI look better.`
          : `ICSA is mixed vs HEX (${formatHexBasis(icsaPerHex)}).`,
    hdrnLine:
      hdrn === 'rich'
        ? `HDRN looks rich vs HEX (${formatHexBasis(hdrnPerHex)}) — loaning HDRN to sell is on the table.`
        : hdrn === 'cheap'
          ? `HDRN looks cheap vs HEX (${formatHexBasis(hdrnPerHex)}) — better as auction bid fuel than a dump-loan.`
          : `HDRN is mid vs HEX (${formatHexBasis(hdrnPerHex)}) — no forced loan.`,
    quoteChain,
    quotesNote: opts?.chainFilterBoth
      ? `Prices ${quoteChain} · auction list may mix ETH+PLS`
      : null,
  }

  const stakes = [...ownedRows]
    .map((r) => stakeAdvice(r, market))
    .sort((a, b) => {
      const toneRank = (t: MoveTone) => (t === 'go' ? 0 : t === 'wait' ? 1 : 2)
      const d = toneRank(a.tone) - toneRank(b.tone)
      if (d !== 0) return d
      return (b.edgeNum ?? -Infinity) - (a.edgeNum ?? -Infinity)
    })

  const focused = bestAuction(auctionRows)
  const bestEdge = focused?.arbEdgeUsdNum ?? null
  const hexGap = focused ? hexDiscount(focused) : null
  const principal = focused?.principalUsdNum ?? null
  const exitUsd = focused?.icsaExitUsdNum ?? null
  const longLock =
    Boolean(focused) &&
    (focused?.daysRemaining ?? 0) > 730 &&
    principal != null &&
    (exitUsd == null || exitUsd < principal * 0.5)
  const auctionActionable = Boolean(
    focused &&
      !longLock &&
      (focused.kind === 'live' || focused.kind === 'liquidatable') &&
      ((hexGap ?? 0) >= 25 || (bestEdge ?? 0) >= 25),
  )
  const paper = Boolean(focused?.kind === 'upcoming' && (bestEdge ?? 0) >= 25)

  const moves: AlphaMove[] = []
  let rank = 1

  if (opts?.watchlistEmpty) {
    moves.push({
      id: 'add',
      rank: rank++,
      tone: 'wait',
      title: 'Add your wallet',
      reason: 'Paste a 0x address. We only read public HSI data — no connect, no signing.',
      ctaLabel: 'Add address',
      ctaHref: '#alpha-address',
    })
  }

  for (const s of stakes.filter((x) => x.tone === 'go')) {
    moves.push({
      id: `stake-${s.key}`,
      rank: rank++,
      tone: 'go',
      title: `${s.moveTitle} · ${s.hexLabel}`,
      reason: s.moveReason,
      ctaLabel: s.primaryLabel,
      ctaHref: s.primaryHref,
      meta: `${s.ownerLabel} · ${s.chainShort} · ${s.daysLeft}d left`,
    })
  }

  if (auctionActionable && focused) {
    const gap = hexDiscount(focused)
    moves.push({
      id: 'auction',
      rank: rank++,
      tone: 'go',
      title:
        gap != null && gap >= 25
          ? `Buy locked HEX · ${money(gap)} under spot`
          : `Auction cash-out ${money(bestEdge)}`,
      reason:
        gap != null
          ? `Pay ${focused.bidFillUsd} for about ${focused.principalUsd} of HEX, ${focused.daysRemaining}d left. Icosa would only pay ${focused.icsaExitUsd}.`
          : `Pay ${focused.bidFillUsd} → exit ~${focused.icsaExitUsd}.`,
      ctaLabel: 'Open Deals',
      ctaHref: '#deals',
      meta: focused.urgencyLabel || focused.kind,
    })
  } else if (longLock && focused && (focused.kind === 'live' || focused.kind === 'liquidatable')) {
    const gap = hexDiscount(focused)
    moves.push({
      id: 'auction-lock',
      rank: rank++,
      tone: 'wait',
      title: `Locked HEX looks cheap · ${focused.daysRemaining}d left`,
      reason: `Pay ${focused.bidFillUsd} for about ${focused.principalUsd} of HEX you cannot sell until the stake ends. Icosa would only pay ${focused.icsaExitUsd}.${gap != null ? ` Paper discount ${money(gap)}.` : ''} Not a cash buy.`,
      ctaLabel: 'See the lock on Deals',
      ctaHref: '#deals',
      meta: focused.urgencyLabel || focused.kind,
    })
  } else if (paper && focused && bestEdge != null) {
    moves.push({
      id: 'auction-wait',
      rank: rank++,
      tone: 'wait',
      title: `Paper auction ${money(bestEdge)} — wait`,
      reason: `${focused.urgencyLabel || 'Not ready yet'}. Don’t burn HDRN early.`,
      ctaLabel: 'Watch on Deals',
      ctaHref: '#deals',
    })
  }

  if (ownedRows.length === 0 && !opts?.watchlistEmpty && !opts?.ownedLoading) {
    if (icsa === 'cheap') {
      moves.push({
        id: 'buy-icsa',
        rank: rank++,
        tone: 'go',
        title: 'No HSIs here — ICSA looks cheap to buy',
        reason: `Spot ${createArb.icsaSpotLabel} vs HEX-implied ~${createArb.icsaImpliedLabel}.`,
        ctaLabel: 'ICSA on PulseX',
        ctaHref: PULSEX_ICSA,
      })
    } else if (icsa === 'rich') {
      moves.push({
        id: 'make-hsi',
        rank: rank++,
        tone: 'go',
        title: 'No HSIs here — mint via make-HSI',
        reason: `Example ${createArb.hexAmount.toLocaleString()} HEX → ${createArb.edgeLabel}.`,
        ctaLabel: 'Open Hedron',
        ctaHref: 'https://hedron.pro/#/dapp',
      })
    } else {
      moves.push({
        id: 'empty',
        rank: rank++,
        tone: 'hold',
        title: 'No HSIs on this wallet / chain',
        reason: 'Try the other chain filter, or this address has no HSI stakes.',
        ctaLabel: 'Open Deals',
        ctaHref: '#deals',
      })
    }
  }

  if (stakes.every((s) => s.tone !== 'go') && ownedRows.length > 0 && !auctionActionable) {
    moves.push({
      id: 'sit',
      rank: rank++,
      tone: 'hold',
      title: 'Nothing urgent on your stakes',
      reason:
        market.icsa === 'cheap'
          ? 'Sit on HEX. Hunt auctions only if you want to spend HDRN.'
          : 'Tape isn’t forcing a loan or exit.',
      ctaLabel: 'Open Deals',
      ctaHref: '#deals',
    })
  }

  const summary = opts?.ownedLoading && ownedRows.length === 0
    ? 'Reading your HSIs'
    : moves.find((m) => m.tone === 'go')?.title ??
    (ownedRows.length > 0
      ? `${ownedRows.length} HSI${ownedRows.length === 1 ? '' : 's'} · nothing forced`
      : opts?.watchlistEmpty
        ? 'Add a wallet to personalize'
        : 'No HSIs loaded')

  return {
    market,
    summary,
    moves: moves.sort((a, b) => a.rank - b.rank),
    stakes,
    focusedAuction: focused,
    auctionActionable,
  }
}
