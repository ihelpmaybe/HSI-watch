import { compactNumber } from '../format'
import { estimateCreateHsiArb } from '../createHsiArb'


export function CreateHsiCard({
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
