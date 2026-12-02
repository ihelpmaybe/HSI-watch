import {
  encodeFunctionData,
  formatUnits,
  getAddress,
  type Address,
  type PublicClient,
} from 'viem'
import {
  BOTH_CHAINS,
  CHAINS,
  HDRN_ADDRESS,
  HDRN_LIQUIDATION_ABI,
  HDRN_READ_ABI,
  HDRN_SHARE_LIST_ABI,
  HEX_ADDRESS,
  HEX_READ_ABI,
  HSIM_ABI,
  HSIM_ADDRESS,
  ICSA_ADDRESS,
  LOAN_DEFAULT_THRESHOLD,
  LOAN_INTEREST_RESOLUTION,
  LOAN_PAYMENT_WINDOW,
  type ChainKey,
} from './hex'
import { publicClientFor } from './rpc'
import { estimateHdrnBuyFill, type QuoteSet } from './quotes'
import {
  formatCountdown,
  formatShares,
  formatVsPrincipal,
  money,
  progressPct,
  usdPerTShare,
  vsPrincipalPct,
} from './format'
import { auctionLinks } from './links'
import { icsaExitFields } from './icsaExit'

const CACHE_KEY = 'hex-hsi-watch/auctions/v7'
/** Hedron bids are allowed for 86400s after (start + endOffset). */
const BID_WINDOW_SEC = 86_400
/** How far back from the latest liquidation id to probe for still-open auctions. */
const ID_LOOKBACK = 200
const MULTICALL_BATCH = 40
const MAX_LIVE = 40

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

interface CacheFile {
  version: 7
  savedAt: string
  rows: AuctionRow[]
  partial?: boolean
  errors?: string[]
}

interface ListEntry {
  id: number
  liquidationStart: number
  hsi: Address
  bidAmount: bigint
  liquidator: Address
  endOffset: number
  endsAt: number
}

function dropLiveTwins(rows: AuctionRow[]): AuctionRow[] {
  const liveKeys = new Set(
    rows.filter((row) => row.kind === 'live').map((row) => `${row.chain}:${row.hsi.toLowerCase()}`),
  )
  return rows.filter(
    (row) => row.kind !== 'liquidatable' || !liveKeys.has(`${row.chain}:${row.hsi.toLowerCase()}`),
  )
}

export function loadAuctionCache(): AuctionLoadResult | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CacheFile
    if (!parsed || parsed.version !== 7 || !Array.isArray(parsed.rows)) return null
    const now = Math.floor(Date.now() / 1000)
    const rows = parsed.rows
      .map((r) => {
        const bidUsdNum = r.bidUsdNum ?? null
        const bidFillUsdNum = r.bidFillUsdNum ?? null
        const principalUsdNum = r.principalUsdNum ?? null
        const icsaExitUsdNum = r.icsaExitUsdNum ?? null
        const vsPct = r.vsPrincipalPct ?? vsPrincipalPct(bidUsdNum, principalUsdNum)
        const vsFill =
          r.vsPrincipalFillPct ?? vsPrincipalPct(bidFillUsdNum, principalUsdNum)
        const vsIcosa =
          r.vsIcosaFillPct ?? vsPrincipalPct(bidFillUsdNum, icsaExitUsdNum)
        const endsAt = r.endsAt
        const secondsRemaining =
          endsAt != null ? Math.max(0, endsAt - now) : null
        return {
          ...r,
          stakedHexNum: r.stakedHexNum ?? (Number(r.stakedHex) || 0),
          tSharesLabel: r.tSharesLabel ?? formatShares(r.shares ?? '0'),
          servedDays: r.servedDays ?? 0,
          daysRemaining: r.daysRemaining ?? 0,
          progressPct: r.progressPct ?? 0,
          launchBonus: r.launchBonus ?? null,
          launchBonusLabel: r.launchBonusLabel ?? '—',
          ownerLabel: r.ownerLabel ?? 'Unknown',
          urgencyLabel: r.urgencyLabel ?? '',
          daysUntilLiquidatable: r.daysUntilLiquidatable ?? null,
          howToBuy: r.howToBuy ?? '',
          hdrnWriteUrl: r.hdrnWriteUrl ?? '',
          buyHdrnUrl: r.buyHdrnUrl ?? '',
          bidUsdNum,
          bidFillUsdNum,
          bidFillUsd: r.bidFillUsd ?? '—',
          bidFillSlippageLabel: r.bidFillSlippageLabel ?? '—',
          bidFillNote: r.bidFillNote ?? '',
          principalUsdNum,
          vsPrincipalPct: vsPct,
          vsPrincipalLabel: r.vsPrincipalLabel ?? formatVsPrincipal(vsPct),
          vsPrincipalFillPct: vsFill,
          vsPrincipalFillLabel: r.vsPrincipalFillLabel ?? formatVsPrincipal(vsFill),
          mintedDays: r.mintedDays ?? null,
          icsaExitAmount: r.icsaExitAmount ?? '—',
          icsaExitUsd: r.icsaExitUsd ?? '—',
          icsaExitUsdNum,
          icsaExitSpotUsd: r.icsaExitSpotUsd ?? '—',
          icsaExitFillNote: r.icsaExitFillNote ?? '',
          vsIcosaFillPct: vsIcosa,
          vsIcosaFillLabel: r.vsIcosaFillLabel ?? formatVsPrincipal(vsIcosa),
          arbEdgeUsd: r.arbEdgeUsd ?? '—',
          arbEdgeUsdNum: r.arbEdgeUsdNum ?? null,
          arbSignal: r.arbSignal ?? '—',
          usdPerTShare: r.usdPerTShare ?? usdPerTShare(bidFillUsdNum ?? bidUsdNum, r.shares ?? '0'),
          secondsRemaining,
          status: r.kind,
        }
      })
      .filter(
        (r) =>
          r.kind === 'liquidatable' ||
          r.kind === 'upcoming' ||
          (r.endsAt != null && r.endsAt > now),
      )
    return {
      rows: dropLiveTwins(rows),
      partial: Boolean(parsed.partial),
      errors: parsed.errors ?? [],
      savedAt: parsed.savedAt,
      fromCache: true,
    }
  } catch {
    return null
  }
}

