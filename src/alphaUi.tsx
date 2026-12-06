import { useMemo, useState, type FormEvent } from 'react'
import type { AuctionRow } from './auctions'
import type { QuoteSet } from './quotes'
import type { OwnedHsi } from './ownedHsi'
import { isLongLock } from './dealLanes'
import { buildAlphaBoard, type AlphaMove, type StakeAdvice } from './opportunityAlpha'
import { compactNumber, formatShares } from './format'

function MoveCta({
  label,
  href,
  onOpenDeals,
  primary,
}: {
  label: string
  href: string
  onOpenDeals: () => void
  primary?: boolean
}) {
  const className = primary ? 'btn primary' : 'btn'
  if (href === '#deals') {
    return (
      <button type="button" className={className} onClick={onOpenDeals}>
        {label}
      </button>
    )
  }
  if (href === '#alpha-address') {
    return (
      <a className={className} href="#alpha-address">
        {label}
      </a>
    )
  }
  return (
    <a className={className} href={href} target="_blank" rel="noreferrer">
      {label}
    </a>
  )
}

function MoveCard({
  move,
  onOpenDeals,
  noob,
}: {
  move: AlphaMove
  onOpenDeals: () => void
  noob: boolean
}) {
  return (
    <article className={`move-card tone-${move.tone}`}>
      <div className="move-top">
        <span className={`move-pill ${move.tone}`}>
          {move.tone === 'go' ? 'Do' : move.tone === 'wait' ? 'Wait' : 'Hold'}
        </span>
        {move.meta ? <span className="meta">{move.meta}</span> : null}
      </div>
      <h2 className="move-title">{move.title}</h2>
      {noob || move.tone === 'go' ? <p className="move-reason">{move.reason}</p> : null}
      <div className="move-cta">
        <MoveCta label={move.ctaLabel} href={move.ctaHref} onOpenDeals={onOpenDeals} primary />
      </div>
    </article>
  )
}

function StakeCard({
  stake,
  noob,
  compact,
}: {
  stake: StakeAdvice
  noob: boolean
  compact?: boolean
}) {
  return (
    <article className={`stake-card tone-${stake.tone}`}>
      <div className="move-top">
        <span className={`move-pill ${stake.tone}`}>{stake.moveTitle}</span>
        <span className="meta">
          {stake.ownerLabel} · {stake.chainShort} · {stake.daysLeft}d left
        </span>
      </div>
      <h3 className="stake-hex">{stake.hexLabel}</h3>
      <div className="stake-compare">
        <div>
          <span className="deal-k">Keep</span>
          <strong>{stake.keepUsd}</strong>
        </div>
        <div>
          <span className="deal-k">Icosa exit</span>
          <strong>{stake.exitUsd}</strong>
        </div>
        <div>
          <span className="deal-k">Edge</span>
          <strong>{stake.edgeUsd}</strong>
        </div>
      </div>
      {noob && !compact ? <p className="move-reason">{stake.moveReason}</p> : null}
      <div className="move-cta">
        {stake.tone === 'go' ? (
          <a className="btn primary" href={stake.primaryHref} target="_blank" rel="noreferrer">
            {stake.primaryLabel}
          </a>
        ) : null}
        <a className="btn" href={stake.secondaryHref} target="_blank" rel="noreferrer">
          {stake.secondaryLabel}
        </a>
      </div>
    </article>
  )
}

function MiniAuction({
  row,
  onOpenDeals,
}: {
  row: AuctionRow
  onOpenDeals: () => void
}) {
  const hexLabel = compactNumber(row.stakedHexNum || Number(row.stakedHex) || 0, 0)
  const tLabel = row.tSharesLabel || formatShares(row.shares)
  return (
    <article className="stake-card tone-wait">
      <div className="move-top">
        <span className="move-pill wait">Open</span>
        <span className="meta">{row.urgencyLabel || row.kind}</span>
      </div>
      <h3 className="stake-hex">
        Best auction · {hexLabel} HEX · {tLabel} T
      </h3>
      <div className="stake-compare">
        <div>
          <span className="deal-k">Pay in HDRN</span>
          <strong>{row.bidFillUsd}</strong>
        </div>
        <div>
          <span className="deal-k">HEX inside</span>
          <strong>{row.principalUsd}</strong>
        </div>
        <div>
          <span className="deal-k">Cash out</span>
          <strong>{row.arbEdgeUsd}</strong>
        </div>
        <div>
          <span className="deal-k">Icosa pays</span>
          <strong>{row.icsaExitUsd}</strong>
        </div>
      </div>
      <p className="move-reason">
        Winning gives you the locked HEX, not liquid HEX. Selling that HSI to Icosa is a separate
        choice and only pays {row.icsaExitUsd}. Minting Hedron is a loan against the stake, not a
        way to turn the HEX into HDRN.
      </p>
      <div className="move-cta">
        <button type="button" className="btn primary" onClick={onOpenDeals}>
          Full Deals board
        </button>
      </div>
    </article>
  )
}

