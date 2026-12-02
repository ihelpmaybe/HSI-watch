import {
  encodeFunctionData,
  getAddress,
  type Address,
  type PublicClient,
} from 'viem'
import {
  HDRN_ADDRESS,
  HDRN_LIQUIDATION_ABI,
  HDRN_SHARE_LIST_ABI,
  HEX_ADDRESS,
  HEX_READ_ABI,
  LOAN_INTEREST_RESOLUTION,
  LOAN_PAYMENT_WINDOW,
} from '../hex'
import { BID_WINDOW_SEC, ID_LOOKBACK, MULTICALL_BATCH } from './constants'
import type { ListEntry } from './types'

async function readList(
  client: PublicClient,
  id: number,
): Promise<{
  liquidationStart: number
  hsi: Address
  bidAmount: bigint
  liquidator: Address
  endOffset: number
} | null> {
  try {
    const row = await client.readContract({
      address: HDRN_ADDRESS,
      abi: HDRN_LIQUIDATION_ABI,
      functionName: 'liquidationList',
      args: [BigInt(id)],
    })
    const liquidationStart = Number(row[0])
    if (!liquidationStart) return null
    const hsiRaw = row[1]
    if (!hsiRaw || hsiRaw === '0x0000000000000000000000000000000000000000') return null
    return {
      liquidationStart,
      hsi: getAddress(hsiRaw),
      bidAmount: row[2],
      liquidator: getAddress(row[3]),
      endOffset: Number(row[4]),
    }
  } catch {
    return null
  }
}

async function findLatestLiquidationId(client: PublicClient): Promise<number> {
  let lo = 1
  let hi = 200_000
  let best = 0
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    const row = await readList(client, mid)
    if (row) {
      best = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  return best
}

async function collectLiveEntries(client: PublicClient): Promise<ListEntry[]> {
  const latestId = await findLatestLiquidationId(client)
  if (latestId <= 0) return []

  const minId = Math.max(1, latestId - ID_LOOKBACK + 1)
  const ids: number[] = []
  for (let id = latestId; id >= minId; id -= 1) ids.push(id)

  const now = Math.floor(Date.now() / 1000)
  const entries: ListEntry[] = []

  for (let i = 0; i < ids.length; i += MULTICALL_BATCH) {
    const batch = ids.slice(i, i + MULTICALL_BATCH)
    const results = await Promise.all(batch.map((id) => readList(client, id)))
    for (let j = 0; j < batch.length; j += 1) {
      const row = results[j]
      if (!row) continue
      const endsAt = row.liquidationStart + row.endOffset + BID_WINDOW_SEC
      if (endsAt <= now) continue
      entries.push({
        id: batch[j],
        liquidationStart: row.liquidationStart,
        hsi: row.hsi,
        bidAmount: row.bidAmount,
        liquidator: row.liquidator,
        endOffset: row.endOffset,
        endsAt,
      })
    }
  }

  return entries
}

async function readHexStake(client: PublicClient, hsi: Address) {
  try {
    const count = await client.readContract({
      address: HEX_ADDRESS,
      abi: HEX_READ_ABI,
      functionName: 'stakeCount',
      args: [hsi],
    })
    if (count === 0n) return null
    const stake = await client.readContract({
      address: HEX_ADDRESS,
      abi: HEX_READ_ABI,
      functionName: 'stakeLists',
      args: [hsi, 0n],
    })
    return {
      stakeId: Number(stake[0]),
      hearts: stake[1],
      shares: stake[2],
      lockedDay: Number(stake[3]),
      stakedDays: Number(stake[4]),
    }
  } catch {
    return null
  }
}

async function readLoanShare(client: PublicClient, stakeId: number) {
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
    return {
      mintedDays: Number(w[4]),
      launchBonus: Number(w[5]),
      loanStart: Number(w[6]),
      loanedDays: Number(w[7]),
      interestRate: w[8],
      paymentsMade: Number(w[9]),
      isLoaned: w[10] === 1n,
    }
  } catch {
    return null
  }
}

function startingBidHdrn(
  shares: bigint,
  loanedDays: number,
  paymentsMade: number,
  interestRate: bigint,
  outstandingDays: number,
): bigint {
  const loanTermPaid = paymentsMade * LOAN_PAYMENT_WINDOW
  let loanTermRemaining = loanedDays - loanTermPaid
  if (loanTermRemaining < 0) loanTermRemaining = 0
  let out = outstandingDays
  if (out > loanTermRemaining) out = loanTermRemaining
  if (out < 0) out = 0
  const principal = shares * BigInt(loanTermRemaining)
  const interest =
    (shares * BigInt(out) * (interestRate * BigInt(out))) / LOAN_INTEREST_RESOLUTION
  return principal + interest
}

export {
  readList,
  findLatestLiquidationId,
  collectLiveEntries,
  readHexStake,
  readLoanShare,
  startingBidHdrn,
}
