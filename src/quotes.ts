import { type Address, type PublicClient } from 'viem'
import { type ChainKey } from './hex'
import { publicClientFor } from './rpc'
import { money } from './format'

export interface HdrnBuyPool {
  /** HDRN reserve (token out when buying HDRN). */
  hdrnReserve: bigint
  /** Quote token reserve (WETH / WPLS in). */
  quoteReserve: bigint
  quoteDecimals: number
  /** USD per 1 whole quote token. */
  quoteUsd: number
  quoteSymbol: string
  route: string
}

/** UniV2 pool for selling a 9-decimal token (ICSA) into a quote asset. */
export interface ExactInSellPool {
  tokenReserve: bigint
  quoteReserve: bigint
  quoteDecimals: number
  quoteUsd: number
  quoteSymbol: string
  route: string
}

export interface QuoteSet {
  hexUsd: number | null
  hdrnUsd: number | null
  icsaUsd: number | null
  /** HEX globals.shareRate (uint40). */
  shareRate: bigint | null
  source: string
  hdrnBuy: HdrnBuyPool | null
  icsaSell: ExactInSellPool | null
}

export interface HdrnFillEstimate {
  spotUsd: number | null
  fillUsd: number | null
  fillUsdLabel: string
  slippagePct: number | null
  slippageLabel: string
  ok: boolean
  note: string
}

export interface ExactInFillEstimate {
  spotUsd: number | null
  fillUsd: number | null
  fillUsdLabel: string
  slippagePct: number | null
  slippageLabel: string
  ok: boolean
  note: string
}

const PAIR_ABI = [
  {
    type: 'function',
    name: 'getReserves',
    stateMutability: 'view',
    inputs: [],
    outputs: [
      { name: 'reserve0', type: 'uint112' },
      { name: 'reserve1', type: 'uint112' },
      { name: 'blockTimestampLast', type: 'uint32' },
    ],
  },
  {
    type: 'function',
    name: 'token0',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ type: 'address' }],
  },
] as const

const CHAINLINK_ABI = [
  {
    type: 'function',
    name: 'latestRoundData',
    stateMutability: 'view',
    inputs: [],
    outputs: [
      { name: 'roundId', type: 'uint80' },
      { name: 'answer', type: 'int256' },
      { name: 'startedAt', type: 'uint256' },
      { name: 'updatedAt', type: 'uint256' },
      { name: 'answeredInRound', type: 'uint80' },
    ],
  },
  {
    type: 'function',
    name: 'decimals',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ type: 'uint8' }],
  },
] as const

const HEX = '0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39' as const
const HDRN = '0x3819f64f282bf135d62168C1e513280dAF905e06' as const
const ICSA = '0xfc4913214444aF5c715cc9F7b52655e788A569ed' as const
const WETH = '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2' as const
const USDC_ETH = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48' as const
const WPLS = '0xA1077a294dDE1B09bB078844df40758a5D0f9a27' as const
const USDC_PLS = '0x15D38573d2feeb82e7ad5187aB8c1D52810B1f07' as const
const CHAINLINK_ETH_USD = '0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419' as const

const PAIRS = {
  ethereum: {
    hexUsdc: '0xF6DCdce0ac3001B2f67F750bc64ea5beB37B5824' as Address,
    hexWeth: '0x55D5c232D921B9eAA6b37b5845E439aCD04b4DBa' as Address,
    hdrnHex: '0x035a397725D3c9fc5Ddd3E56066B7b64C749014e' as Address,
    hdrnWeth: '0x319E128C8FEbD6CE7eA0d4C51992a48040719758' as Address,
    icsaHex: '0xBAaf3b7A0b9dE67de3097420d31800A885db6b41' as Address,
    icsaWeth: '0x11CB3894897C1b0BDa130839EB2B2164278c4AaB' as Address,
  },
  pulsechain: {
    hexWpls: '0x19BB45a7270177e303DEe6eAA6F5Ad700812bA98' as Address,
    hdrnWpls: '0xbaE2b1aC914255AbE40eBE308458D592A0A9F44b' as Address,
    hdrnHex: '0xa67F04E03194F3A1064f4FF4FF0f0f0144fD5EfF' as Address,
    icsaWpls: '0x91454D72cFBA6190aC71D539d26eD40B6531BFE9' as Address,
    icsaHex: '0xe5bb65e7a384D2671C96cfE1Ee9663F7B03a573e' as Address,
    wplsUsdc: '0x6753560538ECa67617A9Ce605178F788bE7E524E' as Address,
  },
} as const

function empty(source = 'none'): QuoteSet {
  return {
    hexUsd: null,
    hdrnUsd: null,
    icsaUsd: null,
    shareRate: null,
    source,
    hdrnBuy: null,
    icsaSell: null,
  }
}

function finite(n: number | null | undefined): number | null {
  return n != null && Number.isFinite(n) && n > 0 ? n : null
}

