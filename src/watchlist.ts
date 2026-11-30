import { getAddress, type Address } from 'viem'
import { isValidAddress, shortAddress } from './format'

export interface WatchedAddress {
  id: string
  address: Address
  label: string
  createdAt: string
}

const STORAGE_KEY = 'hex-hsi-watch/watchlist/v1'

/** Public sample with known HSIs (also used in HEX Watch). */
export const SAMPLE_HSI_OWNER: WatchedAddress = {
  id: 'sample-hsi-owner',
  address: '0x7Bc305aDd61a819C139FC78852896e6871219750',
  label: 'Sample HSI owner',
  createdAt: '2024-01-01T00:00:00.000Z',
}

export function loadWatchlist(): WatchedAddress[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as WatchedAddress[]
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item) => item && isValidAddress(String(item.address)))
      .map((item) => ({
        id: String(item.id || crypto.randomUUID()),
        address: getAddress(item.address),
        label: String(item.label || shortAddress(item.address)),
        createdAt: String(item.createdAt || new Date().toISOString()),
      }))
  } catch {
    return []
  }
}

export function saveWatchlist(list: WatchedAddress[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
}

export function addWatchAddress(
  list: WatchedAddress[],
  addressRaw: string,
  labelRaw: string,
): { list: WatchedAddress[]; error?: string } {
  const trimmed = addressRaw.trim()
  if (!isValidAddress(trimmed)) {
    return { list, error: 'Enter a valid 0x address.' }
  }
  const address = getAddress(trimmed)
  if (list.some((e) => e.address.toLowerCase() === address.toLowerCase())) {
    return { list, error: 'Address already on the watchlist.' }
  }
  const label = labelRaw.trim() || shortAddress(address)
  const next = [
    {
      id: crypto.randomUUID(),
      address,
      label,
      createdAt: new Date().toISOString(),
    },
    ...list,
  ]
  saveWatchlist(next)
  return { list: next }
}

export function removeWatchAddress(list: WatchedAddress[], id: string): WatchedAddress[] {
  const next = list.filter((e) => e.id !== id)
  saveWatchlist(next)
  return next
}

export function updateWatchLabel(
  list: WatchedAddress[],
  id: string,
  label: string,
): WatchedAddress[] {
  const next = list.map((e) =>
    e.id === id ? { ...e, label: label.trim() || shortAddress(e.address) } : e,
  )
  saveWatchlist(next)
  return next
}

export function ensureSampleWatchlist(list: WatchedAddress[]): WatchedAddress[] {
  if (list.length > 0) return list
  const next = [SAMPLE_HSI_OWNER]
  saveWatchlist(next)
  return next
}
