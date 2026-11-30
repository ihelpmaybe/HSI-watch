import { formatUnits } from 'viem'
import { HDRN_ADDRESS, type ChainKey } from './hex'

/** Best-effort deep links — Hedron/Icosa SPAs don't expose stable per-HSI routes. */
export function auctionLinks(
  chain: ChainKey,
  kind: 'live' | 'liquidatable' | 'upcoming',
  opts: {
    hsi: string
    stakeId: number
    hsiIndex: number | null
    liquidationId: number | null
    bidAmountWei?: bigint
  },
) {
  const hdrnExplorer =
    chain === 'ethereum'
      ? `https://etherscan.io/address/${HDRN_ADDRESS}#writeContract`
      : `https://scan.pulsechain.com/address/${HDRN_ADDRESS}?tab=write_contract`

  const explorerUrl =
    chain === 'ethereum'
      ? `https://etherscan.io/address/${opts.hsi}`
      : `https://scan.pulsechain.com/address/${opts.hsi}`

  const bidWhole =
    opts.bidAmountWei != null
      ? formatUnits(opts.bidAmountWei, 9)
      : null

  const buyHdrnUrl =
    chain === 'ethereum'
      ? `https://app.uniswap.org/swap?chain=mainnet&outputCurrency=${HDRN_ADDRESS}${
          bidWhole ? `&exactField=output&exactAmount=${bidWhole}` : ''
        }`
      : `https://pulsex.com/#/swap?outputCurrency=${HDRN_ADDRESS}${
          bidWhole ? `&exactField=output&exactAmount=${bidWhole}` : ''
        }`

  let howToBuy: string
  if (kind === 'upcoming') {
    howToBuy =
      'Not ready yet. When it becomes “Ready to buy,” you’ll: buy Hedron (HDRN) → start the auction on Hedron → win → then either keep the HEX stake or sell it to Icosa for ICSA.'
  } else if (kind === 'liquidatable') {
    howToBuy = `Simple steps: 1) Buy the Hedron (HDRN) shown below  2) On Hedron, start this auction (loanLiquidate with Icosa index ${opts.hsiIndex ?? '?'})  3) Win the 24h auction  4) Optional cash-out: sell the HSI to Icosa for ICSA, then sell ICSA.`
  } else {
    howToBuy = `Bidding is open (#${opts.liquidationId ?? '?'}). 1) Buy enough Hedron (HDRN) to beat the current bid  2) Place your bid on Hedron  3) After the timer, claim the HSI  4) Keep the HEX stake, or sell it to Icosa for ICSA.`
  }

  return {
    hedronUrl: 'https://hedron.pro/#/dapp',
    icosaUrl: 'https://app.icosa.pro/apps/hex',
    explorerUrl,
    hdrnWriteUrl: hdrnExplorer,
    buyHdrnUrl,
    howToBuy,
  }
}
