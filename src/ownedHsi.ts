import { encodeFunctionData, formatUnits, getAddress, type Address, type PublicClient } from 'viem'
import {
  BOTH_CHAINS,
  CHAINS,
  HDRN_ADDRESS,
  HDRN_SHARE_LIST_ABI,
  HEX_ADDRESS,
  HEX_READ_ABI,
  HSI_ABI,
  HSIM_ABI,
  HSIM_ADDRESS,
  type ChainKey,
} from './hex'
import { publicClientFor } from './rpc'
import type { QuoteSet } from './quotes'
import { money, progressPct } from './format'
import type { WatchedAddress } from './watchlist'
import { icsaExitFields } from './icsaExit'

export interface OwnedHsi {
  chain: ChainKey
  owner: Address
  ownerLabel: string
  hsi: Address
  tokenized: boolean
  stakeId: number
  stakedHearts: string
  stakedHex: string
  stakedHexNum: number
  shares: string
  lockedDay: number
  stakedDays: number
  unlockedDay: number
  currentDay: number
  progressPct: number
  principalUsd: string
  principalUsdNum: number | null
  daysRemaining: number
  mintedDays: number | null
  launchBonus: number | null
  icsaExitAmount: string
  icsaExitUsd: string
  icsaExitUsdNum: number | null
  sellEdgeUsd: string
  sellEdgeUsdNum: number | null
  sellVerdict: string
  sellTip: string
  explorerUrl: string
  icosaUrl: string
  hedronUrl: string
}

export interface OwnedLoadResult {
  rows: OwnedHsi[]
  errors: string[]
  observedAt: string
}

async function loadHsiAddresses(
  client: PublicClient,
  owner: Address,
): Promise<{ detokenized: Address[]; tokenized: Address[] }> {
  const detokenized: Address[] = []
  const tokenized: Address[] = []
  const seen = new Set<string>()

  try {
    const count = await client.readContract({
      address: HSIM_ADDRESS,
      abi: HSIM_ABI,
      functionName: 'hsiCount',
      args: [owner],
    })
    for (let i = 0; i < Number(count); i += 1) {
      const hsi = await client.readContract({
        address: HSIM_ADDRESS,
        abi: HSIM_ABI,
        functionName: 'hsiLists',
        args: [owner, BigInt(i)],
      })
      const addr = getAddress(hsi)
      if (seen.has(addr.toLowerCase())) continue
      seen.add(addr.toLowerCase())
      detokenized.push(addr)
    }
  } catch {
    /* HSIM unavailable */
  }

  try {
    const nftBal = await client.readContract({
      address: HSIM_ADDRESS,
      abi: HSIM_ABI,
      functionName: 'balanceOf',
      args: [owner],
    })
    for (let i = 0; i < Number(nftBal); i += 1) {
      const tokenId = await client.readContract({
        address: HSIM_ADDRESS,
        abi: HSIM_ABI,
        functionName: 'tokenOfOwnerByIndex',
        args: [owner, BigInt(i)],
      })
      const hsi = await client.readContract({
        address: HSIM_ADDRESS,
        abi: HSIM_ABI,
        functionName: 'hsiToken',
        args: [tokenId],
      })
      const addr = getAddress(hsi)
      if (seen.has(addr.toLowerCase())) continue
      seen.add(addr.toLowerCase())
      tokenized.push(addr)
    }
  } catch {
    /* tokenized enumeration optional */
  }

  return { detokenized, tokenized }
}

async function readShareMeta(client: PublicClient, stakeId: number) {
  try {
    const data = encodeFunctionData({
      abi: HDRN_SHARE_LIST_ABI,
      functionName: 'shareList',
      args: [BigInt(stakeId)],
    })
    const raw = await client.call({ to: HDRN_ADDRESS, data })
    const hex = raw.data
    if (!hex || hex === '0x' || hex.length < 2 + 11 * 64) return null
    const w: bigint[] = []
    for (let i = 0; i < 11; i += 1) {
      w.push(BigInt(`0x${hex.slice(2 + i * 64, 2 + (i + 1) * 64)}`))
    }
    return { mintedDays: Number(w[4]), launchBonus: Number(w[5]) }
  } catch {
    return null
  }
}

