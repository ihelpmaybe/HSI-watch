import type { AuctionRow } from './auctions'
import { money } from './format'

/** Minimum cash-out edge (USD) to treat as a real go. */
export const MIN_CASH_EDGE = 25

/** Below this, positive edges are dust — bury unless user asks. */
export const DUST_EDGE = 1

export type DealLane = 'cash' | 'locked' | 'dust' | 'clock' | 'other'

/** Long remaining HEX that Icosa won't nearly cover — not a cash substitute. */
export function isLongLock(row: AuctionRow): boolean {
  const principal = row.principalUsdNum
  const exitUsd = row.icsaExitUsdNum
  return (
    (row.daysRemaining ?? 0) > 730 &&
    principal != null &&
    (exitUsd == null || exitUsd < principal * 0.5)
  )
}

export function lockYears(row: AuctionRow): number {
  const days = Math.max(0, row.daysRemaining ?? 0)
  return days / 365
}

/** USD cash-out edge ÷ years locked. Dust locks collapse toward 0. */
export function lockAdjustedEdge(row: AuctionRow): number | null {
  const edge = row.arbEdgeUsdNum
  if (edge == null || !Number.isFinite(edge)) return null
  const years = Math.max(lockYears(row), 1 / 365)
  return edge / years
}

export function lockAdjustedLabel(row: AuctionRow): string {
  const adj = lockAdjustedEdge(row)
  if (adj == null) return '—'
  const years = lockYears(row)
  if (years < 0.08) return `${money(row.arbEdgeUsdNum)} now`
  return `${money(adj)}/yr`
}

export function dealLane(row: AuctionRow): DealLane {
  const edge = row.arbEdgeUsdNum ?? 0
  const actionable = row.kind === 'live' || row.kind === 'liquidatable'

  if (row.kind === 'upcoming') {
    return edge >= DUST_EDGE ? 'clock' : 'other'
  }
  if (!actionable) return 'other'
  if (isLongLock(row)) return 'locked'
  if (edge > 0 && edge < DUST_EDGE) return 'dust'
  return 'cash'
}

export function laneLabel(lane: DealLane): string {
  switch (lane) {
    case 'cash':
      return 'Cash'
    case 'locked':
      return 'Locked'
    case 'dust':
      return 'Dust'
    case 'clock':
      return 'Clock'
    default:
      return 'Other'
  }
}

/** Default Deals grid: cash + meaningful clock. Locked/dust need the chip. */
export function inDefaultDealLane(row: AuctionRow): boolean {
  const lane = dealLane(row)
  return lane === 'cash' || lane === 'clock'
}

export function isBuriedDeal(row: AuctionRow): boolean {
  const lane = dealLane(row)
  return lane === 'locked' || lane === 'dust'
}

/**
 * Rank for “Best $ first”: fat cash first, then thinner cash, then clock,
 * then buried noise (only when shown).
 */
export function dealRank(row: AuctionRow): number {
  const edge = row.arbEdgeUsdNum ?? -1e12
  const adj = lockAdjustedEdge(row) ?? edge
  const lane = dealLane(row)
  const actionable = row.kind === 'live' || row.kind === 'liquidatable'

  if (lane === 'cash' && actionable && edge >= MIN_CASH_EDGE) return 3_000_000 + adj
  if (lane === 'cash' && actionable) return 2_000_000 + adj
  if (lane === 'clock') return 1_000_000 + edge - (row.daysUntilLiquidatable ?? 0) * 10
  if (lane === 'dust' && actionable) return 100_000 + edge
  if (lane === 'locked' && actionable) return 50_000 + adj
  if (row.kind === 'upcoming') return edge - 1_000_000
  return edge
}
