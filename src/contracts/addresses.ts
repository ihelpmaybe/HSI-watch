/** Canonical PulseChain / Ethereum state-fork addresses (same 0x on both chains). */

export const HEX_ADDRESS = '0x2b591e99afE9f32eAA6214f7B7629768c40Eeb39' as const
/** Bridged HEX on PulseChain — ERC-20 only, no stake interface. */
export const EHEX_ADDRESS = '0x57fde0a71132198BBeC939B98976993d8D89D225' as const
export const HDRN_ADDRESS = '0x3819f64f282bf135d62168C1e513280dAF905e06' as const
export const ICSA_ADDRESS = '0xfc4913214444aF5c715cc9F7b52655e788A569ed' as const
export const HSIM_ADDRESS = '0x8BD3d1472A656e312E94fB1BbdD599B8C51D18e3' as const
/** WAATSA ERC-721 — We Are All the SA (Icosa NFT stake tickets). */
export const WAATSA_ADDRESS = '0x2520E62474bA3085693f856B3E93fa6C92a4EF48' as const
/** HSI implementation template used by HSIM clones (not a live stake). */
export const HSI_TEMPLATE_ADDRESS = '0x64De999CE2FCbCf4f37AB16341de78DDF8722aD2' as const
/** Hedron / WAATSA royalty + payment flow sink (not an admin key). */
export const HDRN_FLOW_ADDRESS = '0xF447BE386164dADfB5d1e7622613f289F17024D8' as const

export const CONTRACTS = {
  hex: { address: HEX_ADDRESS, name: 'HEX', symbol: 'HEX', decimals: 8 },
  ehex: { address: EHEX_ADDRESS, name: 'HEX from Ethereum', symbol: 'eHEX', decimals: 8 },
  hdrn: { address: HDRN_ADDRESS, name: 'Hedron', symbol: 'HDRN', decimals: 9 },
  icsa: { address: ICSA_ADDRESS, name: 'Icosa', symbol: 'ICSA', decimals: 9 },
  hsim: { address: HSIM_ADDRESS, name: 'HEX Stake Instance Manager', symbol: 'HSI' },
  waatsa: { address: WAATSA_ADDRESS, name: 'We Are All the SA', symbol: 'WAATSA' },
  hsiTemplate: { address: HSI_TEMPLATE_ADDRESS, name: 'HEX Stake Instance (template)' },
  hdrnFlow: { address: HDRN_FLOW_ADDRESS, name: 'Hedron flow' },
} as const
