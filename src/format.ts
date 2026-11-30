import { formatUnits, type Address } from 'viem'

const HEARTS = 8
const SHARES_DECIMALS = 12
const HDRN_DECIMALS = 9

export function formatHex(hearts: bigint | string, digits = 2): string {
  const n = typeof hearts === 'string' ? Number(hearts) : Number(formatUnits(hearts, HEARTS))
  if (!Number.isFinite(n)) return '—'
  return n.toLocaleString(undefined, { maximumFractionDigits: digits })
}

export function formatShares(shares: bigint | string, digits = 3): string {
  try {
    const raw = typeof shares === 'string' ? BigInt(shares) : shares
    const n = Number(formatUnits(raw, SHARES_DECIMALS))
    if (!Number.isFinite(n)) return '—'
    return n.toLocaleString(undefined, { maximumFractionDigits: digits })
  } catch {
    return '—'
  }
}

export function formatHdrn(amount: bigint | string, digits = 2): string {
  const raw = typeof amount === 'string' ? BigInt(amount) : amount
  const n = Number(formatUnits(raw, HDRN_DECIMALS))
  if (!Number.isFinite(n)) return '—'
  return compactNumber(n, digits)
}

/** 27800000 → "27.8M"; keep stake-sized numbers as full locale strings. */
export function compactNumber(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return '—'
  const abs = Math.abs(n)
  if (abs >= 1e9) return `${(n / 1e9).toFixed(digits)}B`
  if (abs >= 1e6) return `${(n / 1e6).toFixed(digits)}M`
  if (abs >= 100_000) return `${(n / 1e3).toFixed(digits)}K`
  return n.toLocaleString(undefined, {
    maximumFractionDigits: abs >= 100 ? 0 : 2,
  })
}

export function shortAddress(address: string): string {
  if (address.length < 12) return address
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

export function progressPct(lockedDay: number, stakedDays: number, currentDay: number): number {
  if (stakedDays <= 0) return 0
  const served = Math.max(0, Math.min(stakedDays, currentDay - lockedDay))
  return Math.round((served / stakedDays) * 1000) / 10
}

export function money(usd: number | null, digits = 2): string {
  if (usd == null || !Number.isFinite(usd)) return '—'
  return usd.toLocaleString(undefined, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: digits,
  })
}

/** Spot token USD with enough digits for HEX / HDRN / ICSA. */
export function tokenMoney(usd: number | null): string {
  if (usd == null || !Number.isFinite(usd) || usd <= 0) return '—'
  if (usd >= 1) return money(usd, 2)
  if (usd >= 0.01) return money(usd, 4)
  if (usd >= 0.0001) return money(usd, 6)
  // HDRN-scale: $0.0₈29 — not a 12-digit string and not scientific notation.
  const zeros = Math.max(0, -Math.floor(Math.log10(usd)) - 1)
  const sig = Math.max(1, Math.round(usd * 10 ** (zeros + 2)))
  const sub = String(zeros).replace(/[0-9]/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)] ?? d)
  return `$0.0${sub}${sig}`
}

/** Token priced in HEX (tokenUsd / hexUsd). */
export function tokenInHex(tokenUsd: number | null, hexUsd: number | null): number | null {
  if (tokenUsd == null || hexUsd == null) return null
  if (!Number.isFinite(tokenUsd) || !Number.isFinite(hexUsd) || hexUsd <= 0 || tokenUsd <= 0) {
    return null
  }
  return tokenUsd / hexUsd
}

export function formatHexBasis(hexPerToken: number | null): string {
  if (hexPerToken == null || !Number.isFinite(hexPerToken) || hexPerToken <= 0) return '—'
  if (hexPerToken >= 100) return `${hexPerToken.toFixed(0)} HEX`
  if (hexPerToken >= 1) return `${hexPerToken.toFixed(2)} HEX`
  if (hexPerToken >= 0.01) return `${hexPerToken.toFixed(4)} HEX`
  if (hexPerToken >= 1e-6) return `${hexPerToken.toFixed(8)} HEX`
  return `${hexPerToken.toExponential(2)} HEX`
}

