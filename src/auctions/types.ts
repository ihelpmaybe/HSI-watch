import type { Address } from 'viem'
import type { ChainKey } from '../hex'

export type AuctionKind = 'live' | 'liquidatable' | 'upcoming'

export interface AuctionRow {
  chain: ChainKey
  kind: AuctionKind
  liquidationId: number | null
  hsiIndex: number | null
  stakeId: number
  hsi: Address
  owner: Address
  ownerLabel: string
  bidAmount: string
  bidHdrn: string
  bidUsd: string
  bidUsdNum: number | null
  bidLabel: string
  /** USD to buy bid-sized HDRN from the main pool (fee + impact). */
  bidFillUsd: string
  bidFillUsdNum: number | null
  bidFillSlippageLabel: string
  bidFillNote: string
  vsPrincipalFillPct: number | null
  vsPrincipalFillLabel: string
  mintedDays: number | null
  icsaExitAmount: string
  icsaExitUsd: string
  icsaExitUsdNum: number | null
  icsaExitSpotUsd: string
  icsaExitFillNote: string
  vsIcosaFillPct: number | null
  vsIcosaFillLabel: string
  arbEdgeUsd: string
  arbEdgeUsdNum: number | null
  arbSignal: string
  buyHdrnUrl: string
  liquidator: Address | null
  liquidationStart: number | null
  endOffset: number | null
  endsAt: number | null
  secondsRemaining: number | null
  status: AuctionKind
  stakedHex: string
  stakedHexNum: number
  shares: string
  tSharesLabel: string
  stakedDays: number
  lockedDay: number
  servedDays: number
  daysRemaining: number
  progressPct: number
  launchBonus: number | null
  launchBonusLabel: string
  principalUsd: string
  principalUsdNum: number | null
  /** (bid − principal) / principal × 100. Negative = discount. */
  vsPrincipalPct: number | null
  vsPrincipalLabel: string
  usdPerTShare: string
  outstandingDays: number | null
  daysUntilLiquidatable: number | null
  urgencyLabel: string
  howToBuy: string
  hedronUrl: string
  icosaUrl: string
  explorerUrl: string
  hdrnWriteUrl: string
}

export interface AuctionLoadResult {
  rows: AuctionRow[]
  partial: boolean
  errors: string[]
  savedAt: string
  fromCache: boolean
}

export interface ListEntry {
  id: number
  liquidationStart: number
  hsi: Address
  bidAmount: bigint
  liquidator: Address
  endOffset: number
  endsAt: number
}
