import { type FormEvent } from 'react'
import {
  isDemoWatchAddress,
  watchlistHasDemos,
  type WatchedAddress,
} from '../watchlist'
import { RpcPrefs } from '../RpcSettings'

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
      <p className="status-line rpc-jump-hint">
        Flaky public RPC? <a href="#rpc-prefs">Add your own below</a> — tried first on the next
        refresh.
      </p>
      <RpcPrefs />
    </section>
  )
}