async function readStake(
  client: PublicClient,
  hsi: Address,
  currentDay: number,
  quotes: QuoteSet,
  meta: {
    chain: ChainKey
    owner: Address
    ownerLabel: string
    tokenized: boolean
  },
): Promise<OwnedHsi | null> {
  try {
    const stake = await client.readContract({
      address: hsi,
      abi: HSI_ABI,
      functionName: 'stakeDataFetch',
    })
    const stakedHearts = stake.stakedHearts
    const stakeShares = stake.stakeShares
    const lockedDay = Number(stake.lockedDay)
    const stakedDays = Number(stake.stakedDays)
    const unlockedDay = Number(stake.unlockedDay)
    const stakeId = Number(stake.stakeId)
    const hex = Number(formatUnits(stakedHearts, 8))
    const principalUsdNum =
      quotes.hexUsd != null && Number.isFinite(hex) ? hex * quotes.hexUsd : null
    const share = await readShareMeta(client, stakeId)
    const daysRemaining = Math.max(0, lockedDay + stakedDays - currentDay)
    const exit = icsaExitFields(quotes, {
      shares: stakeShares,
      stakedDays,
      mintedDays: share?.mintedDays ?? 0,
      launchBonus: share?.launchBonus ?? 0,
      bidFillUsd: principalUsdNum,
    })
    // For owned: "cost" of keeping is opportunity — compare principal vs ICSA exit
    const sellEdge =
      exit.icsaExitUsdNum != null && principalUsdNum != null
        ? exit.icsaExitUsdNum - principalUsdNum
        : null
    let sellVerdict = '—'
    let sellTip = 'Need prices to compare hold vs sell.'
    if (sellEdge != null) {
      if (sellEdge > 0.5) {
        sellVerdict = `Sell to Icosa · ${money(sellEdge)}`
        sellTip =
          'ICSA cash-out beats HEX principal at spot. Icosa buys the HSI when you click sell — stake is not burned.'
      } else if (sellEdge > -0.5) {
        sellVerdict = 'About even'
        sellTip = 'Hold or sell — similar USD either way after fees.'
      } else {
        sellVerdict = `Hold HEX · ${money(sellEdge)}`
        sellTip =
          'Keeping the stake looks better than selling to Icosa at today’s ICSA price.'
      }
    }

    return {
      chain: meta.chain,
      owner: meta.owner,
      ownerLabel: meta.ownerLabel,
      hsi,
      tokenized: meta.tokenized,
      stakeId,
      stakedHearts: stakedHearts.toString(),
      stakedHex: hex.toFixed(2),
      stakedHexNum: hex,
      shares: stakeShares.toString(),
      lockedDay,
      stakedDays,
      unlockedDay,
      currentDay,
      progressPct: progressPct(lockedDay, stakedDays, currentDay),
      principalUsd: principalUsdNum != null ? money(principalUsdNum) : '—',
      principalUsdNum,
      daysRemaining,
      mintedDays: share?.mintedDays ?? null,
      launchBonus: share?.launchBonus ?? null,
      icsaExitAmount: exit.icsaExitAmount,
      icsaExitUsd: exit.icsaExitUsd,
      icsaExitUsdNum: exit.icsaExitUsdNum,
      sellEdgeUsd: sellEdge != null ? money(sellEdge) : '—',
      sellEdgeUsdNum: sellEdge,
      sellVerdict,
      sellTip,
      explorerUrl: CHAINS[meta.chain].explorerAddress(hsi),
      icosaUrl: CHAINS[meta.chain].icosaUrl,
      hedronUrl: CHAINS[meta.chain].hedronUrl,
    }
  } catch {
    return null
  }
}

async function loadOwnerChain(
  chain: ChainKey,
  entry: WatchedAddress,
  quotes: QuoteSet,
): Promise<{ rows: OwnedHsi[]; error?: string }> {
  const client = await publicClientFor(chain)
  if (!client) return { rows: [], error: `${CHAINS[chain].short}: no RPC` }

  let currentDay = 0
  try {
    const day = await client.readContract({
      address: HEX_ADDRESS,
      abi: HEX_READ_ABI,
      functionName: 'currentDay',
    })
    currentDay = Number(day)
  } catch {
    return { rows: [], error: `${CHAINS[chain].short}: HEX currentDay failed` }
  }

  const { detokenized, tokenized } = await loadHsiAddresses(client, entry.address)
  const rows: OwnedHsi[] = []

  for (const hsi of detokenized) {
    const row = await readStake(client, hsi, currentDay, quotes, {
      chain,
      owner: entry.address,
      ownerLabel: entry.label,
      tokenized: false,
    })
    if (row) rows.push(row)
  }
  for (const hsi of tokenized) {
    const row = await readStake(client, hsi, currentDay, quotes, {
      chain,
      owner: entry.address,
      ownerLabel: entry.label,
      tokenized: true,
    })
    if (row) rows.push(row)
  }

  return { rows }
}

export async function loadOwnedHsis(
  watchlist: WatchedAddress[],
  quotesByChain: Record<ChainKey, QuoteSet>,
  chainFilter: ChainKey | 'both' = 'both',
): Promise<OwnedLoadResult> {
  const chains = chainFilter === 'both' ? BOTH_CHAINS : [chainFilter]
  const errors: string[] = []
  const rows: OwnedHsi[] = []

  for (const entry of watchlist) {
    for (const chain of chains) {
      const { rows: part, error } = await loadOwnerChain(chain, entry, quotesByChain[chain])
      if (error) errors.push(`${entry.label}: ${error}`)
      rows.push(...part)
    }
  }

  rows.sort((a, b) => {
    if (a.chain !== b.chain) return a.chain.localeCompare(b.chain)
    return Number(b.stakedHex) - Number(a.stakedHex)
  })

  return { rows, errors, observedAt: new Date().toISOString() }
}