export function AlphaView({
  rows,
  quotes,
  ownedRows,
  watchlistEmpty,
  quoteChain,
  chainFilterBoth,
  depth,
  loading,
  ownedLoading,
  errors,
  ownedErrors,
  onOpenDeals,
  onAddAddress,
  onUseSample,
}: {
  rows: AuctionRow[]
  quotes: QuoteSet
  ownedRows: OwnedHsi[]
  watchlistEmpty: boolean
  quoteChain: 'ETH' | 'PLS'
  chainFilterBoth: boolean
  depth: 'noob' | 'advanced'
  loading: boolean
  ownedLoading: boolean
  errors: string[]
  ownedErrors: string[]
  onOpenDeals: () => void
  onAddAddress: (address: string) => string | null
  onUseSample: () => void
}) {
  const noob = depth === 'noob'
  const [addr, setAddr] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const board = useMemo(
    () =>
      buildAlphaBoard(quotes, rows, ownedRows, {
        quoteChain,
        chainFilterBoth,
        watchlistEmpty,
        ownedLoading,
      }),
    [quotes, rows, ownedRows, quoteChain, chainFilterBoth, watchlistEmpty, ownedLoading],
  )

  function submit(e: FormEvent) {
    e.preventDefault()
    const err = onAddAddress(addr)
    if (err) {
      setFormError(err)
      return
    }
    setFormError(null)
    setAddr('')
  }

  const allErrors = [...errors, ...ownedErrors]

  return (
    <section className={`alpha-home ${noob ? 'depth-noob' : 'depth-advanced'}`}>
      <form id="alpha-address" className="alpha-address" onSubmit={submit}>
        <label className="alpha-address-label" htmlFor="alpha-addr-input">
          Your wallet
        </label>
        <div className="alpha-address-row">
          <input
            id="alpha-addr-input"
            value={addr}
            onChange={(e) => setAddr(e.target.value)}
            placeholder="0x… paste address"
            autoComplete="off"
            spellCheck={false}
          />
          <button type="submit" className="btn primary" disabled={ownedLoading}>
            Watch
          </button>
        </div>
        {formError ? <p className="form-error">{formError}</p> : null}
        <p className="alpha-address-hint">
          {ownedLoading
            ? 'Reading your HSIs…'
            : watchlistEmpty
              ? 'Public read only — we never ask to connect or sign.'
              : `${ownedRows.length} HSI${ownedRows.length === 1 ? '' : 's'} loaded · add another address anytime`}
          {watchlistEmpty ? (
            <>
              {' '}
              <button type="button" className="text-btn" onClick={onUseSample}>
                Load demo data
              </button>
            </>
          ) : null}
        </p>
      </form>

      {allErrors.length > 0 ? (
        <div className="error-list">
          Some reads failed
          <ul>
            {allErrors.slice(0, 4).map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="alpha-now">
        <p className="alpha-now-kicker">{loading ? 'Loading board…' : 'Right now'}</p>
        <h2 className="alpha-summary">{board.summary}</h2>
        {quotes.source === 'none' ? (
          <p className="alpha-market-line">Prices loading…</p>
        ) : (
          <>
            <p className="alpha-market-line">{board.market.icsaLine}</p>
            <p className="alpha-market-line">{board.market.hdrnLine}</p>
          </>
        )}
        {board.market.quotesNote ? (
          <p className="quotes-note">{board.market.quotesNote}</p>
        ) : null}
      </div>

      {board.focusedAuction &&
      !isLongLock(board.focusedAuction) &&
      (board.focusedAuction.arbEdgeUsdNum ?? 0) >= 1 &&
      !board.moves.some((m) => m.id === 'auction' || m.id === 'auction-lock' || m.id === 'auction-wait') ? (
        <div className="alpha-section">
          <h3 className="alpha-section-h">Auction</h3>
          <MiniAuction row={board.focusedAuction} onOpenDeals={onOpenDeals} />
        </div>
      ) : !board.focusedAuction && !loading ? (
        <div className="alpha-section">
          <h3 className="alpha-section-h">Auction</h3>
          <p className="empty">No auction on this chain yet. Refresh, or switch to Both.</p>
        </div>
      ) : null}

      {board.moves.some((m) => m.id !== 'add') ? (
        <div className="alpha-section alpha-moves">
          <h3 className="alpha-section-h">What to do</h3>
          {board.moves
            .filter((m) => m.id !== 'add')
            .map((m) => (
              <MoveCard key={m.id} move={m} onOpenDeals={onOpenDeals} noob={noob} />
            ))}
        </div>
      ) : null}

      {board.stakes.length > 0 ? (
        <div className="alpha-section alpha-stakes">
          <h3 className="alpha-section-h">Your HSIs</h3>
          {board.stakes.every((s) => s.tone === 'hold' && s.moveTitle === board.stakes[0]?.moveTitle) ? (
            <p className="status-line">
              All {board.stakes.length}: keep. Icosa pays less than the HEX inside.
            </p>
          ) : null}
          {board.stakes.slice(0, 8).map((s) => (
            <StakeCard
              key={s.key}
              stake={s}
              noob={noob}
              compact={board.stakes.every((x) => x.tone === 'hold')}
            />
          ))}
          {board.stakes.length > 8 ? (
            <p className="status-line">{board.stakes.length - 8} more on My HSIs.</p>
          ) : null}
        </div>
      ) : null}

      <p className="cta-note">Watch-only. Sign on Hedron / Icosa / PulseX when you act.</p>
    </section>
  )
}