/** Rough regime when ICSA & HDRN are both rich vs HEX (exit favored over hold). */
export function basisRegime(
  icsaPerHex: number | null,
  hdrnPerHex: number | null,
): { label: string; tone: 'exit' | 'hold' | 'mixed' | 'none' } {
  // Soft anchors from recent Pulse markets (~5–6 HEX/ICSA, ~3.5e-6 HEX/HDRN).
  // Not hard signals — just a strip hint when both legs lean the same way.
  const icsaRich = icsaPerHex != null && icsaPerHex >= 6.5
  const icsaCheap = icsaPerHex != null && icsaPerHex <= 4.5
  const hdrnRich = hdrnPerHex != null && hdrnPerHex >= 4.2e-6
  const hdrnCheap = hdrnPerHex != null && hdrnPerHex <= 2.8e-6
  if (icsaRich && hdrnRich) {
    return { label: 'ICSA and HDRN rich vs HEX', tone: 'exit' }
  }
  if (icsaCheap && hdrnCheap) {
    return { label: 'ICSA and HDRN cheap vs HEX', tone: 'hold' }
  }
  if (icsaRich && hdrnCheap) {
    return { label: 'Cheap HDRN in · rich ICSA out', tone: 'exit' }
  }
  if (icsaCheap && hdrnRich) {
    return { label: 'Rich HDRN in · cheap ICSA out', tone: 'hold' }
  }
  if (icsaCheap && !hdrnRich && !hdrnCheap) {
    return { label: 'ICSA cheap · HDRN mid', tone: 'hold' }
  }
  if (icsaPerHex == null && hdrnPerHex == null) return { label: '', tone: 'none' }
  return { label: 'Mixed vs HEX', tone: 'mixed' }
}

export function formatCountdown(secondsRemaining: number): string {
  if (secondsRemaining <= 0) return 'ended'
  const h = Math.floor(secondsRemaining / 3600)
  const m = Math.floor((secondsRemaining % 3600) / 60)
  if (h >= 24) {
    const d = Math.floor(h / 24)
    return `${d}d ${h % 24}h`
  }
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

/** Bid USD vs HEX principal USD — negative = discount, positive = premium. */
export function vsPrincipalPct(bidUsd: number | null, principalUsd: number | null): number | null {
  if (bidUsd == null || principalUsd == null) return null
  if (!Number.isFinite(bidUsd) || !Number.isFinite(principalUsd) || principalUsd <= 0) return null
  return ((bidUsd - principalUsd) / principalUsd) * 100
}

export function formatVsPrincipal(pct: number | null): string {
  if (pct == null || !Number.isFinite(pct)) return '—'
  const abs = Math.abs(pct)
  // Near-total "discount" is usually tiny bid vs big stake — don't say "100% cheaper"
  if (abs >= 99.5) {
    return pct < 0 ? 'tiny vs this' : 'huge vs this'
  }
  const digits = abs >= 10 ? 0 : 1
  const body = abs.toFixed(digits)
  if (pct > 0.05) return `${body}% more expensive`
  if (pct < -0.05) return `${body}% cheaper`
  return 'about even'
}

export function usdPerTShare(bidUsd: number | null, shares: bigint | string): string {
  if (bidUsd == null || !Number.isFinite(bidUsd)) return '—'
  try {
    const raw = typeof shares === 'string' ? BigInt(shares) : shares
    const t = Number(formatUnits(raw, SHARES_DECIMALS))
    if (!Number.isFinite(t) || t <= 0) return '—'
    return money(bidUsd / t, 4)
  } catch {
    return '—'
  }
}

/** T-Shares as a number (HEX share units ÷ 1e12). */
export function tSharesNumber(shares: bigint | string): number | null {
  try {
    const raw = typeof shares === 'string' ? BigInt(shares) : shares
    const t = Number(formatUnits(raw, SHARES_DECIMALS))
    return Number.isFinite(t) && t > 0 ? t : null
  } catch {
    return null
  }
}

/** Amount (HEX or USD) ÷ T-Shares → compact “n.nn HEX/T” style label. */
export function perTShareLabel(
  amount: number | null,
  shares: bigint | string,
  unit: string,
  digits = 4,
): string {
  if (amount == null || !Number.isFinite(amount)) return '—'
  const t = tSharesNumber(shares)
  if (t == null) return '—'
  return `${compactNumber(amount / t, digits)} ${unit}`
}

export function isValidAddress(value: string): value is Address {
  return /^0x[a-fA-F0-9]{40}$/.test(value.trim())
}
