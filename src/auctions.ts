import { BOTH_CHAINS, type ChainKey } from './hex'
import type { QuoteSet } from './quotes'
import { dropLiveTwins, saveAuctionCache } from './auctions/cache'
import { loadChainAuctions } from './auctions/chainLoad'
import { formatCountdown } from './format'
import type { AuctionKind, AuctionLoadResult, AuctionRow } from './auctions/types'

export type { AuctionKind, AuctionLoadResult, AuctionRow } from './auctions/types'
export { loadAuctionCache } from './auctions/cache'

export async function loadAuctions(
  quotesByChain: Record<ChainKey, QuoteSet>,
  chainFilter: ChainKey | 'both' = 'both',
): Promise<AuctionLoadResult> {
  const chains = chainFilter === 'both' ? BOTH_CHAINS : [chainFilter]
  const errors: string[] = []
  const rows: AuctionRow[] = []
  let partial = false

  const parts = await Promise.all(
    chains.map((chain) => loadChainAuctions(chain, quotesByChain[chain])),
  )
  for (const part of parts) {
    rows.push(...part.rows)
    errors.push(...part.errors)
    partial = partial || part.partial
  }

  const unique = dropLiveTwins(rows)
  rows.length = 0
  rows.push(...unique)

  rows.sort((a, b) => {
    const rank = (k: AuctionKind) => (k === 'live' ? 0 : k === 'liquidatable' ? 1 : 2)
    if (a.kind !== b.kind) return rank(a.kind) - rank(b.kind)
    const ap = a.vsPrincipalPct
    const bp = b.vsPrincipalPct
    if (ap != null && bp != null && ap !== bp) return ap - bp
    const au = a.daysUntilLiquidatable
    const bu = b.daysUntilLiquidatable
    if (au != null && bu != null && au !== bu) return au - bu
    return (a.endsAt ?? Number.MAX_SAFE_INTEGER) - (b.endsAt ?? Number.MAX_SAFE_INTEGER)
  })

  const savedAt = saveAuctionCache(rows, partial, errors)
  return { rows, partial, errors, savedAt, fromCache: false }
}

export function formatAuctionCountdown(row: AuctionRow): string {
  if (row.kind === 'liquidatable') {
    return row.outstandingDays != null ? `${row.outstandingDays}d overdue` : 'ready to buy'
  }
  if (row.kind === 'upcoming') {
    return row.daysUntilLiquidatable != null
      ? `ready in ${row.daysUntilLiquidatable}d`
      : 'coming soon'
  }
  return formatCountdown(row.secondsRemaining ?? 0)
}