async function pairSpot(
  client: PublicClient,
  pair: Address,
  base: Address,
  quote: Address,
  baseDecimals: number,
  quoteDecimals: number,
): Promise<number | null> {
  try {
    const [token0, reserves] = await Promise.all([
      client.readContract({ address: pair, abi: PAIR_ABI, functionName: 'token0' }),
      client.readContract({ address: pair, abi: PAIR_ABI, functionName: 'getReserves' }),
    ])
    const r0 = reserves[0]
    const r1 = reserves[1]
    const baseIs0 = token0.toLowerCase() === base.toLowerCase()
    const quoteIs0 = token0.toLowerCase() === quote.toLowerCase()
    if (!baseIs0 && !quoteIs0) return null
    const baseRaw = baseIs0 ? r0 : r1
    const quoteRaw = baseIs0 ? r1 : r0
    if (baseRaw === 0n) return null
    const fixed =
      (quoteRaw * 10n ** BigInt(18 + baseDecimals)) / (baseRaw * 10n ** BigInt(quoteDecimals))
    return finite(Number(fixed) / 1e18)
  } catch {
    return null
  }
}

async function pairReserves(
  client: PublicClient,
  pair: Address,
  tokenOut: Address,
): Promise<{ reserveOut: bigint; reserveIn: bigint } | null> {
  try {
    const [token0, reserves] = await Promise.all([
      client.readContract({ address: pair, abi: PAIR_ABI, functionName: 'token0' }),
      client.readContract({ address: pair, abi: PAIR_ABI, functionName: 'getReserves' }),
    ])
    const outIs0 = token0.toLowerCase() === tokenOut.toLowerCase()
    return {
      reserveOut: outIs0 ? reserves[0] : reserves[1],
      reserveIn: outIs0 ? reserves[1] : reserves[0],
    }
  } catch {
    return null
  }
}

