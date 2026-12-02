import { useState } from 'react'
import {
  fetchRemoteVersion,
  isNewerBuild,
  localAppBuild,
  reloadForUpdate,
} from './appUpdate'
import { assetUrl } from './assetUrl'
import { tokenMoney, formatHexBasis } from './format'
import { AddressesView, AuctionsView, OwnedView } from './dealsUi'
import { AlphaView } from './alphaUi'
import { DonateFoot } from './DonateFoot'
import { AppUpdatePrompt } from './ui/AppUpdatePrompt'
import { HelpView } from './ui/HelpView'
import { useHsiWatch } from './useHsiWatch'

export function App() {
  const [updateNote, setUpdateNote] = useState<string | null>(null)
  const [updateBusy, setUpdateBusy] = useState(false)
  const [updateReady, setUpdateReady] = useState(false)

  async function checkAppUpdate() {
    setUpdateBusy(true)
    setUpdateNote(null)
    setUpdateReady(false)
    try {
      const remote = await fetchRemoteVersion()
      const local = localAppBuild()
      if (isNewerBuild(remote.build, local)) {
        setUpdateReady(true)
        setUpdateNote('Newer build ready. Reload to receive it?')
      } else {
        setUpdateNote(`You're on the latest (${local}).`)
      }
    } catch (error) {
      setUpdateNote(error instanceof Error ? error.message : 'Check failed.')
    } finally {
      setUpdateBusy(false)
    }
  }

  const {
    view,
    setView,
    chainFilter,
    setChainFilter,
    kindFilter,
    setKindFilter,
    sortMode,
    setSortMode,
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
        <button
          type="button"
          className="btn"
          disabled={updateBusy}
          onClick={() => void checkAppUpdate()}
        >
          {updateBusy ? 'Checking…' : 'Check app update'}
        </button>
        {updateReady ? (
          <button type="button" className="btn primary" onClick={reloadForUpdate}>
            Reload update
          </button>
        ) : null}
      </div>

      {updateNote ? <p className="status-line">{updateNote}</p> : null}

      <AppUpdatePrompt productName="HEX HSI Watch" />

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