function saveAuctionCache(rows: AuctionRow[], partial: boolean, errors: string[]): string {
  const savedAt = new Date().toISOString()
  const file: CacheFile = { version: 7, savedAt, rows, partial, errors }
  localStorage.setItem(CACHE_KEY, JSON.stringify(file))
  return savedAt
}

function dealFields(
  bidUsdNum: number | null,
  principalUsdNum: number | null,
  shares: string,
  fillUsdNum: number | null = null,
) {
  const vsPct = vsPrincipalPct(bidUsdNum, principalUsdNum)
  const vsFill = vsPrincipalPct(fillUsdNum ?? bidUsdNum, principalUsdNum)
  const perShareUsd = fillUsdNum ?? bidUsdNum
  return {
    vsPrincipalPct: vsPct,
    vsPrincipalLabel: formatVsPrincipal(vsPct),
    vsPrincipalFillPct: vsFill,
    vsPrincipalFillLabel: formatVsPrincipal(vsFill),
    usdPerTShare: usdPerTShare(perShareUsd, shares),
    tSharesLabel: formatShares(shares),
  }
}

function fillFields(quotes: QuoteSet, bidAmount: bigint) {
  const fill = estimateHdrnBuyFill(quotes, bidAmount)
  return {
    bidFillUsd: fill.fillUsdLabel,
    bidFillUsdNum: fill.fillUsd,
    bidFillSlippageLabel: fill.slippageLabel,
    bidFillNote: fill.note,
    fill,
  }
}

function stakeTiming(lockedDay: number, stakedDays: number, currentDay: number) {
  const served = Math.max(0, Math.min(stakedDays, currentDay - lockedDay))
  return {
    servedDays: served,
    daysRemaining: Math.max(0, stakedDays - served),
    progressPct: progressPct(lockedDay, stakedDays, currentDay),
  }
}

function launchBonusLabel(bonus: number | null): string {
  if (bonus == null || bonus <= 0) return 'none'
  return `${(bonus / 10).toFixed(1)}×`
}

function ownerLabelFor(owner: Address): string {
  if (owner.toLowerCase() === ICSA_ADDRESS.toLowerCase()) return 'Icosa'
  if (owner === '0x0000000000000000000000000000000000000000') return 'In auction (escrow)'
  return 'Other'
}

