import { useState } from 'react'
import {
  formatAuctionCountdown,
  type AuctionRow,
} from '../auctions'
import {
  dealLane,
  laneLabel,
  lockAdjustedLabel,
  MIN_CASH_EDGE,
} from '../dealLanes'
import { formatShares, compactNumber, money, perTShareLabel } from '../format'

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

export function groupSimilar(rows: AuctionRow[]): { row: AuctionRow; extra: number }[] {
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

export function AuctionCard({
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
  const lane = dealLane(row)
  const locked = lane === 'locked'
  const good = edge != null && edge >= MIN_CASH_EDGE && lane === 'cash'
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
  const stakeHex = row.stakedHexNum || Number(row.stakedHex) || 0
  const bidPct =
    bidHexNum != null && stakeHex > 0 ? (100 * bidHexNum) / stakeHex : null
  const entryHexPerT = perTShareLabel(bidHexNum, row.shares, 'HEX/T', 4)
  const stakeHexPerT = perTShareLabel(
    row.stakedHexNum || Number(row.stakedHex) || null,
    row.shares,
    'HEX/T',
    2,
  )
  const laneHint =
    lane === 'cash'
      ? 'Cash out now'
      : lane === 'locked'
        ? 'Locked HEX — not cash'
        : lane === 'dust'
          ? 'Dust edge'
          : lane === 'clock'
            ? 'Clock — not buyable yet'
            : 'Other'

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
    lane === 'clock'
      ? row.daysUntilLiquidatable != null
        ? `${row.arbEdgeUsd} in ${row.daysUntilLiquidatable}d`
        : `Paper · ${row.arbEdgeUsd}`
      : locked
        ? `Locked ${row.daysRemaining}d · ${lockAdjustedLabel(row)}`
        : good
          ? `Looks good · ${row.arbEdgeUsd}`
          : tiny || lane === 'dust'
            ? `Too small · ${row.arbEdgeUsd}`
            : bad
              ? `Looks weak · ${row.arbEdgeUsd}`
              : 'About even'

  const pass = locked || lane === 'dust' || (tiny && row.kind !== 'upcoming')
  const nextStep =
    lane === 'clock'
      ? `Paper only — not buyable yet. ${status.hint}.`
      : pass
        ? locked
          ? 'Pass for cash. HEX stays locked for years — edge per year is tiny.'
          : 'Pass. Cash-out edge is dust.'
        : row.kind === 'liquidatable'
          ? 'Buy Hedron → start auction → win → cash out or keep HEX.'
          : 'Buy Hedron to beat the bid → bid → claim → cash out or keep HEX.'

  return (
    <article className={`panel deal compact-deal ${dealClass} kind-${row.kind} lane-${lane}`}>
      <div className="deal-status">
        <span className={`status-pill lane-${lane}`}>{laneLabel(lane)}</span>
        <span className={`status-pill ${row.kind}`}>{status.label}</span>
        <span className="meta">
          {laneHint} · {status.hint}
        </span>
      </div>

      <div
        className="panel-summary"
        role="button"
        tabIndex={0}
        aria-expanded={open}
        aria-label={open ? 'Hide deal numbers' : 'Show more deal numbers'}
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
          {lane === 'cash' && bidPct != null ? ` · ${bidPct.toFixed(2)}% of stake HEX` : ''}
          {lane === 'locked' || lane === 'cash' ? ` · ${lockAdjustedLabel(row)}` : ''}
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
