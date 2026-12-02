import { formatUnits, getAddress, type PublicClient } from 'viem'
import {
  CHAINS,
  HDRN_ADDRESS,
  HDRN_READ_ABI,
  HEX_ADDRESS,
  HEX_READ_ABI,
  HSIM_ABI,
  HSIM_ADDRESS,
  ICSA_ADDRESS,
  LOAN_DEFAULT_THRESHOLD,
  LOAN_PAYMENT_WINDOW,
  type ChainKey,
} from '../hex'
import type { QuoteSet } from '../quotes'
import { money } from '../format'
import { auctionLinks } from '../links'
import { icsaExitFields } from '../icsaExit'
import type { AuctionKind, AuctionRow } from './types'
import {
  dealFields,
  fillFields,
  stakeTiming,
  launchBonusLabel,
  ownerLabelFor,
  urgencyFor,
} from './helpers'
import { readHexStake, readLoanShare, startingBidHdrn } from './reads'

export async function loadIcosaLiquidatable(
  chain: ChainKey,
  quotes: QuoteSet,
  client: PublicClient,
): Promise<{ rows: AuctionRow[]; error?: string }> {
  let hexDay = 0
  let hdrnDay = 0
  try {
    ;[hexDay, hdrnDay] = await Promise.all([
      client
        .readContract({
          address: HEX_ADDRESS,
          abi: HEX_READ_ABI,
          functionName: 'currentDay',
        })
        .then(Number),
      client
        .readContract({
          address: HDRN_ADDRESS,
          abi: HDRN_READ_ABI,
          functionName: 'currentDay',
        })
        .then(Number),
    ])
  } catch {
    return { rows: [], error: `${CHAINS[chain].short}: day clocks failed` }
  }

  let count = 0
  try {
    count = Number(
      await client.readContract({
        address: HSIM_ADDRESS,
        abi: HSIM_ABI,
        functionName: 'hsiCount',
        args: [ICSA_ADDRESS],
      }),
    )
  } catch {
    return { rows: [], error: `${CHAINS[chain].short}: Icosa HSI list failed` }
  }

  const rows: AuctionRow[] = []
  for (let i = 0; i < count; i += 1) {
    try {
      const hsi = getAddress(
        await client.readContract({
          address: HSIM_ADDRESS,
          abi: HSIM_ABI,
          functionName: 'hsiLists',
          args: [ICSA_ADDRESS, BigInt(i)],
        }),
      )
      const stake = await readHexStake(client, hsi)
      if (!stake) continue
      const loan = await readLoanShare(client, stake.stakeId)
      if (!loan?.isLoaned) continue

      const loanTermPaid = loan.paymentsMade * LOAN_PAYMENT_WINDOW
      // Loan default uses Hedron day clock, not HEX day.
      const outstanding = hdrnDay - loan.loanStart - loanTermPaid
      if (outstanding < 0) continue

      const inDefault = outstanding >= LOAN_DEFAULT_THRESHOLD
      const kind: AuctionKind = inDefault ? 'liquidatable' : 'upcoming'
      const daysUntilLiquidatable = inDefault
        ? 0
        : Math.max(0, LOAN_DEFAULT_THRESHOLD - outstanding)

      const bidAmount = startingBidHdrn(
        stake.shares,
        loan.loanedDays,
        loan.paymentsMade,
        loan.interestRate,
        Math.max(outstanding, LOAN_DEFAULT_THRESHOLD),
      )
      const hex = Number(formatUnits(stake.hearts, 8))
      const principalUsdNum =
        quotes.hexUsd != null && Number.isFinite(hex) ? hex * quotes.hexUsd : null
      const bidHdrnNum = Number(formatUnits(bidAmount, 9))
      const bidUsdNum =
        quotes.hdrnUsd != null && Number.isFinite(bidHdrnNum)
          ? bidHdrnNum * quotes.hdrnUsd
          : null
      const { fill, ...bidFill } = fillFields(quotes, bidAmount)
      const shares = stake.shares.toString()
      const links = auctionLinks(chain, kind, {
        hsi,
        stakeId: stake.stakeId,
        hsiIndex: i,
        liquidationId: null,
        bidAmountWei: bidAmount,
      })
      const timing = stakeTiming(stake.lockedDay, stake.stakedDays, hexDay)
      const urgencyLabel = urgencyFor({
        kind,
        secondsRemaining: null,
        outstandingDays: inDefault ? outstanding : outstanding,
        daysUntilLiquidatable: inDefault ? null : daysUntilLiquidatable,
      })
      const exit = icsaExitFields(quotes, {
        shares: stake.shares,
        stakedDays: stake.stakedDays,
        mintedDays: loan.mintedDays,
        launchBonus: loan.launchBonus,
        bidFillUsd: fill.fillUsd,
      })

      rows.push({
        chain,
        kind,
        liquidationId: null,
        hsiIndex: i,
        stakeId: stake.stakeId,
        hsi,
        owner: ICSA_ADDRESS,
        ownerLabel: ownerLabelFor(ICSA_ADDRESS),
        bidAmount: bidAmount.toString(),
        bidHdrn: bidHdrnNum.toLocaleString(undefined, { maximumFractionDigits: 0 }),
        bidUsd: bidUsdNum != null ? money(bidUsdNum) : '—',
        bidUsdNum,
        bidLabel: inDefault ? 'Est. starting bid' : 'Est. bid once liquidatable',
        ...bidFill,
        ...exit,
        liquidator: null,
        liquidationStart: null,
        endOffset: null,
        endsAt: null,
        secondsRemaining: null,
        status: kind,
        stakedHex: hex.toFixed(2),
        stakedHexNum: hex,
        shares,
        stakedDays: stake.stakedDays,
        lockedDay: stake.lockedDay,
        ...timing,
        launchBonus: loan.launchBonus,
        launchBonusLabel: launchBonusLabel(loan.launchBonus),
        principalUsd: principalUsdNum != null ? money(principalUsdNum) : '—',
        principalUsdNum,
        ...dealFields(bidUsdNum, principalUsdNum, shares, fill.fillUsd),
        outstandingDays: outstanding,
        daysUntilLiquidatable: inDefault ? 0 : daysUntilLiquidatable,
        urgencyLabel,
        ...links,
      })
    } catch {
      /* skip bad HSI */
    }
  }

  return { rows }
}