function urgencyFor(row: {
  kind: AuctionKind
  secondsRemaining: number | null
  outstandingDays: number | null
  daysUntilLiquidatable: number | null
}): string {
  if (row.kind === 'live') {
    const s = row.secondsRemaining ?? 0
    if (s <= 0) return 'ended'
    if (s < 3600) return `${Math.max(1, Math.ceil(s / 60))}m left`
    if (s < 86400) return `${Math.ceil(s / 3600)}h left`
    return formatCountdown(s)
  }
  if (row.kind === 'upcoming') {
    const d = row.daysUntilLiquidatable
    if (d == null) return 'not ready yet'
    return d <= 0 ? 'almost ready' : `ready in ${d}d`
  }
  const d = row.outstandingDays
  if (d == null) return 'ready to start'
  return `${d}d overdue · can start auction`
}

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

async function loadIcosaLiquidatable(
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

async function enrichLive(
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

async function loadChainAuctions(
  chain: ChainKey,
  quotes: QuoteSet,
): Promise<{ rows: AuctionRow[]; partial: boolean; errors: string[] }> {
  const errors: string[] = []
  const client = await publicClientFor(chain)
  if (!client) {
    return { rows: [], partial: false, errors: [`${CHAINS[chain].short}: no RPC`] }
  }

  const rows: AuctionRow[] = []
  let partial = false

  const icosa = await loadIcosaLiquidatable(chain, quotes, client)
  if (icosa.error) errors.push(icosa.error)
  rows.push(...icosa.rows)

  try {
    const liveEntries = await collectLiveEntries(client)
    const capped = liveEntries.slice(0, MAX_LIVE)
    partial = liveEntries.length > capped.length
    let currentDay = 0
    try {
      currentDay = Number(
        await client.readContract({
          address: HEX_ADDRESS,
          abi: HEX_READ_ABI,
          functionName: 'currentDay',
        }),
      )
    } catch {
      /* progress optional */
    }
    for (let i = 0; i < capped.length; i += 8) {
      const batch = capped.slice(i, i + 8)
      const part = await Promise.all(
        batch.map((entry) => enrichLive(chain, entry, quotes, client, currentDay)),
      )
      for (const row of part) {
        if (row) rows.push(row)
      }
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message.split('\n')[0] : String(error)
    errors.push(`${CHAINS[chain].short}: live liquidations failed (${msg.slice(0, 80)})`)
  }

  return { rows, partial, errors }
}

export async function loadAuctions(
  quotesByChain: Record<ChainKey, QuoteSet>,
  chainFilter: ChainKey | 'both' = 'both',
): Promise<AuctionLoadResult> {
  const chains = chainFilter === 'both' ? BOTH_CHAINS : [chainFilter]
  const errors: string[] = []
  const rows: AuctionRow[] = []
  let partial = false

  const parts = await Promise.all(
    chains.map((chain) => loadChainAuctions(chain, quotesByChain[chain])),
  )
  for (const part of parts) {
    rows.push(...part.rows)
    errors.push(...part.errors)
    partial = partial || part.partial
  }

  const unique = dropLiveTwins(rows)
  rows.length = 0
  rows.push(...unique)

  rows.sort((a, b) => {
    const rank = (k: AuctionKind) => (k === 'live' ? 0 : k === 'liquidatable' ? 1 : 2)
    if (a.kind !== b.kind) return rank(a.kind) - rank(b.kind)
    const ap = a.vsPrincipalPct
    const bp = b.vsPrincipalPct
    if (ap != null && bp != null && ap !== bp) return ap - bp
    const au = a.daysUntilLiquidatable
    const bu = b.daysUntilLiquidatable
    if (au != null && bu != null && au !== bu) return au - bu
    return (a.endsAt ?? Number.MAX_SAFE_INTEGER) - (b.endsAt ?? Number.MAX_SAFE_INTEGER)
  })

  const savedAt = saveAuctionCache(rows, partial, errors)
  return { rows, partial, errors, savedAt, fromCache: false }
}

export function formatAuctionCountdown(row: AuctionRow): string {
  if (row.kind === 'liquidatable') {
    return row.outstandingDays != null ? `${row.outstandingDays}d overdue` : 'ready to buy'
  }
  if (row.kind === 'upcoming') {
    return row.daysUntilLiquidatable != null
      ? `ready in ${row.daysUntilLiquidatable}d`
      : 'coming soon'
  }
  return formatCountdown(row.secondsRemaining ?? 0)
}
