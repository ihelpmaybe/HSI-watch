import {
  HDRN_ABI,
  HDRN_ADDRESS,
  HEX_ABI,
  HEX_ADDRESS,
  HSI_ABI as HSI_FULL_ABI,
  HSIM_ABI as HSIM_FULL_ABI,
  HSIM_ADDRESS,
  ICSA_ABI,
  ICSA_ADDRESS,
  LOAN_DEFAULT_THRESHOLD,
  LOAN_INTEREST_RESOLUTION,
  LOAN_PAYMENT_WINDOW,
  WAATSA_ABI,
  WAATSA_ADDRESS,
  EHEX_ADDRESS,
  HDRN_FLOW_ADDRESS,
  HSI_TEMPLATE_ADDRESS,
  CONTRACTS,
} from './contracts'

export type ChainKey = 'ethereum' | 'pulsechain'

export {
  CONTRACTS,
  EHEX_ADDRESS,
  HDRN_ABI,
  HDRN_ADDRESS,
  HDRN_FLOW_ADDRESS,
  HEX_ABI,
  HEX_ADDRESS,
  HSI_FULL_ABI,
  HSI_TEMPLATE_ADDRESS,
  HSIM_FULL_ABI,
  HSIM_ADDRESS,
  ICSA_ABI,
  ICSA_ADDRESS,
  LOAN_DEFAULT_THRESHOLD,
  LOAN_INTEREST_RESOLUTION,
  LOAN_PAYMENT_WINDOW,
  WAATSA_ABI,
  WAATSA_ADDRESS,
}

/** Narrow typed fragments for viem `functionName` inference (call sites). */

export const HDRN_READ_ABI = [
  {
    type: 'function',
    name: 'currentDay',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ type: 'uint256' }],
  },
] as const