async function chainlinkEthUsd(client: PublicClient): Promise<number | null> {
  try {
    const [round, decimals] = await Promise.all([
      client.readContract({
        address: CHAINLINK_ETH_USD,
        abi: CHAINLINK_ABI,
        functionName: 'latestRoundData',
      }),
      client.readContract({
        address: CHAINLINK_ETH_USD,
        abi: CHAINLINK_ABI,
        functionName: 'decimals',
      }),
    ])
    return finite(Number(round[1]) / 10 ** Number(decimals))
  } catch {
    return null
  }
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

const HEX_GLOBALS_ABI = [
  {
    type: 'function',
    name: 'globals',
    stateMutability: 'view',
    inputs: [],
    outputs: [
      { name: 'lockedHeartsTotal', type: 'uint72' },
      { name: 'nextStakeSharesTotal', type: 'uint72' },
      { name: 'shareRate', type: 'uint40' },
      { name: 'stakePenaltyTotal', type: 'uint72' },
      { name: 'dailyDataCount', type: 'uint16' },
      { name: 'stakeSharesTotal', type: 'uint72' },
      { name: 'latestStakeId', type: 'uint40' },
      { name: 'claimStats', type: 'uint128' },
    ],
  },
] as const

async function readShareRate(client: PublicClient): Promise<bigint | null> {
  try {
    const g = await client.readContract({
      address: HEX,
      abi: HEX_GLOBALS_ABI,
      functionName: 'globals',
    })
    const rate = BigInt(g[2])
    return rate >= 10n ? rate : null
  } catch {
    return null
  }
}

/**
 * USD proceeds selling `tokenWei` (9 dec) into the pool (fee + impact).
 */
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

async function loadEthereumQuotes(): Promise<QuoteSet> {
  const client = await publicClientFor('ethereum')
  if (!client) return empty('rpc-fail')

  const [
    ethUsd,
    hexUsdDirect,
    hexEth,
    hdrnPerHex,
    hdrnEth,
    icsaPerHex,
    icsaEth,
    hdrnPool,
    icsaPool,
    shareRate,
  ] = await Promise.all([
    chainlinkEthUsd(client),
    pairSpot(client, PAIRS.ethereum.hexUsdc, HEX, USDC_ETH, 8, 6),
    pairSpot(client, PAIRS.ethereum.hexWeth, HEX, WETH, 8, 18),
    pairSpot(client, PAIRS.ethereum.hdrnHex, HDRN, HEX, 9, 8),
    pairSpot(client, PAIRS.ethereum.hdrnWeth, HDRN, WETH, 9, 18),
    pairSpot(client, PAIRS.ethereum.icsaHex, ICSA, HEX, 9, 8),
    pairSpot(client, PAIRS.ethereum.icsaWeth, ICSA, WETH, 9, 18),
    pairReserves(client, PAIRS.ethereum.hdrnWeth, HDRN),
    pairReserves(client, PAIRS.ethereum.icsaWeth, ICSA),
    readShareRate(client),
  ])

  const hexUsd =
    finite(hexUsdDirect) ?? (finite(hexEth) && finite(ethUsd) ? hexEth! * ethUsd! : null)
  const hdrnUsd =
    (finite(hdrnPerHex) && finite(hexUsd) ? hdrnPerHex! * hexUsd! : null) ??
    (finite(hdrnEth) && finite(ethUsd) ? hdrnEth! * ethUsd! : null)
  const icsaUsd =
    (finite(icsaPerHex) && finite(hexUsd) ? icsaPerHex! * hexUsd! : null) ??
    (finite(icsaEth) && finite(ethUsd) ? icsaEth! * ethUsd! : null)

  const hdrnBuy: HdrnBuyPool | null =
    hdrnPool && ethUsd != null
      ? {
          hdrnReserve: hdrnPool.reserveOut,
          quoteReserve: hdrnPool.reserveIn,
          quoteDecimals: 18,
          quoteUsd: ethUsd,
          quoteSymbol: 'WETH',
          route: 'HDRN/WETH',
        }
      : null

  const icsaSell: ExactInSellPool | null =
    icsaPool && ethUsd != null
      ? {
          tokenReserve: icsaPool.reserveOut,
          quoteReserve: icsaPool.reserveIn,
          quoteDecimals: 18,
          quoteUsd: ethUsd,
          quoteSymbol: 'WETH',
          route: 'ICSA/WETH',
        }
      : null

  return {
    hexUsd,
    hdrnUsd,
    icsaUsd,
    shareRate,
    source: 'on-chain · UniV2 + Chainlink',
    hdrnBuy,
    icsaSell,
  }
}

async function loadPulseQuotes(): Promise<QuoteSet> {
  const client = await publicClientFor('pulsechain')
  if (!client) return empty('rpc-fail')

  const [
    plsUsd,
    hexPerPls,
    hdrnPerPls,
    hdrnPerHex,
    icsaPerPls,
    icsaPerHex,
    hdrnPool,
    icsaPool,
    shareRate,
  ] = await Promise.all([
    pairSpot(client, PAIRS.pulsechain.wplsUsdc, WPLS, USDC_PLS, 18, 6),
    pairSpot(client, PAIRS.pulsechain.hexWpls, HEX, WPLS, 8, 18),
    pairSpot(client, PAIRS.pulsechain.hdrnWpls, HDRN, WPLS, 9, 18),
    pairSpot(client, PAIRS.pulsechain.hdrnHex, HDRN, HEX, 9, 8),
    pairSpot(client, PAIRS.pulsechain.icsaWpls, ICSA, WPLS, 9, 18),
    pairSpot(client, PAIRS.pulsechain.icsaHex, ICSA, HEX, 9, 8),
    pairReserves(client, PAIRS.pulsechain.hdrnWpls, HDRN),
    pairReserves(client, PAIRS.pulsechain.icsaWpls, ICSA),
    readShareRate(client),
  ])

  const hexUsd = finite(hexPerPls) && finite(plsUsd) ? hexPerPls! * plsUsd! : null
  const hdrnUsd =
    (finite(hdrnPerPls) && finite(plsUsd) ? hdrnPerPls! * plsUsd! : null) ??
    (finite(hdrnPerHex) && finite(hexUsd) ? hdrnPerHex! * hexUsd! : null)
  const icsaUsd =
    (finite(icsaPerPls) && finite(plsUsd) ? icsaPerPls! * plsUsd! : null) ??
    (finite(icsaPerHex) && finite(hexUsd) ? icsaPerHex! * hexUsd! : null)

  const hdrnBuy: HdrnBuyPool | null =
    hdrnPool && plsUsd != null
      ? {
          hdrnReserve: hdrnPool.reserveOut,
          quoteReserve: hdrnPool.reserveIn,
          quoteDecimals: 18,
          quoteUsd: plsUsd,
          quoteSymbol: 'WPLS',
          route: 'HDRN/WPLS',
        }
      : null

  const icsaSell: ExactInSellPool | null =
    icsaPool && plsUsd != null
      ? {
          tokenReserve: icsaPool.reserveOut,
          quoteReserve: icsaPool.reserveIn,
          quoteDecimals: 18,
          quoteUsd: plsUsd,
          quoteSymbol: 'WPLS',
          route: 'ICSA/WPLS',
        }
      : null

  return {
    hexUsd,
    hdrnUsd,
    icsaUsd,
    shareRate,
    source: 'on-chain · PulseX',
    hdrnBuy,
    icsaSell,
  }
}

export async function loadQuotes(chainKey: ChainKey): Promise<QuoteSet> {
  return chainKey === 'ethereum' ? loadEthereumQuotes() : loadPulseQuotes()
}

export async function loadQuotesBoth(): Promise<Record<ChainKey, QuoteSet>> {
  const [ethereum, pulsechain] = await Promise.all([loadEthereumQuotes(), loadPulseQuotes()])
  return { ethereum, pulsechain }
}

export { money }
