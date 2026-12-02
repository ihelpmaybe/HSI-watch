import type { Address } from 'viem'
import { estimateHdrnBuyFill, type QuoteSet } from '../quotes'
import {
  formatCountdown,
  formatShares,
  formatVsPrincipal,
  progressPct,
  usdPerTShare,
  vsPrincipalPct,
} from '../format'
import { ICSA_ADDRESS } from '../hex'
import type { AuctionKind } from './types'

function dealFields(
  bidUsdNum: number | null,
  principalUsdNum: number | null,
  shares: string,
  fillUsdNum: number | null = null,
) {
  const vsPct = vsPrincipalPct(bidUsdNum, principalUsdNum)
  const vsFill = vsPrincipalPct(fillUsdNum ?? bidUsdNum, principalUsdNum)
  const perShareUsd = fillUsdNum ?? bidUsdNum
  return {
    vsPrincipalPct: vsPct,
    vsPrincipalLabel: formatVsPrincipal(vsPct),
    vsPrincipalFillPct: vsFill,
    vsPrincipalFillLabel: formatVsPrincipal(vsFill),
    usdPerTShare: usdPerTShare(perShareUsd, shares),
    tSharesLabel: formatShares(shares),
  }
}

function fillFields(quotes: QuoteSet, bidAmount: bigint) {
  const fill = estimateHdrnBuyFill(quotes, bidAmount)
  return {
    bidFillUsd: fill.fillUsdLabel,
    bidFillUsdNum: fill.fillUsd,
    bidFillSlippageLabel: fill.slippageLabel,
    bidFillNote: fill.note,
    fill,
  }
}

function stakeTiming(lockedDay: number, stakedDays: number, currentDay: number) {
  const served = Math.max(0, Math.min(stakedDays, currentDay - lockedDay))
  return {
    servedDays: served,
    daysRemaining: Math.max(0, stakedDays - served),
    progressPct: progressPct(lockedDay, stakedDays, currentDay),
  }
}

function launchBonusLabel(bonus: number | null): string {
  if (bonus == null || bonus <= 0) return 'none'
  return `${(bonus / 10).toFixed(1)}×`
}

function ownerLabelFor(owner: Address): string {
  if (owner.toLowerCase() === ICSA_ADDRESS.toLowerCase()) return 'Icosa'
  if (owner === '0x0000000000000000000000000000000000000000') return 'In auction (escrow)'
  return 'Other'
}

function urgencyFor(row: {
  kind: AuctionKind
  secondsRemaining: number | null
  outstandingDays: number | null
  daysUntilLiquidatable: number | null
}): string {
  if (row.kind === 'live') {
    const s = row.secondsRemaining ?? 0
    if (s <= 0) return 'ended'
    if (s < 3600) return `${Math.max(1, Math.ceil(s / 60))}m left`
    if (s < 86400) return `${Math.ceil(s / 3600)}h left`
    return formatCountdown(s)
  }
  if (row.kind === 'upcoming') {
    const d = row.daysUntilLiquidatable
    if (d == null) return 'not ready yet'
    return d <= 0 ? 'almost ready' : `ready in ${d}d`
  }
  const d = row.outstandingDays
  if (d == null) return 'ready to start'
  return `${d}d overdue · can start auction`
}

export {
  dealFields,
  fillFields,
  stakeTiming,
  launchBonusLabel,
  ownerLabelFor,
  urgencyFor,
}
