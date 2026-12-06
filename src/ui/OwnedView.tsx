import { useState } from 'react'
import { CHAINS } from '../hex'
import type { OwnedHsi } from '../ownedHsi'
import { formatShares, compactNumber } from '../format'
import { isDemoWatchAddress } from '../watchlist'

export function OwnedView({
  rows,
  errors,
  observedAt,
  loading,
  emptyWatchlist,
  onPasteWallet,
  onOpenWallets,
}: {
  rows: OwnedHsi[]
  errors: string[]
  observedAt: string | null
  loading: boolean
  emptyWatchlist: boolean
  onPasteWallet?: () => void
  onOpenWallets?: () => void
}) {
  const allKeep =
    rows.length > 0 && rows.every((r) => r.sellEdgeUsdNum != null && r.sellEdgeUsdNum < -0.5)
  return (
    <section>
      <p className="status-line">
        {loading
          ? 'Reading HSIM…'
          : observedAt
            ? `${rows.length} HSI${rows.length === 1 ? '' : 's'} · updated ${new Date(observedAt).toLocaleString()}`
            : 'Add an address to load owned HSIs.'}
      </p>
      <p className="panel-sub owned-intro">
        {allKeep
          ? `All ${rows.length}: keep. Icosa pays less than the HEX inside. Selling does not burn the stake — it hands it to Icosa.`
          : 'Compare keep HEX vs sell to Icosa. Selling hands over the stake; it does not burn it.'}
      </p>
      {errors.length > 0 ? (
        <div className="error-list">
          Some reads failed
          <ul>
            {errors.slice(0, 6).map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {emptyWatchlist ? (
        <div className="empty empty-actions-block">
          <p>No watched addresses yet. Paste a public wallet on Now — or manage the list under Wallets.</p>
          <div className="empty-actions">
            {onPasteWallet ? (
              <button type="button" className="btn primary" onClick={onPasteWallet}>
                Paste on Now
              </button>
            ) : null}
            {onOpenWallets ? (
              <button type="button" className="btn" onClick={onOpenWallets}>
                Open Wallets
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
      {!loading && !emptyWatchlist && rows.length === 0 ? (
        <p className="empty">No HSIs found for these addresses on the selected chains.</p>
      ) : null}
      <div className="card-grid">
        {rows.map((row) => (
          <OwnedCard key={`${row.chain}:${row.hsi}`} row={row} quiet={allKeep} />
        ))}
      </div>
    </section>
  )
}

function OwnedCard({ row, quiet }: { row: OwnedHsi; quiet?: boolean }) {
  const [open, setOpen] = useState(false)
  const edge = row.sellEdgeUsdNum
  const tone =
    edge == null ? 'par' : edge > 0.5 ? 'discount' : edge < -0.5 ? 'premium' : 'par'

  return (
    <article className={`panel deal compact-deal ${tone}`}>
      <div className="deal-status">
        <span className={`status-pill ${edge != null && edge > 0.5 ? 'liquidatable' : 'upcoming'}`}>
          {row.sellVerdict}
        </span>
        <span className="meta">
          {isDemoWatchAddress(row.owner) ? (
            <span className="demo-chip" title="Sample public wallet — not yours">
              Demo
            </span>
          ) : null}
          {row.ownerLabel} · {CHAINS[row.chain].short}
        </span>
      </div>
      <div
        className="panel-summary"
        role="button"
        tabIndex={0}
        aria-expanded={open}
        aria-label={open ? 'Hide HSI numbers' : 'Show more HSI numbers'}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setOpen((v) => !v)
          }
        }}
      >
        <h2 className="deal-title">
          {compactNumber(row.stakedHexNum || Number(row.stakedHex) || 0, 0)} HEX stake
        </h2>
        <div className="compare">
          <div className="compare-col">
            <span className="deal-k">Keep (HEX value)</span>
            <strong>{row.principalUsd}</strong>
            <span className="compare-note">{row.daysRemaining}d lock left</span>
          </div>
          <div className="compare-mid" aria-hidden>
            vs
          </div>
          <div className="compare-col">
            <span className="deal-k">Sell to Icosa</span>
            <strong>{row.icsaExitUsd}</strong>
            <span className="compare-note">~{row.icsaExitAmount} ICSA</span>
          </div>
          <div className={`compare-col verdict ${tone}`}>
            <span className="deal-k">Edge</span>
            <strong>{row.sellEdgeUsd}</strong>
            <span className="compare-note">exit − HEX principal</span>
          </div>
        </div>
        {quiet ? null : <p className="panel-sub">{row.sellTip}</p>}
        <span className="panel-more">{open ? 'Hide extras' : 'More numbers'}</span>
      </div>
      {open ? (
        <div className="panel-details">
          <dl className="grid compact">
            <dt>T-Shares</dt>
            <dd>{formatShares(row.shares)}</dd>
            <dt>Progress</dt>
            <dd>
              {row.progressPct}% · {row.stakedDays}d total
            </dd>
            <dt>Minted days</dt>
            <dd>{row.mintedDays ?? '—'}</dd>
            <dt>Form</dt>
            <dd>{row.tokenized ? 'tokenized NFT' : 'detokenized'}</dd>
          </dl>
        </div>
      ) : null}
      <div className="deal-actions">
        {edge != null && edge > 0.5 ? (
          <a className="btn primary" href={row.icosaUrl} target="_blank" rel="noreferrer">
            Icosa (sell HSI)
          </a>
        ) : (
          <a className="btn" href={row.explorerUrl} target="_blank" rel="noreferrer">
            Explorer
          </a>
        )}
        <a className="btn" href={row.hedronUrl} target="_blank" rel="noreferrer">
          Hedron
        </a>
        {edge != null && edge > 0.5 ? (
          <a className="btn" href={row.explorerUrl} target="_blank" rel="noreferrer">
            Explorer
          </a>
        ) : (
          <a className="btn" href={row.icosaUrl} target="_blank" rel="noreferrer">
            Icosa
          </a>
        )}
      </div>
    </article>
  )
}
