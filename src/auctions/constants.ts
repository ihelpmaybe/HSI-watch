export const CACHE_KEY = 'hex-hsi-watch/auctions/v7'
/** Hedron bids are allowed for 86400s after (start + endOffset). */
export const BID_WINDOW_SEC = 86_400
/** How far back from the latest liquidation id to probe for still-open auctions. */
export const ID_LOOKBACK = 200
export const MULTICALL_BATCH = 40
export const MAX_LIVE = 40
