import { formatUnits } from 'viem'
import { money, compactNumber, tokenMoney } from './format'
import type { QuoteSet } from './quotes'
import { estimateExactInUsd } from './quotes'
import { estimateHexStakeSellIcosa } from './icsaExit'

/** HEX Longer/Bigger Pays Better constants (StakeableToken.sol). */
const LPB_D = 1820n
const LPB_H = 150n * 10n ** 15n
const LPB_D_CAP_DAYS = 3640
const SHARE_RATE_SCALE = 100_000n

/** Hearts credited after LPB+BPB combined bonus (before ÷ shareRate). */
export function hexBonusHearts(hearts: bigint, stakedDays: number): bigint {
  if (hearts <= 0n || stakedDays < 1) return 0n
  const cappedExtraDays =
    stakedDays > 1 ? BigInt(Math.min(stakedDays - 1, LPB_D_CAP_DAYS)) : 0n
  const cappedHearts = hearts <= LPB_H ? hearts : LPB_H
  const combined =
    (hearts * (cappedExtraDays * LPB_H + cappedHearts * LPB_D)) / (LPB_D * LPB_H)
  return hearts + combined
}

/** HEX `stakeStart` share count. */
export function estimateStakeShares(
  hearts: bigint,
  stakedDays: number,
  shareRate: bigint | null,
): bigint | null {
  if (shareRate == null || shareRate < 1n || hearts <= 0n) return null
  const credited = hexBonusHearts(hearts, stakedDays)
  return (credited * SHARE_RATE_SCALE) / shareRate
}

export type CreateHsiStance = 'make_hsi' | 'buy_icsa' | 'neutral' | 'unknown'

export interface CreateHsiArbEstimate {
  hexAmount: number
  stakedDays: number
  hexCostUsd: number | null
  hexCostLabel: string
  shares: bigint | null
  tSharesLabel: string
  icsaAmount: string
  icsaAmountNum: number | null
  icsaExitUsd: number | null
  icsaExitLabel: string
  icsaSpotUsd: number | null
  icsaSpotLabel: string
  /** HEX cost ÷ ICSA minted — breakeven ICSA price for make-HSI. */
  icsaImpliedUsd: number | null
  icsaImpliedLabel: string
  /** How much cheaper spot ICSA is vs HEX-implied (positive = ICSA undervalued). */
  icsaUndervaluedPct: number | null
  edgeUsd: number | null
  edgeLabel: string
  edgePct: number | null
  recommend: boolean
  stance: CreateHsiStance
  summary: string
  tip: string
  steps: string
  note: string
}

/**
 * Buy HEX → stake as HSI (5555d default) → Icosa `hexStakeSell` → sell ICSA.
 * Launch bonus assumed 0 for new HSIs today.
 */