export const HSIM_ABI = [
  {
    type: 'function',
    name: 'hsiCount',
    stateMutability: 'view',
    inputs: [{ name: 'hsiOwner', type: 'address' }],
    outputs: [{ type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'hsiLists',
    stateMutability: 'view',
    inputs: [
      { name: 'hsiOwner', type: 'address' },
      { name: 'hsiIndex', type: 'uint256' },
    ],
    outputs: [{ type: 'address' }],
  },
  {
    type: 'function',
    name: 'balanceOf',
    stateMutability: 'view',
    inputs: [{ name: 'owner', type: 'address' }],
    outputs: [{ type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'tokenOfOwnerByIndex',
    stateMutability: 'view',
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'index', type: 'uint256' },
    ],
    outputs: [{ type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'hsiToken',
    stateMutability: 'view',
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    outputs: [{ type: 'address' }],
  },
] as const

/** Official HSI instance surface (`stakeDataFetch` / `share`). */
export const HSI_ABI = [
  {
    type: 'function',
    name: 'stakeDataFetch',
    stateMutability: 'view',
    inputs: [],
    outputs: [
      {
        type: 'tuple',
        components: [
          { name: 'stakeId', type: 'uint40' },
          { name: 'stakedHearts', type: 'uint72' },
          { name: 'stakeShares', type: 'uint72' },
          { name: 'lockedDay', type: 'uint16' },
          { name: 'stakedDays', type: 'uint16' },
          { name: 'unlockedDay', type: 'uint16' },
          { name: 'isAutoStake', type: 'bool' },
        ],
      },
    ],
  },
  {
    type: 'function',
    name: 'share',
    stateMutability: 'view',
    inputs: [],
    outputs: [
      {
        type: 'tuple',
        components: [
          { name: 'stakeId', type: 'uint40' },
          { name: 'stakeShares', type: 'uint72' },
          { name: 'lockedDay', type: 'uint16' },
          { name: 'stakedDays', type: 'uint16' },
        ],
        name: 'stake',
      },
      { name: 'mintedDays', type: 'uint16' },
      { name: 'launchBonus', type: 'uint8' },
      { name: 'loanStart', type: 'uint16' },
      { name: 'loanedDays', type: 'uint16' },
      { name: 'interestRate', type: 'uint32' },
      { name: 'paymentsMade', type: 'uint8' },
      { name: 'isLoaned', type: 'bool' },
    ],
  },
] as const

export const HDRN_LIQUIDATION_ABI = [
  {
    type: 'function',
    name: 'liquidationList',
    stateMutability: 'view',
    inputs: [{ name: 'liquidationId', type: 'uint256' }],
    outputs: [
      { name: 'liquidationStart', type: 'uint256' },
      { name: 'hsiAddress', type: 'address' },
      { name: 'bidAmount', type: 'uint96' },
      { name: 'liquidator', type: 'address' },
      { name: 'endOffset', type: 'uint88' },
      { name: 'isActive', type: 'bool' },
    ],
  },
  {
    type: 'event',
    name: 'LoanLiquidateStart',
    inputs: [
      { name: 'data', type: 'uint256', indexed: false },
      { name: 'borrower', type: 'address', indexed: true },
      { name: 'stakeId', type: 'uint40', indexed: true },
      { name: 'liquidationId', type: 'uint40', indexed: true },
    ],
  },
  {
    type: 'event',
    name: 'LoanLiquidateBid',
    inputs: [
      { name: 'data', type: 'uint256', indexed: false },
      { name: 'bidder', type: 'address', indexed: true },
      { name: 'stakeId', type: 'uint40', indexed: true },
      { name: 'liquidationId', type: 'uint40', indexed: true },
    ],
  },
  {
    type: 'event',
    name: 'LoanLiquidateExit',
    inputs: [
      { name: 'data', type: 'uint256', indexed: false },
      { name: 'liquidator', type: 'address', indexed: true },
      { name: 'stakeId', type: 'uint40', indexed: true },
      { name: 'liquidationId', type: 'uint40', indexed: true },
    ],
  },
] as const

export const HEX_READ_ABI = [
  {
    type: 'function',
    name: 'currentDay',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'stakeCount',
    stateMutability: 'view',
    inputs: [{ name: 'stakerAddr', type: 'address' }],
    outputs: [{ type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'stakeLists',
    stateMutability: 'view',
    inputs: [
      { name: 'stakerAddr', type: 'address' },
      { name: 'stakeIndex', type: 'uint256' },
    ],
    outputs: [
      { name: 'stakeId', type: 'uint40' },
      { name: 'stakedHearts', type: 'uint72' },
      { name: 'stakeShares', type: 'uint72' },
      { name: 'lockedDay', type: 'uint16' },
      { name: 'stakedDays', type: 'uint16' },
      { name: 'unlockedDay', type: 'uint16' },
      { name: 'isAutoStake', type: 'bool' },
    ],
  },
] as const

/** Public shareList getter — stake tuple omits hearts (matches on-chain ABI encoding). */
export const HDRN_SHARE_LIST_ABI = [
  {
    type: 'function',
    name: 'shareList',
    stateMutability: 'view',
    inputs: [{ name: 'stakeId', type: 'uint256' }],
    outputs: [
      { name: 'stakeId', type: 'uint256' },
      { name: 'stakeShares', type: 'uint256' },
      { name: 'lockedDay', type: 'uint256' },
      { name: 'stakedDays', type: 'uint256' },
      { name: 'mintedDays', type: 'uint256' },
      { name: 'launchBonus', type: 'uint256' },
      { name: 'loanStart', type: 'uint256' },
      { name: 'loanedDays', type: 'uint256' },
      { name: 'interestRate', type: 'uint256' },
      { name: 'paymentsMade', type: 'uint256' },
      { name: 'isLoaned', type: 'uint256' },
    ],
  },
] as const

export interface ChainConfig {
  key: ChainKey
  label: string
  short: string
  chainId: number
  explorerAddress: (address: string) => string
  explorerTx?: (hash: string) => string
  rpcUrls: string[]
  hedronUrl: string
  icosaUrl: string
}

export const CHAINS: Record<ChainKey, ChainConfig> = {
  ethereum: {
    key: 'ethereum',
    label: 'Ethereum',
    short: 'ETH',
    chainId: 1,
    explorerAddress: (address) => `https://etherscan.io/address/${address}`,
    explorerTx: (hash) => `https://etherscan.io/tx/${hash}`,
    rpcUrls: [
      'https://eth.drpc.org',
      'https://ethereum-rpc.publicnode.com',
      'https://ethereum.publicnode.com',
      'https://rpc.mevblocker.io',
    ],
    hedronUrl: 'https://hedron.pro/#/dapp',
    icosaUrl: 'https://app.icosa.pro',
  },
  pulsechain: {
    key: 'pulsechain',
    label: 'PulseChain',
    short: 'PLS',
    chainId: 369,
    explorerAddress: (address) => `https://scan.pulsechain.com/address/${address}`,
    explorerTx: (hash) => `https://scan.pulsechain.com/tx/${hash}`,
    rpcUrls: [
      'https://pulsechain-rpc.publicnode.com',
      'https://pulsechain.publicnode.com',
      'https://rpc.pulsechain.com',
    ],
    hedronUrl: 'https://hedron.pro/#/dapp',
    icosaUrl: 'https://app.icosa.pro',
  },
}

export const BOTH_CHAINS: ChainKey[] = ['ethereum', 'pulsechain']
