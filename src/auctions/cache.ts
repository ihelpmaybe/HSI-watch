import {
  formatShares,
  formatVsPrincipal,
  usdPerTShare,
  vsPrincipalPct,
} from '../format'
import { CACHE_KEY } from './constants'
import type { AuctionLoadResult, AuctionRow } from './types'

interface CacheFile {
  version: 7
  savedAt: string
  rows: AuctionRow[]
  partial?: boolean
  errors?: string[]
}

export function dropLiveTwins(rows: AuctionRow[]): AuctionRow[] {
  const liveKeys = new Set(
    rows.filter((row) => row.kind === 'live').map((row) => `${row.chain}:${row.hsi.toLowerCase()}`),
  )
  return rows.filter(
    (row) => row.kind !== 'liquidatable' || !liveKeys.has(`${row.chain}:${row.hsi.toLowerCase()}`),
  )
}

export function loadAuctionCache(): AuctionLoadResult | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CacheFile
    if (!parsed || parsed.version !== 7 || !Array.isArray(parsed.rows)) return null
    const now = Math.floor(Date.now() / 1000)
    const rows = parsed.rows
      .map((r) => {
        const bidUsdNum = r.bidUsdNum ?? null
        const bidFillUsdNum = r.bidFillUsdNum ?? null
        const principalUsdNum = r.principalUsdNum ?? null
        const icsaExitUsdNum = r.icsaExitUsdNum ?? null
        const vsPct = r.vsPrincipalPct ?? vsPrincipalPct(bidUsdNum, principalUsdNum)
        const vsFill =
          r.vsPrincipalFillPct ?? vsPrincipalPct(bidFillUsdNum, principalUsdNum)
        const vsIcosa =
          r.vsIcosaFillPct ?? vsPrincipalPct(bidFillUsdNum, icsaExitUsdNum)
        const endsAt = r.endsAt
        const secondsRemaining =
          endsAt != null ? Math.max(0, endsAt - now) : null
        return {
          ...r,
          stakedHexNum: r.stakedHexNum ?? (Number(r.stakedHex) || 0),
          tSharesLabel: r.tSharesLabel ?? formatShares(r.shares ?? '0'),
          servedDays: r.servedDays ?? 0,
          daysRemaining: r.daysRemaining ?? 0,
          progressPct: r.progressPct ?? 0,
          launchBonus: r.launchBonus ?? null,
          launchBonusLabel: r.launchBonusLabel ?? '—',
          ownerLabel: r.ownerLabel ?? 'Unknown',
          urgencyLabel: r.urgencyLabel ?? '',
          daysUntilLiquidatable: r.daysUntilLiquidatable ?? null,
          howToBuy: r.howToBuy ?? '',
          hdrnWriteUrl: r.hdrnWriteUrl ?? '',
          buyHdrnUrl: r.buyHdrnUrl ?? '',
          bidUsdNum,
          bidFillUsdNum,
          bidFillUsd: r.bidFillUsd ?? '—',
          bidFillSlippageLabel: r.bidFillSlippageLabel ?? '—',
          bidFillNote: r.bidFillNote ?? '',
          principalUsdNum,
          vsPrincipalPct: vsPct,
          vsPrincipalLabel: r.vsPrincipalLabel ?? formatVsPrincipal(vsPct),
          vsPrincipalFillPct: vsFill,
          vsPrincipalFillLabel: r.vsPrincipalFillLabel ?? formatVsPrincipal(vsFill),
          mintedDays: r.mintedDays ?? null,
          icsaExitAmount: r.icsaExitAmount ?? '—',
          icsaExitUsd: r.icsaExitUsd ?? '—',
          icsaExitUsdNum,
          icsaExitSpotUsd: r.icsaExitSpotUsd ?? '—',
          icsaExitFillNote: r.icsaExitFillNote ?? '',
          vsIcosaFillPct: vsIcosa,
          vsIcosaFillLabel: r.vsIcosaFillLabel ?? formatVsPrincipal(vsIcosa),
          arbEdgeUsd: r.arbEdgeUsd ?? '—',
          arbEdgeUsdNum: r.arbEdgeUsdNum ?? null,
          arbSignal: r.arbSignal ?? '—',
          usdPerTShare: r.usdPerTShare ?? usdPerTShare(bidFillUsdNum ?? bidUsdNum, r.shares ?? '0'),
          secondsRemaining,
          status: r.kind,
        }
      })
      .filter(
        (r) =>
          r.kind === 'liquidatable' ||
          r.kind === 'upcoming' ||
          (r.endsAt != null && r.endsAt > now),
      )
    return {
      rows: dropLiveTwins(rows),
      partial: Boolean(parsed.partial),
      errors: parsed.errors ?? [],
      savedAt: parsed.savedAt,
      fromCache: true,
    }
  } catch {
    return null
  }
}

export function saveAuctionCache(rows: AuctionRow[], partial: boolean, errors: string[]): string {
  const savedAt = new Date().toISOString()
  const file: CacheFile = { version: 7, savedAt, rows, partial, errors }
  localStorage.setItem(CACHE_KEY, JSON.stringify(file))
  return savedAt
}
