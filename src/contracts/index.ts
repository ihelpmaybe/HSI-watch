/**
 * Protocol contracts — full verified ABIs from scan.pulsechain.com (+ HSI from Hedron source).
 * Same addresses on Ethereum mainnet and PulseChain (state fork).
 */
import type { Abi } from 'viem'

import {
  CONTRACTS,
  EHEX_ADDRESS,
  HDRN_ADDRESS,
  HDRN_FLOW_ADDRESS,
  HEX_ADDRESS,
  HSI_TEMPLATE_ADDRESS,
  HSIM_ADDRESS,
  ICSA_ADDRESS,
  WAATSA_ADDRESS,
} from './addresses'

import hexAbiJson from './hex.abi.json'
import hedronAbiJson from './hedron.abi.json'
import icosaAbiJson from './icosa.abi.json'
import hsimAbiJson from './hsim.abi.json'
import waatsaAbiJson from './waatsa.abi.json'
import hsiAbiJson from './hsi.abi.json'

export {
  CONTRACTS,
  EHEX_ADDRESS,
  HDRN_ADDRESS,
  HDRN_FLOW_ADDRESS,
  HEX_ADDRESS,
  HSI_TEMPLATE_ADDRESS,
  HSIM_ADDRESS,
  ICSA_ADDRESS,
  WAATSA_ADDRESS,
}

export const HEX_ABI = hexAbiJson as Abi
export const HDRN_ABI = hedronAbiJson as Abi
export const ICSA_ABI = icosaAbiJson as Abi
export const HSIM_ABI = hsimAbiJson as Abi
export const WAATSA_ABI = waatsaAbiJson as Abi
/** Per-instance HSI clone ABI (from Hedron HEXStakeInstance interface/source). */
export const HSI_ABI = hsiAbiJson as Abi

/** @deprecated alias — prefer HDRN_ABI */
export const HEDRON_ABI = HDRN_ABI
/** @deprecated alias — prefer ICSA_ABI */
export const ICOSA_ABI = ICSA_ABI

export const LOAN_PAYMENT_WINDOW = 30
export const LOAN_DEFAULT_THRESHOLD = 90
export const LOAN_INTEREST_RESOLUTION = 1_000_000n
