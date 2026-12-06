import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { type ChainKey } from './hex'
import { loadQuotesBoth, type QuoteSet } from './quotes'
import {
  addWatchAddress,
  clearDemoWatchlist,
  loadWatchlist,
  removeWatchAddress,
  SAMPLE_HSI_OWNER,
  watchlistHasDemos,
  type WatchedAddress,
} from './watchlist'
import { loadOwnedHsis, type OwnedHsi } from './ownedHsi'
import {
  loadAuctionCache,
  loadAuctions,
  type AuctionKind,
  type AuctionRow,
} from './auctions'
import { dealRank, inDefaultDealLane } from './dealLanes'
import { tokenInHex, basisRegime } from './format'
import { hitVisit } from './visitPixel'

export type View = 'alpha' | 'owned' | 'auctions' | 'addresses' | 'help'
export type ChainFilter = ChainKey | 'both'
export type KindFilter = 'all' | AuctionKind
export type SortMode = 'arb' | 'ending' | 'size'
export type DepthMode = 'noob' | 'advanced'

const DEPTH_KEY = 'hex-hsi-watch/depth/v1'
const LOCKED_DUST_KEY = 'hex-hsi-watch/show-locked-dust/v1'

function loadShowLockedDust(): boolean {
  try {
    return localStorage.getItem(LOCKED_DUST_KEY) === '1'
  } catch {
    return false
  }
}

function saveShowLockedDust(on: boolean) {
  try {
    localStorage.setItem(LOCKED_DUST_KEY, on ? '1' : '0')
  } catch {
    /* ignore */
  }
}

function loadDepth(): DepthMode {
  try {
    const v = localStorage.getItem(DEPTH_KEY)
    if (v === 'noob' || v === 'advanced') return v
  } catch {
    /* ignore */
  }
  return 'noob'
}

function saveDepth(mode: DepthMode) {
  try {
    localStorage.setItem(DEPTH_KEY, mode)
  } catch {
    /* ignore */
  }
}

const emptyQuotes: Record<ChainKey, QuoteSet> = {
  ethereum: {
    hexUsd: null,
    hdrnUsd: null,
    icsaUsd: null,
    shareRate: null,
    source: 'none',
    hdrnBuy: null,
    icsaSell: null,
  },
  pulsechain: {
    hexUsd: null,
    hdrnUsd: null,
    icsaUsd: null,
    shareRate: null,
    source: 'none',
    hdrnBuy: null,
    icsaSell: null,
  },
}

