import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { CHAINS } from './hex'
import type { QuoteSet } from './quotes'
import type { OwnedHsi } from './ownedHsi'
import {
  formatAuctionCountdown,
  type AuctionKind,
  type AuctionRow,
} from './auctions'
import { estimateCreateHsiArb } from './createHsiArb'
import { buildOpportunityBoard, PLAY_VERDICT_LABEL, type PlayCard } from './opportunityBoard'
import { formatShares, compactNumber, perTShareLabel, money } from './format'
import {
  isDemoWatchAddress,
  watchlistHasDemos,
  type WatchedAddress,
} from './watchlist'
import { RpcPrefs } from './RpcSettings'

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

export function OwnedView({
  rows,
  errors,
  observedAt,
  loading,
  emptyWatchlist,
}: {
  rows: OwnedHsi[]
  errors: string[]
  observedAt: string | null
  loading: boolean
  emptyWatchlist: boolean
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
        <p className="empty">No watched addresses yet. Open Wallets to add one.</p>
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
  quotes,
  chainLabel,
  onKindFilter,
  onSortMode,
  onRefresh,
}: {
  rows: AuctionRow[]
  errors: string[]
  savedAt: string | null
  loading: boolean
  partial: boolean
  kindFilter: KindFilter
  sortMode: SortMode
  quotes: QuoteSet
  chainLabel: string
  onKindFilter: (v: KindFilter) => void
  onSortMode: (v: SortMode) => void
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
            ? `Auctions: ${liquidatable.length} ready · ${live.length} bidding · ${upcoming.length} soon · ${ago}${partial ? ' · partial' : ''}`
            : 'Refresh to load auction deals.'}
      </p>

      <div className="toolbar filters">
        <div className="chip-row" role="group" aria-label="What can I do">
          {(
            [
              ['all', 'Everything'],
              ['liquidatable', 'I can buy'],
              ['live', 'I can bid'],
              ['upcoming', 'Not yet'],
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
          {kindFilter === 'all'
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

function CreateHsiCard({
  arb,
  chainLabel,
  hexSize,
  onHexSize,
}: {
  arb: ReturnType<typeof estimateCreateHsiArb>
  chainLabel: string
  hexSize: number
  onHexSize: (n: number) => void
}) {
  const tone =
    arb.stance === 'make_hsi'
      ? 'discount'
      : arb.stance === 'buy_icsa'
        ? 'buy-icsa'
        : arb.edgeUsd != null && arb.edgeUsd < 0
          ? 'premium'
          : 'par'
  const pill =
    arb.stance === 'make_hsi'
      ? 'Recommended now'
      : arb.stance === 'buy_icsa'
        ? 'ICSA looks cheap'
        : 'Make-HSI check'
  const resultLabel =
    arb.edgeUsd == null
      ? '—'
      : arb.stance === 'make_hsi'
        ? `Do it · ${arb.edgeLabel}`
        : arb.stance === 'buy_icsa'
          ? `ICSA looks cheap · skip make-HSI`
          : arb.edgeUsd > 0
            ? `Thin · ${arb.edgeLabel}`
            : `Skip · ${arb.edgeLabel}`

  return (
    <article className={`panel deal create-hsi nested-panel ${tone}`}>
      <div className="deal-status">
        <span
          className={`status-pill ${
            arb.stance === 'make_hsi'
              ? 'liquidatable'
              : arb.stance === 'buy_icsa'
                ? 'live'
                : 'upcoming'
          }`}
        >
          {pill}
        </span>
        <span className="meta">
          {chainLabel} · {arb.stakedDays}d stake
        </span>
      </div>
      <div className="panel-summary create-body">
        <h2 className="deal-title">Make an HSI → sell to Icosa</h2>
        <div className="chip-row size-row" role="group" aria-label="Example HEX size">
          {[1_000, 10_000, 50_000].map((n) => (
            <button
              key={n}
              type="button"
              className={`chip${hexSize === n ? ' active' : ''}`}
              onClick={() => onHexSize(n)}
            >
              {n.toLocaleString()} HEX
            </button>
          ))}
        </div>
        <p className="create-summary">{arb.summary}</p>
        {arb.tip ? <p className="create-tip">{arb.tip}</p> : null}
        <div className="compare">
          <div className="compare-col">
            <span className="deal-k">You pay</span>
            <strong>{arb.hexCostLabel}</strong>
            <span className="compare-note">{compactNumber(arb.hexAmount, 0)} HEX</span>
          </div>
          <div className="compare-mid" aria-hidden>
            →
          </div>
          <div className="compare-col">
            <span className="deal-k">You get back</span>
            <strong>{arb.icsaExitLabel}</strong>
            <span className="compare-note">~{arb.icsaAmount} ICSA</span>
          </div>
          <div className={`compare-col verdict ${tone}`}>
            <span className="deal-k">Result</span>
            <strong>{resultLabel}</strong>
            <span className="compare-note">
              {arb.stance === 'buy_icsa' && arb.icsaUndervaluedPct != null
                ? `ICSA ~${arb.icsaUndervaluedPct.toFixed(0)}% under HEX-implied`
                : arb.edgePct != null
                  ? `${arb.edgePct >= 0 ? '+' : ''}${arb.edgePct.toFixed(0)}%`
                  : 'example size'}
            </span>
          </div>
        </div>
        {arb.icsaImpliedLabel !== '—' ? (
          <p className="panel-sub basis-line">
            Spot ICSA {arb.icsaSpotLabel} · breakeven for make-HSI ~{arb.icsaImpliedLabel}
          </p>
        ) : null}
        <p className="panel-sub">{arb.steps}</p>
        <div className="deal-actions">
          {arb.stance === 'buy_icsa' ? (
            <>
              <a
                className="btn primary"
                href="https://pulsex.com/#/swap?outputCurrency=0xfc4913214444aF5c715cc9F7b52655e788A569ed"
                target="_blank"
                rel="noreferrer"
              >
                ICSA on PulseX
              </a>
              <a className="btn" href="https://app.icosa.pro/apps/hex" target="_blank" rel="noreferrer">
                Icosa app
              </a>
            </>
          ) : (
            <>
              <a className="btn primary" href="https://hedron.pro/#/dapp" target="_blank" rel="noreferrer">
                Hedron (make HSI)
              </a>
              <a className="btn" href="https://app.icosa.pro/apps/hex" target="_blank" rel="noreferrer">
                Icosa (sell HSI)
              </a>
            </>
          )}
        </div>
      </div>
    </article>
  )
}

function sameDeal(a: AuctionRow, b: AuctionRow): boolean {
  if (a.chain !== b.chain || a.kind !== b.kind) return false
  const aHex = a.stakedHexNum || 0
  const bHex = b.stakedHexNum || 0
  const hexBase = Math.max(aHex, bHex, 1)
  if (Math.abs(aHex - bHex) / hexBase > 0.01) return false
  if (a.bidFillUsdNum == null || b.bidFillUsdNum == null) return false
  if (Math.abs(a.bidFillUsdNum - b.bidFillUsdNum) > 0.02) return false
  return Math.abs((a.daysRemaining ?? 0) - (b.daysRemaining ?? 0)) <= 14
}

function groupSimilar(rows: AuctionRow[]): { row: AuctionRow; extra: number }[] {
  const used = new Set<number>()
  const out: { row: AuctionRow; extra: number }[] = []
  rows.forEach((row, i) => {
    if (used.has(i)) return
    let extra = 0
    for (let j = i + 1; j < rows.length; j++) {
      if (used.has(j)) continue
      if (!sameDeal(row, rows[j])) continue
      used.add(j)
      extra += 1
    }
    out.push({ row, extra })
  })
  return out
}

function AuctionCard({
  row,
  hexUsd,
  extra = 0,
}: {
  row: AuctionRow
  hexUsd: number | null
  extra?: number
}) {
  const [open, setOpen] = useState(false)
  const edge = row.arbEdgeUsdNum
  const principal = row.principalUsdNum
  const exitUsd = row.icsaExitUsdNum
  const locked =
    (row.daysRemaining ?? 0) > 730 &&
    principal != null &&
    (exitUsd == null || exitUsd < principal * 0.5)
  const good = edge != null && edge >= 25 && !locked
  const tiny = edge != null && edge > 0.05 && !good
  const bad = edge != null && edge < -0.05
  const dealClass = good ? 'discount' : bad ? 'premium' : 'par'
  const hexLabel = compactNumber(row.stakedHexNum || Number(row.stakedHex) || 0, 0)
  const bidHdrnCompact = compactNumber(Number(String(row.bidHdrn).replace(/,/g, '')) || 0, 1)
  const tLabel = row.tSharesLabel || formatShares(row.shares)
  const bidHexNum =
    row.bidFillUsdNum != null && hexUsd != null && hexUsd > 0
      ? row.bidFillUsdNum / hexUsd
      : null
  const bidHexLabel = bidHexNum != null ? `${compactNumber(bidHexNum, 2)} HEX` : '—'
  const entryHexPerT = perTShareLabel(bidHexNum, row.shares, 'HEX/T', 4)
  const stakeHexPerT = perTShareLabel(
    row.stakedHexNum || Number(row.stakedHex) || null,
    row.shares,
    'HEX/T',
    2,
  )

  const status =
    row.kind === 'live'
      ? { label: 'Can bid', hint: row.urgencyLabel || formatAuctionCountdown(row) }
      : row.kind === 'liquidatable'
        ? { label: 'Can buy', hint: row.urgencyLabel || 'Ready now' }
        : {
            label: row.daysUntilLiquidatable != null ? `Wait ${row.daysUntilLiquidatable}d` : 'Wait',
            hint: row.urgencyLabel || formatAuctionCountdown(row),
          }

  const verdict =
    row.kind === 'upcoming'
      ? good
        ? `If ready today · ~${row.arbEdgeUsd}`
        : 'Check back later'
      : locked
        ? `Locked ${row.daysRemaining}d · cash-out ${row.arbEdgeUsd}`
        : good
          ? `Looks good · ${row.arbEdgeUsd}`
          : tiny
            ? `Too small · ${row.arbEdgeUsd}`
            : bad
              ? `Looks weak · ${row.arbEdgeUsd}`
              : 'About even'

  const pass = locked || (tiny && row.kind !== 'upcoming')
  const nextStep =
    row.kind === 'upcoming'
      ? `Paper only — not buyable yet. ${status.hint}.`
      : pass
        ? 'Pass. Cash-out is too small for how long the HEX stays locked.'
        : row.kind === 'liquidatable'
          ? 'Buy Hedron → start auction → win → cash out or keep HEX.'
          : 'Buy Hedron to beat the bid → bid → claim → cash out or keep HEX.'

  return (
    <article className={`panel deal compact-deal ${dealClass} kind-${row.kind}`}>
      <div className="deal-status">
        <span className={`status-pill ${row.kind}`}>{status.label}</span>
        <span className="meta">
          Auction cash-out · {status.hint}
        </span>
      </div>

      <div
        className="panel-summary"
        role="button"
        tabIndex={0}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setOpen((v) => !v)
          }
        }}
      >
        <h2 className="deal-title">
          {hexLabel} HEX stake{extra > 0 ? ` · ${extra + 1} the same` : ''}
        </h2>
        <p className="panel-sub tshare-line">
          {tLabel} T-Shares
          {row.usdPerTShare !== '—' ? ` · ${row.usdPerTShare}/T` : ''}
          {bidHexNum != null ? ` · bid ≈ ${bidHexLabel}` : ''}
        </p>

        <div className="compare">
          <div className="compare-col">
            <span className="deal-k">You pay</span>
            <strong>{row.bidFillUsd}</strong>
            <span className="compare-note">
              Hedron fill{bidHexNum != null ? ` ≈ ${bidHexLabel}` : ''}
            </span>
          </div>
          <div className="compare-mid" aria-hidden>
            →
          </div>
          <div className="compare-col">
            <span className="deal-k">Cash out now</span>
            <strong>{row.icsaExitUsd}</strong>
            <span className="compare-note">sell HSI to Icosa</span>
          </div>
          <div className={`compare-col verdict ${dealClass}`}>
            <span className="deal-k">Result</span>
            <strong>{verdict}</strong>
            <span className="compare-note">
              {row.kind === 'upcoming' ? 'paper only' : 'if you cash out'}
            </span>
          </div>
        </div>

        <p className="panel-sub win-paths">
          You pay {row.bidFillUsd}. Selling to Icosa returns {row.icsaExitUsd}
          {edge != null ? ` (${edge >= 0 ? '+' : ''}${money(edge)} cash)` : ''}. The HEX inside is{' '}
          {row.principalUsd}, locked {row.daysRemaining}d — that gap is not spendable until the stake
          ends. Hedron is a loan against it, not a swap of the HEX.
        </p>
        <p className="panel-sub">{nextStep}</p>
        <span className="panel-more">{open ? 'Hide extras' : 'More numbers'}</span>
      </div>

      {open ? (
        <div className="panel-details">
          <dl className="grid compact">
            <dt>T-Shares</dt>
            <dd>{tLabel}</dd>
            <dt>Entry $/T-Share</dt>
            <dd>{row.usdPerTShare}</dd>
            <dt>Entry HEX/T-Share</dt>
            <dd>{entryHexPerT}</dd>
            <dt>Stake HEX/T-Share</dt>
            <dd>{stakeHexPerT}</dd>
            <dt>Bid in HEX terms</dt>
            <dd>
              {bidHexLabel}
              {bidHexNum != null && row.stakedHexNum > 0
                ? ` · ${(100 * bidHexNum / row.stakedHexNum).toFixed(2)}% of stake HEX`
                : ''}
            </dd>
            <dt>Hedron amount</dt>
            <dd>
              {bidHdrnCompact} HDRN · mid {row.bidUsd}
            </dd>
            <dt>Buy that Hedron</dt>
            <dd>
              {row.bidFillUsd}
              {row.bidFillSlippageLabel !== '—' ? ` (${row.bidFillSlippageLabel})` : ''}
            </dd>
            <dt>HEX in the stake</dt>
            <dd>
              {hexLabel} · ~{row.principalUsd}
            </dd>
            <dt>Icosa pays</dt>
            <dd>~{row.icsaExitAmount} ICSA</dd>
            <dt>Pay vs cash-out</dt>
            <dd>{row.vsIcosaFillLabel}</dd>
            <dt>Pay vs HEX value</dt>
            <dd>{row.vsPrincipalFillLabel || row.vsPrincipalLabel}</dd>
            <dt>If you keep HEX</dt>
            <dd>
              {row.daysRemaining}d left · {row.progressPct}% done
            </dd>
            <dt>Minted / bonus</dt>
            <dd>
              {row.mintedDays ?? '—'}d · {row.launchBonusLabel}
            </dd>
          </dl>
          {row.howToBuy ? <p className="how-to">{row.howToBuy}</p> : null}
          {pass && row.kind !== 'upcoming' ? (
            <div className="deal-actions">
              {row.buyHdrnUrl ? (
                <a className="btn" href={row.buyHdrnUrl} target="_blank" rel="noreferrer">
                  Buy Hedron
                </a>
              ) : null}
              <a className="btn" href={row.hedronUrl} target="_blank" rel="noreferrer">
                Bid
              </a>
              <a className="btn" href={row.icosaUrl} target="_blank" rel="noreferrer">
                Cash out
              </a>
            </div>
          ) : null}
        </div>
      ) : null}

      {row.kind !== 'upcoming' && !pass ? (
        <div className="deal-actions">
          {row.buyHdrnUrl ? (
            <a className="btn primary" href={row.buyHdrnUrl} target="_blank" rel="noreferrer">
              1. Buy Hedron
            </a>
          ) : null}
          <a className="btn" href={row.hedronUrl} target="_blank" rel="noreferrer">
            2. Bid
          </a>
          <a className="btn" href={row.icosaUrl} target="_blank" rel="noreferrer">
            3. Cash out
          </a>
        </div>
      ) : null}
    </article>
  )
}

export function AddressesView({
  watchlist,
  addrInput,
  labelInput,
  formError,
  onAddrInput,
  onLabelInput,
  onSubmit,
  onRemove,
  onAddSample,
  onClearDemos,
}: {
  watchlist: WatchedAddress[]
  addrInput: string
  labelInput: string
  formError: string | null
  onAddrInput: (v: string) => void
  onLabelInput: (v: string) => void
  onSubmit: (e: FormEvent) => void
  onRemove: (id: string) => void
  onAddSample: () => void
  onClearDemos: () => void
}) {
  const hasDemos = watchlistHasDemos(watchlist)
  return (
    <section>
      {hasDemos ? (
        <div className="banner demo-ask" role="status">
          <p>
            <strong className="demo-chip">Demo data</strong>
            Sample public wallet on this list — not yours.
          </p>
          <div className="empty-actions">
            <button type="button" className="btn" onClick={onClearDemos}>
              Clear demo data
            </button>
          </div>
        </div>
      ) : null}
      <form className="form" onSubmit={onSubmit}>
        <label>
          Public address
          <input
            value={addrInput}
            onChange={(e) => onAddrInput(e.target.value)}
            placeholder="0x…"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <label>
          Label (optional)
          <input
            value={labelInput}
            onChange={(e) => onLabelInput(e.target.value)}
            placeholder="Vault / cold / etc."
          />
        </label>
        {formError ? <div className="error-list">{formError}</div> : null}
        <div className="form-actions">
          <button type="submit" className="btn primary">
            Add address
          </button>
          <button type="button" className="btn" onClick={onAddSample}>
            Load demo data
          </button>
          {hasDemos ? (
            <button type="button" className="btn" onClick={onClearDemos}>
              Clear demo data
            </button>
          ) : null}
        </div>
      </form>

      {watchlist.length === 0 ? <p className="empty">Watchlist is empty.</p> : null}
      {watchlist.map((entry) => (
        <article className="panel" key={entry.id}>
          <div className="addr-row">
            <div>
              <strong>
                {isDemoWatchAddress(entry.address) ? (
                  <span className="demo-chip" title="Sample public wallet — not yours">
                    Demo
                  </span>
                ) : null}
                {entry.label}
              </strong>
              <code>{entry.address}</code>
            </div>
            <button type="button" className="btn" onClick={() => onRemove(entry.id)}>
              Remove
            </button>
          </div>
        </article>
      ))}
      <p className="status-line">
        Watchlist stays in this device&apos;s localStorage. No keys, no wallet connect.
      </p>
      <RpcPrefs />
    </section>
  )
}
