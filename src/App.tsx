import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { assetUrl } from './assetUrl'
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
import { tokenMoney, tokenInHex, formatHexBasis, basisRegime } from './format'
import { AddressesView, AuctionsView, OwnedView } from './dealsUi'
import { AlphaView } from './alphaUi'
import { DonateFoot } from './DonateFoot'
import { HelpView } from './ui/HelpView'

type View = 'alpha' | 'owned' | 'auctions' | 'addresses' | 'help'
type ChainFilter = ChainKey | 'both'
type KindFilter = 'all' | AuctionKind
type SortMode = 'arb' | 'ending' | 'size'
type DepthMode = 'noob' | 'advanced'

const DEPTH_KEY = 'hex-hsi-watch/depth/v1'

function dealRank(row: AuctionRow): number {
  const principal = row.principalUsdNum
  const exitUsd = row.icsaExitUsdNum
  const locked =
    (row.daysRemaining ?? 0) > 730 &&
    principal != null &&
    (exitUsd == null || exitUsd < principal * 0.5)
  const edge = row.arbEdgeUsdNum ?? -1e12
  const live = row.kind === 'live' || row.kind === 'liquidatable'
  if (live && !locked && edge >= 25) return 1_000_000 + edge
  if (live && !locked) return 100_000 + edge
  if (row.kind === 'upcoming') return edge - 1_000_000
  return edge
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

export function App() {
  const [view, setView] = useState<View>('alpha')
  const [chainFilter, setChainFilter] = useState<ChainFilter>('pulsechain')
  const [kindFilter, setKindFilter] = useState<KindFilter>('all')
  const [sortMode, setSortMode] = useState<SortMode>('arb')
  const [watchlist, setWatchlist] = useState<WatchedAddress[]>(() => loadWatchlist())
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

  /** Alpha uses chain filter only — kind chips live on Deals. */
  const alphaRows = useMemo(
    () =>
      chainFilter === 'both' ? auctions : auctions.filter((r) => r.chain === chainFilter),
    [auctions, chainFilter],
  )

  const filteredAuctions = useMemo(() => {
    let rows =
      chainFilter === 'both' ? auctions : auctions.filter((r) => r.chain === chainFilter)
    if (kindFilter !== 'all') rows = rows.filter((r) => r.kind === kindFilter)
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
  }, [auctions, chainFilter, kindFilter, sortMode])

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

  const hasDemos = watchlistHasDemos(watchlist)

  return (
    <div className="app">
      <header className="topbar">
        <img className="brand-mark" src={assetUrl('brand/HEXagon.svg')} alt="" />
        <div className="brand-copy">
          <h1>HEX HSI Watch</h1>
          <p>
            {hasDemos ? 'Demo data · ' : ''}
            Your wallet · what to do · unofficial
          </p>
        </div>
        <div className="topbar-right">
          <div className="price-strip" aria-label={`${menuQuoteChain} spot prices`}>
            <span className="price-chip">
              <span className="price-k">HEX</span>
              <strong>{tokenMoney(menuQuotes.hexUsd)}</strong>
            </span>
            <span className="price-chip">
              <span className="price-k">Icosa</span>
              <strong>{tokenMoney(menuQuotes.icsaUsd)}</strong>
            </span>
            <span className="price-chip">
              <span className="price-k">Hedron</span>
              <strong>{tokenMoney(menuQuotes.hdrnUsd)}</strong>
            </span>
            <span className="price-src">{menuQuoteChain}</span>
            {basis.label ? (
              <span
                className={`basis-hint ${basis.tone}`}
                title={`${formatHexBasis(icsaPerHex)} per ICSA · ${formatHexBasis(hdrnPerHex)} per HDRN`}
              >
                {basis.label}
              </span>
            ) : null}
          </div>
          <div className="depth-tabs" role="tablist" aria-label="Experience">
            <button
              type="button"
              role="tab"
              aria-selected={depth === 'noob'}
              className={depth === 'noob' ? 'active' : undefined}
              onClick={() => pickDepth('noob')}
            >
              Brief
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={depth === 'advanced'}
              className={depth === 'advanced' ? 'active' : undefined}
              onClick={() => pickDepth('advanced')}
            >
              Detail
            </button>
          </div>
        </div>
      </header>

      <nav className="nav nav-5" aria-label="Primary">
        <button
          type="button"
          className={view === 'alpha' ? 'active' : undefined}
          onClick={() => setView('alpha')}
        >
          Alpha
        </button>
        <button
          type="button"
          className={view === 'auctions' ? 'active' : undefined}
          onClick={() => setView('auctions')}
        >
          Deals
        </button>
        <button
          type="button"
          className={view === 'owned' ? 'active' : undefined}
          onClick={() => setView('owned')}
        >
          My HSIs
        </button>
        <button
          type="button"
          className={view === 'addresses' ? 'active' : undefined}
          onClick={() => setView('addresses')}
        >
          Wallets
        </button>
        <button
          type="button"
          className={view === 'help' ? 'active' : undefined}
          onClick={() => setView('help')}
        >
          Help
        </button>
      </nav>

      <div className="toolbar">
        <div className="chip-row" role="group" aria-label="Chain filter">
          {(
            [
              ['both', 'Both'],
              ['ethereum', 'ETH'],
              ['pulsechain', 'PLS'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`chip${chainFilter === key ? ' active' : ''}`}
              onClick={() => setChainFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
        {view === 'owned' ? (
          <button
            type="button"
            className="btn primary"
            disabled={ownedLoading}
            onClick={() => void refreshOwned()}
          >
            {ownedLoading ? 'Loading…' : 'Refresh HSIs'}
          </button>
        ) : null}
        {view === 'auctions' || view === 'alpha' ? (
          <button
            type="button"
            className="btn primary"
            disabled={auctionLoading}
            onClick={() => void refreshAuctions(true)}
          >
            {auctionLoading ? 'Loading…' : 'Refresh'}
          </button>
        ) : null}
      </div>

      {view === 'alpha' ? (
        <AlphaView
          rows={alphaRows}
          quotes={menuQuotes}
          ownedRows={filteredOwned}
          watchlistEmpty={watchlist.length === 0}
          quoteChain={menuQuoteChain === 'ETH' ? 'ETH' : 'PLS'}
          chainFilterBoth={chainFilter === 'both'}
          depth={depth}
          loading={auctionLoading}
          ownedLoading={ownedLoading}
          errors={auctionErrors}
          ownedErrors={ownedErrors}
          onOpenDeals={() => setView('auctions')}
          onAddAddress={(address) => {
            const { list, error } = addWatchAddress(watchlist, address, '')
            if (error) return error
            setWatchlist(list)
            void refreshOwned(list)
            return null
          }}
          onUseSample={() => {
            const { list, error } = addWatchAddress(
              watchlist,
              SAMPLE_HSI_OWNER.address,
              SAMPLE_HSI_OWNER.label,
            )
            if (!error) {
              setWatchlist(list)
              void refreshOwned(list)
            }
          }}
        />
      ) : null}

      {view === 'owned' ? (
        <OwnedView
          rows={filteredOwned}
          errors={ownedErrors}
          observedAt={ownedAt}
          loading={ownedLoading}
          emptyWatchlist={watchlist.length === 0}
        />
      ) : null}

      {view === 'auctions' ? (
        <AuctionsView
          rows={filteredAuctions}
          errors={auctionErrors}
          savedAt={auctionAt}
          loading={auctionLoading}
          partial={auctionPartial}
          kindFilter={kindFilter}
          sortMode={sortMode}
          quotes={menuQuotes}
          chainLabel={menuQuoteChain}
          onKindFilter={setKindFilter}
          onSortMode={setSortMode}
          onRefresh={() => void refreshAuctions(true)}
        />
      ) : null}

      {view === 'addresses' ? (
        <AddressesView
          watchlist={watchlist}
          addrInput={addrInput}
          labelInput={labelInput}
          formError={formError}
          onAddrInput={setAddrInput}
          onLabelInput={setLabelInput}
          onSubmit={onAddAddress}
          onRemove={onRemove}
          onAddSample={onAddSample}
          onClearDemos={onClearDemos}
        />
      ) : null}

      {view === 'help' ? <HelpView /> : null}

      <DonateFoot />
    </div>
  )
}
