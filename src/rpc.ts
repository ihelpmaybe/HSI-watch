import { createPublicClient, http, type PublicClient } from 'viem'
import { mainnet } from 'viem/chains'
import { CHAINS, type ChainKey } from './hex'
import { rpcUrlsFor } from './rpcPrefs'

const pulsechain = {
  id: 369,
  name: 'PulseChain',
  nativeCurrency: { name: 'Pulse', symbol: 'PLS', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.pulsechain.com'] } },
} as const

export async function publicClientFor(chain: ChainKey): Promise<PublicClient | null> {
  const config = CHAINS[chain]
  const viemChain = chain === 'ethereum' ? mainnet : pulsechain
  for (const url of rpcUrlsFor(chain)) {
    try {
      const client = createPublicClient({
        chain: viemChain,
        transport: http(url, { timeout: 14_000, retryCount: 0 }),
      })
      const id = await client.getChainId()
      if (id !== config.chainId) continue
      return client as PublicClient
    } catch {
      /* try next */
    }
  }
  return null
}