export function useHsiWatch() {
  const [view, setView] = useState<View>('alpha')
  const [chainFilter, setChainFilter] = useState<ChainFilter>('pulsechain')
  const [kindFilter, setKindFilter] = useState<KindFilter>('all')
  const [sortMode, setSortMode] = useState<SortMode>('arb')
  const [showLockedDust, setShowLockedDustState] = useState(() => loadShowLockedDust())
  const [watchlist, setWatchlist] = useState<WatchedAddress[]>(() => loadWatchlist())

  function setShowLockedDust(on: boolean) {
    setShowLockedDustState(on)
    saveShowLockedDust(on)
  }
  const [quotes, setQuotes] = useState(emptyQuotes)
  const [owned, setOwned] = useState<OwnedHsi[]>([])
  const [ownedErrors, setOwnedErrors] = useState<string[]>([])
  const [ownedAt, setOwnedAt] = useState<string | null>(null)
  const [ownedLoading, setOwnedLoading] = useState(false)

  const [auctions, setAuctions] = useState<AuctionRow[]>(() => loadAuctionCache()?.rows ?? [])
  const [auctionErrors, setAuctionErrors] = useState<string[]>([])
  const [auctionAt, setAuctionAt] = useState<string | null>(
    () => loadAuctionCache()?.savedAt ?? null,
  )
  const [auctionLoading, setAuctionLoading] = useState(false)
  const [auctionPartial, setAuctionPartial] = useState(false)

  const [addrInput, setAddrInput] = useState('')
  const [labelInput, setLabelInput] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [depth, setDepth] = useState<DepthMode>(() => loadDepth())

  function pickDepth(mode: DepthMode) {
    setDepth(mode)
    saveDepth(mode)
  }

  const filteredOwned = useMemo(
    () =>
      chainFilter === 'both' ? owned : owned.filter((r) => r.chain === chainFilter),
    [owned, chainFilter],
  )

  const alphaRows = useMemo(
    () =>
      chainFilter === 'both' ? auctions : auctions.filter((r) => r.chain === chainFilter),
    [auctions, chainFilter],
  )

  const filteredAuctions = useMemo(() => {
    let rows =
      chainFilter === 'both' ? auctions : auctions.filter((r) => r.chain === chainFilter)
    if (kindFilter !== 'all') rows = rows.filter((r) => r.kind === kindFilter)
    if (!showLockedDust) rows = rows.filter(inDefaultDealLane)
    const sorted = [...rows]
    sorted.sort((a, b) => {
      if (sortMode === 'ending') {
        if (a.kind !== b.kind) {
          const order = { live: 0, liquidatable: 1, upcoming: 2 } as const
          return order[a.kind] - order[b.kind]
        }
        if (a.kind === 'live') {
          return (a.endsAt ?? Number.MAX_SAFE_INTEGER) - (b.endsAt ?? Number.MAX_SAFE_INTEGER)
        }
        if (a.kind === 'liquidatable') {
          return (b.outstandingDays ?? 0) - (a.outstandingDays ?? 0)
        }
        return (a.daysUntilLiquidatable ?? 9999) - (b.daysUntilLiquidatable ?? 9999)
      }
      if (sortMode === 'size') return (b.stakedHexNum || 0) - (a.stakedHexNum || 0)
      return dealRank(b) - dealRank(a)
    })
    return sorted
  }, [auctions, chainFilter, kindFilter, sortMode, showLockedDust])

  const buriedAuctionCount = useMemo(() => {
    let rows =
      chainFilter === 'both' ? auctions : auctions.filter((r) => r.chain === chainFilter)
    if (kindFilter !== 'all') rows = rows.filter((r) => r.kind === kindFilter)
    return rows.filter((r) => !inDefaultDealLane(r)).length
  }, [auctions, chainFilter, kindFilter])

  const menuQuotes = chainFilter === 'ethereum' ? quotes.ethereum : quotes.pulsechain
  const menuQuoteChain = chainFilter === 'ethereum' ? 'ETH' : 'PLS'
  const icsaPerHex = tokenInHex(menuQuotes.icsaUsd, menuQuotes.hexUsd)
  const hdrnPerHex = tokenInHex(menuQuotes.hdrnUsd, menuQuotes.hexUsd)
  const basis = basisRegime(icsaPerHex, hdrnPerHex)

  async function refreshQuotes() {
    const next = await loadQuotesBoth()
    setQuotes(next)
    return next
  }

  async function refreshOwned(list = watchlist, q = quotes) {
    if (list.length === 0) {
      setOwned([])
      setOwnedErrors([])
      setOwnedAt(new Date().toISOString())
      return
    }
    setOwnedLoading(true)
    try {
      const freshQuotes = q.ethereum.source === 'none' ? await refreshQuotes() : q
      const result = await loadOwnedHsis(list, freshQuotes, 'both')
      setOwned(result.rows)
      setOwnedErrors(result.errors)
      setOwnedAt(result.observedAt)
      hitVisit('hsi-watch', 'lookup')
    } finally {
      setOwnedLoading(false)
    }
  }

  async function refreshAuctions(force = false) {
    if (!force) {
      const cached = loadAuctionCache()
      if (cached) {
        setAuctions(cached.rows)
        setAuctionErrors(cached.errors)
        setAuctionAt(cached.savedAt)
        setAuctionPartial(cached.partial)
      }
    }
    setAuctionLoading(true)
    try {
      const freshQuotes = await refreshQuotes()
      const result = await loadAuctions(freshQuotes, 'both')
      setAuctions(result.rows)
      setAuctionErrors(result.errors)
      setAuctionAt(result.savedAt)
      setAuctionPartial(result.partial)
    } finally {
      setAuctionLoading(false)
    }
  }

  useEffect(() => {
    if (view === 'auctions' || view === 'alpha') void refreshAuctions(false)
    if (view === 'owned' || view === 'alpha') void refreshOwned()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view])

  function onAddAddress(event: FormEvent) {
    event.preventDefault()
    const { list, error } = addWatchAddress(watchlist, addrInput, labelInput)
    if (error) {
      setFormError(error)
      return
    }
    setWatchlist(list)
    setAddrInput('')
    setLabelInput('')
    setFormError(null)
    void refreshOwned(list)
  }

  function onRemove(id: string) {
    const next = removeWatchAddress(watchlist, id)
    setWatchlist(next)
    void refreshOwned(next)
  }

  function onAddSample() {
    const { list, error } = addWatchAddress(
      watchlist,
      SAMPLE_HSI_OWNER.address,
      SAMPLE_HSI_OWNER.label,
    )
    if (error) {
      setFormError(error)
      return
    }
    setWatchlist(list)
    setFormError(null)
    void refreshOwned(list)
  }

  function onClearDemos() {
    const next = clearDemoWatchlist(watchlist)
    setWatchlist(next)
    setFormError(null)
    void refreshOwned(next)
  }

  function onAlphaAddAddress(address: string): string | null {
    const { list, error } = addWatchAddress(watchlist, address, '')
    if (error) return error
    setWatchlist(list)
    void refreshOwned(list)
    return null
  }

  function onAlphaUseSample() {
    const { list, error } = addWatchAddress(
      watchlist,
      SAMPLE_HSI_OWNER.address,
      SAMPLE_HSI_OWNER.label,
    )
    if (!error) {
      setWatchlist(list)
      void refreshOwned(list)
    }
  }

  return {
    view,
    setView,
    chainFilter,
    setChainFilter,
    kindFilter,
    setKindFilter,
    sortMode,
    setSortMode,
    showLockedDust,
    setShowLockedDust,
    buriedAuctionCount,
    watchlist,
    addrInput,
    setAddrInput,
    labelInput,
    setLabelInput,
    formError,
    depth,
    pickDepth,
    filteredOwned,
    alphaRows,
    filteredAuctions,
    menuQuotes,
    menuQuoteChain,
    icsaPerHex,
    hdrnPerHex,
    basis,
    ownedErrors,
    ownedAt,
    ownedLoading,
    auctionErrors,
    auctionAt,
    auctionLoading,
    auctionPartial,
    hasDemos: watchlistHasDemos(watchlist),
    refreshOwned,
    refreshAuctions,
    onAddAddress,
    onRemove,
    onAddSample,
    onClearDemos,
    onAlphaAddAddress,
    onAlphaUseSample,
  }
}
