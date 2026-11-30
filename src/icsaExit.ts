import { formatUnits } from 'viem'
import { money, vsPrincipalPct, formatVsPrincipal } from './format'
import type { QuoteSet } from './quotes'
import { estimateExactInUsd } from './quotes'

/**
 * Icosa `hexStakeSell` payout (ICSA wei, 9 decimals).
 * borrowableHdrn = T-Shares × (stakedDays − mintedDays)
 * base = borrowableHdrn / (HEX.shareRate / 10)
 * × (1000 + launchBonus) / 1000
 * × 1.10 if stakedDays === 5555
 */
export function estimateHexStakeSellIcosa(opts: {
  shares: bigint
  stakedDays: number
  mintedDays: number
  launchBonus: number
  shareRate: bigint | null
}): {
  icsaWei: bigint | null
  icsaLabel: string
  borrowableHdrn: bigint | null
  note: string
} {
  const { shares, stakedDays, mintedDays, launchBonus, shareRate } = opts
  if (shareRate == null || shareRate < 10n) {
    return { icsaWei: null, icsaLabel: '—', borrowableHdrn: null, note: 'No shareRate' }
  }
  const remain = stakedDays - mintedDays
  if (remain <= 0 || shares <= 0n) {
    return { icsaWei: null, icsaLabel: '—', borrowableHdrn: 0n, note: 'No borrowable HDRN left' }
  }

  const borrowableHdrn = shares * BigInt(remain)
  const payout = borrowableHdrn / (shareRate / 10n)
  if (payout <= 0n) {
    return { icsaWei: null, icsaLabel: '—', borrowableHdrn, note: 'Payout rounds to 0' }
  }

  const hlBonus = (payout * BigInt(1000 + Math.max(0, launchBonus))) / 1000n - payout
  const qcBonus = stakedDays === 5555 ? (payout * 110n) / 100n - payout : 0n
  const icsaWei = payout + hlBonus + qcBonus

  return {
    icsaWei,
    icsaLabel: Number(formatUnits(icsaWei, 9)).toLocaleString(undefined, {
      maximumFractionDigits: 2,
    }),
    borrowableHdrn,
    note: stakedDays === 5555 ? 'incl. 5555d QC + launch bonus' : 'incl. launch bonus',
  }
}

export function icsaExitFields(
  quotes: QuoteSet,
  opts: {
    shares: bigint
    stakedDays: number
    mintedDays: number | null
    launchBonus: number | null
    bidFillUsd: number | null
  },
) {
  const sell = estimateHexStakeSellIcosa({
    shares: opts.shares,
    stakedDays: opts.stakedDays,
    mintedDays: opts.mintedDays ?? 0,
    launchBonus: opts.launchBonus ?? 0,
    shareRate: quotes.shareRate,
  })

  const spotUsd =
    sell.icsaWei != null && quotes.icsaUsd != null
      ? (Number(sell.icsaWei) / 1e9) * quotes.icsaUsd
      : null

  const fill =
    sell.icsaWei != null
      ? estimateExactInUsd(quotes.icsaSell, sell.icsaWei, spotUsd)
      : {
          fillUsd: null,
          fillUsdLabel: '—',
          slippageLabel: '—',
          ok: false,
          note: sell.note,
        }

  const exitUsd = fill.fillUsd ?? spotUsd
  const vsFill = vsPrincipalPct(opts.bidFillUsd, exitUsd)
  // Reuse vsPrincipalPct as (cost − exit) / exit — negative means cost below exit (edge)
  const edgeUsd =
    opts.bidFillUsd != null && exitUsd != null && Number.isFinite(opts.bidFillUsd) && Number.isFinite(exitUsd)
      ? exitUsd - opts.bidFillUsd
      : null

  return {
    mintedDays: opts.mintedDays,
    icsaExitAmount: sell.icsaLabel,
    icsaExitUsd: exitUsd != null ? money(exitUsd) : '—',
    icsaExitUsdNum: exitUsd,
    icsaExitSpotUsd: spotUsd != null ? money(spotUsd) : '—',
    icsaExitFillNote: fill.ok
      ? `${fill.slippageLabel} · ${fill.note}`
      : fill.note || sell.note,
    vsIcosaFillPct: vsFill,
    vsIcosaFillLabel: formatVsPrincipal(vsFill),
    arbEdgeUsd: edgeUsd != null ? money(edgeUsd) : '—',
    arbEdgeUsdNum: edgeUsd,
    arbSignal:
      edgeUsd == null
        ? '—'
        : edgeUsd > 0
          ? 'Looks profitable'
          : edgeUsd < 0
            ? 'Looks unprofitable'
            : 'Break even',
  }
}
