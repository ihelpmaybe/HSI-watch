import { formatUnits, type Address, type PublicClient } from 'viem'
import { type ChainKey } from '../hex'
import type { QuoteSet } from '../quotes'
import { money } from '../format'
import { auctionLinks } from '../links'
import { icsaExitFields } from '../icsaExit'
import type { AuctionRow, ListEntry } from './types'
import {
  dealFields,
  fillFields,
  stakeTiming,
  launchBonusLabel,
  ownerLabelFor,
  urgencyFor,
} from './helpers'
import { readHexStake, readLoanShare } from './reads'

export async function enrichLive(
  chain: ChainKey,
  entry: ListEntry,
  quotes: QuoteSet,
  client: PublicClient,
  currentDay: number,
): Promise<AuctionRow | null> {
  const now = Math.floor(Date.now() / 1000)
  const secondsRemaining = Math.max(0, entry.endsAt - now)
  if (secondsRemaining <= 0) return null

  const stake = await readHexStake(client, entry.hsi)
  let stakedHex = '—'
  let stakedHexNum = 0
  let shares = '0'
  let stakedDays = 0
  let lockedDay = 0
  let stakeId = 0
  let timing = { servedDays: 0, daysRemaining: 0, progressPct: 0 }
  let launchBonus: number | null = null
  let mintedDays: number | null = null
  let principalUsdNum: number | null = null

  if (stake) {
    stakeId = stake.stakeId
    const hex = Number(formatUnits(stake.hearts, 8))
    stakedHex = hex.toFixed(2)
    stakedHexNum = hex
    shares = stake.shares.toString()
    lockedDay = stake.lockedDay
    stakedDays = stake.stakedDays
    timing = stakeTiming(lockedDay, stakedDays, currentDay)
    if (quotes.hexUsd != null && Number.isFinite(hex)) {
      principalUsdNum = hex * quotes.hexUsd
    }
    const loan = await readLoanShare(client, stakeId)
    if (loan) {
      launchBonus = loan.launchBonus
      mintedDays = loan.mintedDays
    }
  }

  const bidHdrnNum = Number(formatUnits(entry.bidAmount, 9))
  const bidUsdNum =
    quotes.hdrnUsd != null && Number.isFinite(bidHdrnNum)
      ? bidHdrnNum * quotes.hdrnUsd
      : null
  const { fill, ...bidFill } = fillFields(quotes, entry.bidAmount)
  const links = auctionLinks(chain, 'live', {
    hsi: entry.hsi,
    stakeId,
    hsiIndex: null,
    liquidationId: entry.id,
    bidAmountWei: entry.bidAmount,
  })
  const escrow = '0x0000000000000000000000000000000000000000' as Address
  const urgencyLabel = urgencyFor({
    kind: 'live',
    secondsRemaining,
    outstandingDays: null,
    daysUntilLiquidatable: null,
  })
  const exit = icsaExitFields(quotes, {
    shares: BigInt(shares || '0'),
    stakedDays,
    mintedDays,
    launchBonus,
    bidFillUsd: fill.fillUsd,
  })

  return {
    chain,
    kind: 'live',
    liquidationId: entry.id,
    hsiIndex: null,
    stakeId,
    hsi: entry.hsi,
    owner: escrow,
    ownerLabel: ownerLabelFor(escrow),
    bidAmount: entry.bidAmount.toString(),
    bidHdrn: bidHdrnNum.toLocaleString(undefined, { maximumFractionDigits: 2 }),
    bidUsd: bidUsdNum != null ? money(bidUsdNum) : '—',
    bidUsdNum,
    bidLabel: 'Current bid',
    ...bidFill,
    ...exit,
    liquidator: entry.liquidator,
    liquidationStart: entry.liquidationStart,
    endOffset: entry.endOffset,
    endsAt: entry.endsAt,
    secondsRemaining,
    status: 'live',
    stakedHex,
    stakedHexNum,
    shares,
    stakedDays,
    lockedDay,
    ...timing,
    launchBonus,
    launchBonusLabel: launchBonusLabel(launchBonus),
    principalUsd: principalUsdNum != null ? money(principalUsdNum) : '—',
    principalUsdNum,
    ...dealFields(bidUsdNum, principalUsdNum, shares, fill.fillUsd),
    outstandingDays: null,
    daysUntilLiquidatable: null,
    urgencyLabel,
    ...links,
  }
}