export function estimateCreateHsiArb(
  quotes: QuoteSet,
  hexAmount = 10_000,
  stakedDays = 5555,
): CreateHsiArbEstimate {
  const hearts = BigInt(Math.round(hexAmount * 1e8))
  const shares = estimateStakeShares(hearts, stakedDays, quotes.shareRate)
  const hexCostUsd =
    quotes.hexUsd != null && Number.isFinite(quotes.hexUsd) ? hexAmount * quotes.hexUsd : null

  const sell =
    shares != null
      ? estimateHexStakeSellIcosa({
          shares,
          stakedDays,
          mintedDays: 0,
          launchBonus: 0,
          shareRate: quotes.shareRate,
        })
      : { icsaWei: null, icsaLabel: '—', borrowableHdrn: null, note: 'No shares' }

  const icsaAmountNum = sell.icsaWei != null ? Number(sell.icsaWei) / 1e9 : null
  const spotUsd =
    icsaAmountNum != null && quotes.icsaUsd != null ? icsaAmountNum * quotes.icsaUsd : null
  const fill =
    sell.icsaWei != null
      ? estimateExactInUsd(quotes.icsaSell, sell.icsaWei, spotUsd)
      : { fillUsd: null, fillUsdLabel: '—', ok: false, note: sell.note, slippageLabel: '—' }

  const icsaExitUsd = fill.fillUsd ?? spotUsd
  const edgeUsd =
    hexCostUsd != null && icsaExitUsd != null ? icsaExitUsd - hexCostUsd : null
  const edgePct =
    edgeUsd != null && hexCostUsd != null && hexCostUsd > 0
      ? (edgeUsd / hexCostUsd) * 100
      : null
  const recommend = edgeUsd != null && edgeUsd > 0.5 && (edgePct == null || edgePct > 2)

  const icsaImpliedUsd =
    hexCostUsd != null && icsaAmountNum != null && icsaAmountNum > 0
      ? hexCostUsd / icsaAmountNum
      : null
  const icsaSpotUsd = quotes.icsaUsd
  const icsaUndervaluedPct =
    icsaImpliedUsd != null && icsaSpotUsd != null && icsaImpliedUsd > 0
      ? ((icsaImpliedUsd - icsaSpotUsd) / icsaImpliedUsd) * 100
      : null

  let stance: CreateHsiStance = 'unknown'
  if (recommend) stance = 'make_hsi'
  else if (icsaUndervaluedPct != null && icsaUndervaluedPct >= 50) stance = 'buy_icsa'
  else if (edgeUsd != null) stance = 'neutral'

  const tSharesLabel =
    shares == null ? '—' : compactNumber(Number(formatUnits(shares, 12)), 2)

  let summary: string
  let tip: string
  if (edgeUsd == null) {
    summary = 'Need live HEX + ICSA prices to check this path.'
    tip = ''
  } else if (recommend) {
    summary = `Making a ${compactNumber(hexAmount, 0)} HEX HSI and selling it to Icosa looks profitable.`
    tip = 'ICSA is rich vs the HEX you put in — minting and selling can make sense.'
  } else if (stance === 'buy_icsa') {
    summary =
      'ICSA looks cheap vs HEX — don’t make an HSI to sell. Prefer buying/holding ICSA instead.'
    tip =
      icsaImpliedUsd != null && icsaSpotUsd != null
        ? `HEX-in implies ~${tokenMoney(icsaImpliedUsd)} per ICSA for breakeven; spot is ${tokenMoney(icsaSpotUsd)} (${icsaUndervaluedPct!.toFixed(0)}% cheaper). Selling HEX into that burns value.`
        : 'Icosa pays too little ICSA for the HEX you’d lock.'
  } else if (edgeUsd > 0) {
    summary = 'Small edge only — fees / slippage may eat it.'
    tip = 'Close to flat; not a clear make-HSI signal.'
  } else {
    summary = 'Not a make-HSI moment — ICSA cash-out is below the HEX cost.'
    tip = 'You’d be swapping richer HEX for thinner ICSA.'
  }

  return {
    hexAmount,
    stakedDays,
    hexCostUsd,
    hexCostLabel: hexCostUsd != null ? money(hexCostUsd) : '—',
    shares,
    tSharesLabel,
    icsaAmount: sell.icsaLabel,
    icsaAmountNum,
    icsaExitUsd,
    icsaExitLabel: icsaExitUsd != null ? money(icsaExitUsd) : '—',
    icsaSpotUsd,
    icsaSpotLabel: tokenMoney(icsaSpotUsd),
    icsaImpliedUsd,
    icsaImpliedLabel: tokenMoney(icsaImpliedUsd),
    icsaUndervaluedPct,
    edgeUsd,
    edgeLabel: edgeUsd != null ? money(edgeUsd) : '—',
    edgePct,
    recommend,
    stance,
    summary,
    tip,
    steps:
      stance === 'buy_icsa'
        ? 'When ICSA is this cheap vs HEX, prefer ICSA on PulseX (or hold it). Making an HSI to sell would lock expensive HEX for cheap ICSA.'
        : 'Buy HEX → make HSI (5555d) on Hedron/Icosa → tokenize if needed → Icosa hexStakeSell → sell ICSA.',
    note: fill.ok
      ? `${fill.slippageLabel} · ${fill.note} · new HSI launch bonus assumed 0`
      : sell.note,
  }
}
