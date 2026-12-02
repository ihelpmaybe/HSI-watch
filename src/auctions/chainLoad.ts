import { HEX_ADDRESS, HEX_READ_ABI, type ChainKey, CHAINS } from '../hex'
import { publicClientFor } from '../rpc'
import type { QuoteSet } from '../quotes'
import { MAX_LIVE } from './constants'
import type { AuctionRow } from './types'
import { collectLiveEntries } from './reads'
import { loadIcosaLiquidatable } from './icosaLoad'
import { enrichLive } from './liveEnrich'

export async function loadChainAuctions(
  chain: ChainKey,
  quotes: QuoteSet,
): Promise<{ rows: AuctionRow[]; partial: boolean; errors: string[] }> {
  const errors: string[] = []
  const client = await publicClientFor(chain)
  if (!client) {
    return { rows: [], partial: false, errors: [`${CHAINS[chain].short}: no RPC`] }
  }

  const rows: AuctionRow[] = []
  let partial = false

  const icosa = await loadIcosaLiquidatable(chain, quotes, client)
  if (icosa.error) errors.push(icosa.error)
  rows.push(...icosa.rows)

  try {
    const liveEntries = await collectLiveEntries(client)
    const capped = liveEntries.slice(0, MAX_LIVE)
    partial = liveEntries.length > capped.length
    let currentDay = 0
    try {
      currentDay = Number(
        await client.readContract({
          address: HEX_ADDRESS,
          abi: HEX_READ_ABI,
          functionName: 'currentDay',
        }),
      )
    } catch {
      /* progress optional */
    }
    for (let i = 0; i < capped.length; i += 8) {
      const batch = capped.slice(i, i + 8)
      const part = await Promise.all(
        batch.map((entry) => enrichLive(chain, entry, quotes, client, currentDay)),
      )
      for (const row of part) {
        if (row) rows.push(row)
      }
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message.split('\n')[0] : String(error)
    errors.push(`${CHAINS[chain].short}: live liquidations failed (${msg.slice(0, 80)})`)
  }

  return { rows, partial, errors }
}
