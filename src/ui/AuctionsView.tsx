import { useEffect, useMemo, useState } from 'react'
import type { QuoteSet } from '../quotes'
import {
  type AuctionKind,
  type AuctionRow,
} from '../auctions'
import { buildOpportunityBoard, PLAY_VERDICT_LABEL, type PlayCard } from '../opportunityBoard'
import { CreateHsiCard } from './CreateHsiCard'
import { AuctionCard, groupSimilar } from './AuctionCard'

type KindFilter = 'all' | AuctionKind
type SortMode = 'arb' | 'ending' | 'size'

function PlayCta({
  play,
  onRefresh,
  primary,
}: {
  play: PlayCard
  onRefresh: () => void
  primary?: boolean
}) {
  const className = primary ? 'btn primary' : 'btn'
  if (play.ctaHref === '#refresh') {
    return (
      <button type="button" className={className} onClick={onRefresh}>
        {play.ctaLabel}
      </button>
    )
  }
  if (play.ctaHref.startsWith('#')) {
    return (
      <a className={className} href={play.ctaHref}>
        {play.ctaLabel}
      </a>
    )
  }
  return (
    <a className={className} href={play.ctaHref} target="_blank" rel="noreferrer">
      {play.ctaLabel}
    </a>
  )
}
function formatUpdatedAgo(iso: string | null, nowMs: number): string {
  if (!iso) return ''
  const then = new Date(iso).getTime()
  if (!Number.isFinite(then)) return ''
  const sec = Math.max(0, Math.floor((nowMs - then) / 1000))
  if (sec < 10) return 'just now'
  if (sec < 60) return `${sec}s ago`
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min}m ago`
  const hr = Math.floor(min / 60)
  if (hr < 48) return `${hr}h ago`
  const days = Math.floor(hr / 24)
  return `${days}d ago`
}

function EcosystemStory() {
  return (
    <details className="guide compact ecosystem-story">
      <summary>How this world works</summary>
      <div className="guide-body">
        <ol className="story-steps">
          <li>
            <strong>Wrap</strong> a HEX stake into an HSI (wrapper).
          </li>
          <li>
            <strong>Mint or loan Hedron (HDRN)</strong> against that stake.
          </li>
          <li>
            Miss payments ~90 days → <strong>auction</strong> on Hedron (bid burns HDRN).
          </li>
          <li>
            Winner gets the HSI → <strong>keep HEX</strong> or <strong>sell to Icosa for ICSA</strong>{' '}
            (button).
          </li>
        </ol>
        <p className="mythbust">
          Mythbust: liquidation and Icosa buyback do <strong>not</strong> burn the HEX stake. The HDRN
          bid burns; the stake moves. Icosa takes it when you click sell.
        </p>
        <details className="guide compact glossary">
          <summary>Glossary</summary>
          <div className="guide-body">
            <ul>
              <li>
                <strong>HEX</strong> — locked stake value.
              </li>
              <li>
                <strong>HSI</strong> — wrapper around a HEX stake.
              </li>
              <li>
                <strong>HDRN (Hedron)</strong> — minted/borrowed against HSIs; burned as auction bids.
              </li>
              <li>
                <strong>ICSA (Icosa)</strong> — paid when Icosa buys your HSI (`hexStakeSell`).
              </li>
              <li>
                <strong>shareRate</strong> — HEX global that sizes shares and ICSA mint math.
              </li>
              <li>
                <strong>5555d bonus</strong> — +10% ICSA on max-length stakes when sold to Icosa.
              </li>
              <li>
                <strong>90d default</strong> — Hedron loan clock; after this anyone can start an auction.
              </li>
            </ul>
          </div>
        </details>
      </div>
    </details>
  )
}

function PrimaryPlayStrip({
  plays,
  onRefresh,
}: {
  plays: PlayCard[]
  onRefresh: () => void
}) {
  const primary = plays.find((p) => p.primary) ?? plays[0]
  const others = plays.filter((p) => p.id !== primary?.id)
  if (!primary) return null

  return (
    <div className="primary-play-wrap">
      <article className={`primary-play verdict-${primary.verdict}`}>
        <div className="primary-play-main">
          <div className="primary-play-labels">
            <span className={`play-verdict ${primary.verdict}`}>
              {PLAY_VERDICT_LABEL[primary.verdict] ?? primary.verdict}
            </span>
            <span className="primary-play-kicker">Today&apos;s read</span>
          </div>
          <h2 className="primary-play-title">{primary.title}</h2>
          <p className="primary-play-summary">{primary.summary}</p>
          <p className="primary-play-detail">{primary.detail}</p>
        </div>
        <div className="primary-play-cta">
          <PlayCta play={primary} onRefresh={onRefresh} primary />
          <p className="cta-note">Watch-only — you sign on Hedron / Icosa / PulseX.</p>
        </div>
      </article>
      {others.length > 0 ? (
        <details className="guide compact other-plays">
          <summary>Other paths</summary>
          <div className="guide-body other-plays-list">
            {others.map((p) => (
              <div key={p.id} className={`other-play verdict-${p.verdict}`}>
                <div className="play-head">
                  <span className={`play-verdict ${p.verdict}`}>
                    {PLAY_VERDICT_LABEL[p.verdict] ?? p.verdict}
                  </span>
                  <strong>{p.title}</strong>
                </div>
                <p>{p.summary}</p>
                <PlayCta play={p} onRefresh={onRefresh} />
              </div>
            ))}
          </div>
        </details>
      ) : null}
    </div>
  )
}

export function AuctionsView({
  rows,
  errors,
  savedAt,
  loading,
  partial,
  kindFilter,
  sortMode,
  showLockedDust,
  buriedCount,
  quotes,
  chainLabel,
  onKindFilter,
  onSortMode,
  onShowLockedDust,
  onRefresh,
}: {
  rows: AuctionRow[]
  errors: string[]
  savedAt: string | null
  loading: boolean
  partial: boolean
  kindFilter: KindFilter
  sortMode: SortMode
  showLockedDust: boolean
  buriedCount: number
  quotes: QuoteSet
  chainLabel: string
  onKindFilter: (v: KindFilter) => void
  onSortMode: (v: SortMode) => void
  onShowLockedDust: (on: boolean) => void
  onRefresh: () => void
}) {
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [hexSize, setHexSize] = useState(10_000)
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15_000)
    return () => window.clearInterval(id)
  }, [])

  const live = rows.filter((r) => r.kind === 'live')
  const liquidatable = rows.filter((r) => r.kind === 'liquidatable')
  const upcoming = rows.filter((r) => r.kind === 'upcoming')
  const ago = formatUpdatedAgo(savedAt, nowMs)
  const board = useMemo(() => buildOpportunityBoard(quotes, rows, hexSize), [quotes, rows, hexSize])

  return (
    <section className="deals-scan">
      <PrimaryPlayStrip plays={board.plays} onRefresh={onRefresh} />

      <p className="status-line" id="auction-list">
        {loading
          ? 'Loading auction deals…'
          : savedAt
            ? `Cash lane · ${liquidatable.length} ready · ${live.length} bidding · ${upcoming.length} clock · ${ago}${partial ? ' · partial' : ''}${
                !showLockedDust && buriedCount > 0 ? ` · ${buriedCount} locked/dust hidden` : ''
              }`
            : 'Refresh to load auction deals.'}
      </p>

      <div className="toolbar filters">
        <div className="chip-row" role="group" aria-label="What can I do">
          {(
            [
              ['all', 'Everything'],
              ['liquidatable', 'I can buy'],
              ['live', 'I can bid'],
              ['upcoming', 'Clock'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`chip${kindFilter === key ? ' active' : ''}`}
              onClick={() => onKindFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="chip-row" role="group" aria-label="Sort">
          {(
            [
              ['arb', 'Best $ first'],
              ['ending', 'Soonest'],
              ['size', 'Biggest'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`chip${sortMode === key ? ' active' : ''}`}
              onClick={() => onSortMode(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="chip-row" role="group" aria-label="Locked and dust">
          <button
            type="button"
            className={`chip${showLockedDust ? ' active' : ''}`}
            onClick={() => onShowLockedDust(!showLockedDust)}
          >
            {showLockedDust
              ? 'Locked/dust: on'
              : `Show locked/dust${buriedCount ? ` (${buriedCount})` : ''}`}
          </button>
        </div>
      </div>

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
      {!loading && rows.length === 0 ? (
        <p className="empty">
          {!showLockedDust && buriedCount > 0
            ? `No cash or clock deals right now. ${buriedCount} locked/dust rows are hidden — turn on Show locked/dust if you want the noise.`
            : kindFilter === 'all'
              ? 'No auctions on this chain yet. Hit Refresh, or switch the chain chip.'
              : 'Nothing matches. Try Everything or refresh.'}
        </p>
      ) : null}

      <div className="card-grid">
        {groupSimilar(rows).map(({ row, extra }) => (
          <AuctionCard
            key={`${row.chain}:${row.kind}:${row.hsi}:${row.liquidationId ?? row.hsiIndex}`}
            row={row}
            hexUsd={quotes.hexUsd}
            extra={extra}
          />
        ))}
      </div>

      <div className="teach-rail">
        <EcosystemStory />
        <details className="guide compact make-hsi-sim">
          <summary>
            Simulate make-HSI
            {board.createArb.edgeLabel !== '—' ? ` · ${board.createArb.edgeLabel}` : ''}
          </summary>
          <div className="guide-body">
            <CreateHsiCard
              arb={board.createArb}
              chainLabel={chainLabel}
              hexSize={hexSize}
              onHexSize={setHexSize}
            />
          </div>
        </details>
      </div>
    </section>
  )
}
