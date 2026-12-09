import { useState } from 'react'
import { BrandLogo } from './BrandLogo'
import { tokenMoney, formatHexBasis } from './format'
import { AddressesView, AuctionsView, OwnedView } from './dealsUi'
import { AlphaView } from './alphaUi'
import { DonateFoot } from './DonateFoot'
import { AppDrawer } from './ui/AppDrawer'
import { HexBackdrop } from './ui/HexChrome'
import { HelpView } from './ui/HelpView'
import { useHsiWatch } from './useHsiWatch'

export function App() {
  const [drawerOpen, setDrawerOpen] = useState(false)

  const {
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
    hasDemos,
    refreshOwned,
    refreshAuctions,
    onAddAddress,
    onRemove,
    onAddSample,
    onClearDemos,
    onAlphaAddAddress,
    onAlphaUseSample,
  } = useHsiWatch()

  function go(next: typeof view) {
    setView(next)
    setDrawerOpen(false)
  }

  return (
    <div className="app">
      <HexBackdrop />
      <header className="topbar">
        <button
          type="button"
          className={`menu-btn${drawerOpen ? ' is-open' : ''}`}
          aria-label="Menu"
          aria-expanded={drawerOpen}
          aria-controls="app-drawer"
          onClick={() => setDrawerOpen(true)}
        >
          <svg className="menu-btn-hex" viewBox="0 0 44 38" aria-hidden="true">
            <defs>
              <linearGradient id="menu-hex-grad" x1="12%" y1="8%" x2="88%" y2="92%">
                <stop offset="0%" stopColor="#FE01FA" />
                <stop offset="32%" stopColor="#FF0F6F" />
                <stop offset="52%" stopColor="#FF3D3D" />
                <stop offset="71%" stopColor="#FF851F" />
                <stop offset="100%" stopColor="#FFDB01" />
              </linearGradient>
            </defs>
            <polygon
              className="menu-btn-face"
              points="13,3.5 31,3.5 40,19 31,34.5 13,34.5 4,19"
            />
            <g className="menu-btn-lines">
              <rect className="menu-btn-line top" x="15" y="13.5" width="14" height="2" rx="1" />
              <rect className="menu-btn-line mid" x="15" y="18" width="14" height="2" rx="1" />
              <rect className="menu-btn-line bot" x="15" y="22.5" width="14" height="2" rx="1" />
            </g>
          </svg>
        </button>
        <BrandLogo className="brand-logo" />
        <div className="brand-copy">
          <h1>HSI Watch</h1>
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

      <AppDrawer
        open={drawerOpen}
        view={view}
        onClose={() => setDrawerOpen(false)}
        onGo={go}
      />

      <nav className="nav nav-5" aria-label="Primary">
        <button
          type="button"
          className={view === 'alpha' ? 'active' : undefined}
          onClick={() => setView('alpha')}
        >
          Now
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

      <main className="main">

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
          onAddAddress={onAlphaAddAddress}
          onUseSample={onAlphaUseSample}
        />
      ) : null}

      {view === 'owned' ? (
        <OwnedView
          rows={filteredOwned}
          errors={ownedErrors}
          observedAt={ownedAt}
          loading={ownedLoading}
          emptyWatchlist={watchlist.length === 0}
          onPasteWallet={() => setView('alpha')}
          onOpenWallets={() => setView('addresses')}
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
          showLockedDust={showLockedDust}
          buriedCount={buriedAuctionCount}
          quotes={menuQuotes}
          chainLabel={menuQuoteChain}
          onKindFilter={setKindFilter}
          onSortMode={setSortMode}
          onShowLockedDust={setShowLockedDust}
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
      <p className="donate-foot-note">Unofficial · watch-only · not financial advice</p>
      </main>
      <DonateFoot />
    </div>
  )
}
