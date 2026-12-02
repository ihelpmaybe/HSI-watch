import type {
  ExactInFillEstimate,
  ExactInSellPool,
  HdrnFillEstimate,
  QuoteSet,
} from './quotes'
import { money } from './format'

function finite(n: number | null | undefined): number | null {
  return n != null && Number.isFinite(n) && n > 0 ? n : null
}

/** UniV2 amountIn for exact amountOut (0.3% fee). */
function amountInForExactOut(reserveIn: bigint, reserveOut: bigint, amountOut: bigint): bigint | null {
  if (amountOut <= 0n || amountOut >= reserveOut || reserveIn <= 0n) return null
  return (reserveIn * amountOut * 1000n) / ((reserveOut - amountOut) * 997n) + 1n
}

/** UniV2 amountOut for exact amountIn (0.3% fee). */
function amountOutForExactIn(reserveIn: bigint, reserveOut: bigint, amountIn: bigint): bigint | null {
  if (amountIn <= 0n || reserveIn <= 0n || reserveOut <= 0n) return null
  const num = amountIn * 997n * reserveOut
  const den = reserveIn * 1000n + amountIn * 997n
  if (den === 0n) return null
  return num / den
}

/** USD proceeds selling `tokenWei` (9 dec) into the pool (fee + impact). */
export function estimateExactInUsd(
  pool: ExactInSellPool | null,
  tokenWei: bigint,
  spotUsd: number | null,
): ExactInFillEstimate {
  if (!pool) {
    return {
      spotUsd,
      fillUsd: null,
      fillUsdLabel: '—',
      slippagePct: null,
      slippageLabel: '—',
      ok: false,
      note: 'No sell pool',
    }
  }
  const amountOut = amountOutForExactIn(pool.tokenReserve, pool.quoteReserve, tokenWei)
  if (amountOut == null || amountOut <= 0n) {
    return {
      spotUsd,
      fillUsd: null,
      fillUsdLabel: 'unfillable',
      slippagePct: null,
      slippageLabel: '—',
      ok: false,
      note: `Exceeds ${pool.route} depth`,
    }
  }
  const quoteWhole = Number(amountOut) / 10 ** pool.quoteDecimals
  const fillUsd = finite(quoteWhole * pool.quoteUsd)
  if (fillUsd == null) {
    return {
      spotUsd,
      fillUsd: null,
      fillUsdLabel: '—',
      slippagePct: null,
      slippageLabel: '—',
      ok: false,
      note: 'Bad quote USD',
    }
  }
  const slippagePct =
    spotUsd != null && spotUsd > 0 ? ((fillUsd - spotUsd) / spotUsd) * 100 : null
  return {
    spotUsd,
    fillUsd,
    fillUsdLabel: money(fillUsd),
    slippagePct,
    slippageLabel:
      slippagePct == null
        ? '—'
        : `${slippagePct >= 0 ? '+' : ''}${slippagePct.toFixed(slippagePct >= 10 ? 0 : 2)}% vs spot`,
    ok: true,
    note: pool.route,
  }
}

/**
 * Cost to buy `hdrnWei` HDRN from the primary pool, in USD (includes ~0.3% LP fee + price impact).
 */
export function estimateHdrnBuyFill(quotes: QuoteSet, hdrnWei: bigint): HdrnFillEstimate {
  const spotUsd =
    quotes.hdrnUsd != null && Number.isFinite(quotes.hdrnUsd)
      ? (Number(hdrnWei) / 1e9) * quotes.hdrnUsd
      : null

  const pool = quotes.hdrnBuy
  if (!pool) {
    return {
      spotUsd,
      fillUsd: null,
      fillUsdLabel: '—',
      slippagePct: null,
      slippageLabel: '—',
      ok: false,
      note: 'No HDRN pool',
    }
  }

  const amountIn = amountInForExactOut(pool.quoteReserve, pool.hdrnReserve, hdrnWei)
  if (amountIn == null) {
    return {
      spotUsd,
      fillUsd: null,
      fillUsdLabel: 'unfillable',
      slippagePct: null,
      slippageLabel: '—',
      ok: false,
      note: `Exceeds ${pool.route} depth`,
    }
  }

  const quoteWhole = Number(amountIn) / 10 ** pool.quoteDecimals
  const fillUsd = finite(quoteWhole * pool.quoteUsd)
  if (fillUsd == null) {
    return {
      spotUsd,
      fillUsd: null,
      fillUsdLabel: '—',
      slippagePct: null,
      slippageLabel: '—',
      ok: false,
      note: 'Bad quote USD',
    }
  }

  const slippagePct =
    spotUsd != null && spotUsd > 0 ? ((fillUsd - spotUsd) / spotUsd) * 100 : null

  return {
    spotUsd,
    fillUsd,
    fillUsdLabel: money(fillUsd),
    slippagePct,
    slippageLabel:
      slippagePct == null
        ? '—'
        : `${slippagePct >= 0 ? '+' : ''}${slippagePct.toFixed(slippagePct >= 10 ? 0 : 2)}% vs spot`,
    ok: true,
    note: pool.route,
  }
}
