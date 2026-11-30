/**
 * Extended HSI / Hedron / Icosa arb + extraction simulations (PulseChain tape).
 * Advisory math only — not financial advice.
 */
const HEX_USD = 0.002814195399592734
const HDRN_USD = 9.617800178941015e-9
const ICSA_USD = 0.015416033026174879
const SHARE_RATE = 466785n
const SHARE_RATE_N = 466785
const LPB_D = 1820n
const LPB_H = 150n * 10n ** 15n
const SHARE_RATE_SCALE = 100000n
const LOAN_INTEREST_RESOLUTION = 1000000n

// Live PulseX HDRN/HEX reserves (MCP)
const HDRN_HEX = {
  hex: BigInt(Math.floor(1727642.73931967 * 1e8)),
  hdrn: BigInt(Math.floor(509512376151.122205488 * 1e9)),
}
// HDRN/WPLS
const HDRN_WPLS = {
  hdrn: BigInt(Math.floor(300915188873.817483634 * 1e9)),
  wpls: BigInt(Math.floor(264543398.990351544072891989 * 1e18)),
}
const PLS_USD = 0.000010832867466278695

function hexBonusHearts(hearts, stakedDays) {
  const cappedExtraDays = stakedDays > 1 ? BigInt(Math.min(stakedDays - 1, 3640)) : 0n
  const cappedHearts = hearts <= LPB_H ? hearts : LPB_H
  return hearts + (hearts * (cappedExtraDays * LPB_H + cappedHearts * LPB_D)) / (LPB_D * LPB_H)
}
function estimateStakeShares(hearts, stakedDays) {
  return (hexBonusHearts(hearts, stakedDays) * SHARE_RATE_SCALE) / SHARE_RATE
}
function estimateSell(shares, stakedDays, mintedDays = 0, launchBonus = 0) {
  const remain = stakedDays - mintedDays
  if (remain <= 0) return 0n
  const borrowableHdrn = shares * BigInt(remain)
  const payout = borrowableHdrn / (SHARE_RATE / 10n)
  const hl = (payout * BigInt(1000 + launchBonus)) / 1000n - payout
  const qc = stakedDays === 5555 ? (payout * 110n) / 100n - payout : 0n
  return payout + hl + qc
}
function startingBid(shares, loanedDays, paymentsMade, interestRate, outstandingDays) {
  const loanTermPaid = paymentsMade * 30
  let loanTermRemaining = loanedDays - loanTermPaid
  if (loanTermRemaining < 0) loanTermRemaining = 0
  let out = outstandingDays
  if (out > loanTermRemaining) out = loanTermRemaining
  if (out < 0) out = 0
  const principal = shares * BigInt(loanTermRemaining)
  const interest =
    (shares * BigInt(out) * (interestRate * BigInt(out))) / LOAN_INTEREST_RESOLUTION
  return principal + interest
}
function amountInForExactOut(rin, rout, aout) {
  if (aout <= 0n || aout >= rout || rin <= 0n) return null
  return (rin * aout * 1000n) / ((rout - aout) * 997n) + 1n
}

function buyHdrnViaHex(hdrnWei) {
  const ain = amountInForExactOut(HDRN_HEX.hex, HDRN_HEX.hdrn, hdrnWei)
  if (ain == null) return null
  const fillUsd = (Number(ain) / 1e8) * HEX_USD
  const spot = (Number(hdrnWei) / 1e9) * HDRN_USD
  return { fillUsd, spot, slipPct: ((fillUsd - spot) / spot) * 100, route: 'HDRN/HEX' }
}
function buyHdrnViaPls(hdrnWei) {
  const ain = amountInForExactOut(HDRN_WPLS.wpls, HDRN_WPLS.hdrn, hdrnWei)
  if (ain == null) return null
  const fillUsd = (Number(ain) / 1e18) * PLS_USD
  const spot = (Number(hdrnWei) / 1e9) * HDRN_USD
  return { fillUsd, spot, slipPct: ((fillUsd - spot) / spot) * 100, route: 'HDRN/WPLS' }
}
function bestHdrnBuy(hdrnWei) {
  const a = buyHdrnViaHex(hdrnWei)
  const b = buyHdrnViaPls(hdrnWei)
  if (!a && !b) return null
  if (!a) return b
  if (!b) return a
  return a.fillUsd <= b.fillUsd ? a : b
}

const icsaPerHex = ICSA_USD / HEX_USD
const hdrnPerHex = HDRN_USD / HEX_USD
const tShareUsd =
  ((SHARE_RATE_N * 1e7) / 1e8) * HEX_USD /* hearts/T ≈ shareRate*1e7 without LPB */

// --- Make-HSI ---
const makeSweep = []
for (const days of [365, 1825, 3650, 5555]) {
  for (const hexAmt of [1_000, 10_000, 100_000]) {
    const hearts = BigInt(Math.round(hexAmt * 1e8))
    const shares = estimateStakeShares(hearts, days)
    const icsa = Number(estimateSell(shares, days)) / 1e9
    const cost = hexAmt * HEX_USD
    const exit = icsa * ICSA_USD
    makeSweep.push({
      days,
      hexAmt,
      tShares: Number(shares) / 1e12,
      icsa,
      cost: +cost.toFixed(4),
      exit: +exit.toFixed(4),
      edgePct: +(((exit - cost) / cost) * 100).toFixed(2),
      impliedIcosa: +(cost / icsa).toFixed(4),
    })
  }
}
const make10k = makeSweep.find((r) => r.days === 5555 && r.hexAmt === 10_000)

// --- Loan dump ---
const shares10k = estimateStakeShares(BigInt(Math.round(10_000 * 1e8)), 5555)
const loanHdrn = Number(shares10k * 5555n) / 1e9
const loanDumpBeMult = 10_000 * HEX_USD / (loanHdrn * HDRN_USD)

// --- Auction grid with real fills ---
const auctionGrid = []
for (const tShares of [0.5, 1, 5, 20, 50]) {
  for (const loanedDays of [556, 2000, 5555]) {
    const sh = BigInt(Math.round(tShares * 1e12))
    const bid = startingBid(sh, loanedDays, 0, 54n, 90)
    const fill = bestHdrnBuy(bid)
    const mintedDays = Math.max(0, 5555 - loanedDays)
    const exitIcosa =
      (Number(estimateSell(sh, 5555, mintedDays)) / 1e9) * ICSA_USD
    // principal approx with ~2x LPB for 5555
    const approxHearts = (Number(sh) * SHARE_RATE_N) / 1e5 / 2
    const principalUsd = (approxHearts / 1e8) * HEX_USD
    if (!fill) {
      auctionGrid.push({
        tShares,
        loanedDays,
        bidHdrn: Number(bid) / 1e9,
        unfillable: true,
      })
      continue
    }
    auctionGrid.push({
      tShares,
      loanedDays,
      bidHdrn: +(Number(bid) / 1e9).toFixed(2),
      fillUsd: +fill.fillUsd.toFixed(4),
      slipPct: +fill.slipPct.toFixed(2),
      route: fill.route,
      principalUsd: +principalUsd.toFixed(2),
      exitIcosaUsd: +exitIcosa.toFixed(4),
      edgeKeepUsd: +(principalUsd - fill.fillUsd).toFixed(2),
      edgeExitUsd: +(exitIcosa - fill.fillUsd).toFixed(4),
      roiKeepPct: +(((principalUsd - fill.fillUsd) / fill.fillUsd) * 100).toFixed(0),
      keepBeatsExit: principalUsd > exitIcosa,
    })
  }
}

// --- Staking yields from pool payout deltas ---
const hdrnPP = { d1651: 635718438695906102n, d1650: 635441077046400982n }
const icsaPP = { d1651: 614903661662683307182215n, d1650: 614696437620925215482063n }
const hdrnDelta = hdrnPP.d1651 - hdrnPP.d1650
const icsaDelta = icsaPP.d1651 - icsaPP.d1650

function hdrnStakeDaily(hdrnAmt) {
  const amountWei = BigInt(Math.floor(hdrnAmt * 1e9))
  const points = amountWei / SHARE_RATE
  const dailyIcosaWei = (points * hdrnDelta) / 10n ** 18n
  const dailyIcosa = Number(dailyIcosaWei) / 1e9
  const stakeUsd = hdrnAmt * HDRN_USD
  const dailyUsd = dailyIcosa * ICSA_USD
  return {
    hdrnAmt,
    stakeUsd: +stakeUsd.toFixed(6),
    dailyIcosa: +dailyIcosa.toFixed(6),
    dailyUsd: +dailyUsd.toFixed(8),
    aprPct: stakeUsd > 0 ? +((dailyUsd * 365) / stakeUsd * 100).toFixed(2) : null,
  }
}

const stakeYields = [1e9, 1e12, 1e15].map(hdrnStakeDaily)

// ICSA stake: points = amount/shareRate, burns ICSA while staked
function icsaStakeDaily(icsaAmt) {
  const amountWei = BigInt(Math.floor(icsaAmt * 1e9))
  const points = amountWei / SHARE_RATE
  const dailyIcosaWei = (points * icsaDelta) / 10n ** 18n
  const dailyIcosa = Number(dailyIcosaWei) / 1e9
  const stakeUsd = icsaAmt * ICSA_USD
  const dailyUsd = dailyIcosa * ICSA_USD
  return {
    icsaAmt,
    stakeUsd: +stakeUsd.toFixed(4),
    dailyIcosa: +dailyIcosa.toFixed(4),
    dailyUsd: +dailyUsd.toFixed(4),
    aprPct: stakeUsd > 0 ? +((dailyUsd * 365) / stakeUsd * 100).toFixed(2) : null,
  }
}
const icsaStakeYields = [100, 1000, 10000].map(icsaStakeDaily)

// --- Sensitivity: ICSA multiples until make-HSI flips ---
const icsaSens = []
for (const mult of [1, 2, 5, 10, 20, 22, 25, 50]) {
  const sim = ICSA_USD * mult
  const exit = make10k.icsa * sim
  const edgePct = ((exit - make10k.cost) / make10k.cost) * 100
  icsaSens.push({
    mult,
    icsaUsd: +sim.toFixed(4),
    edgePct: +edgePct.toFixed(1),
    play: edgePct > 2 ? 'MAKE_HSI' : 'BUY_OR_HOLD_ICSA',
  })
}

// --- HDRN multiples until loan-dump flips ---
const hdrnSens = []
for (const mult of [1, 10, 100, 500, 800, 820, 1000]) {
  const sim = HDRN_USD * mult
  const hdrnUsd = loanHdrn * sim
  const ratio = hdrnUsd / make10k.cost
  hdrnSens.push({
    mult,
    hdrnUsd: +sim.toExponential(3),
    loanUsd: +hdrnUsd.toFixed(2),
    vsHexPct: +(ratio * 100).toFixed(1),
    dump: ratio > 1.05,
  })
}

// Regime decision tree at current tape
const fillable = auctionGrid.filter((r) => !r.unfillable)
const bestAuction = [...fillable].sort((a, b) => b.roiKeepPct - a.roiKeepPct)[0]

const out = {
  asOf: new Date().toISOString(),
  chain: 'pulsechain',
  tape: {
    HEX_USD,
    HDRN_USD,
    ICSA_USD,
    shareRate: SHARE_RATE_N,
    icsaPerHex: +icsaPerHex.toFixed(4),
    hdrnPerHex: +hdrnPerHex.toExponential(3),
    icsaRegime: icsaPerHex >= 6.5 ? 'RICH' : icsaPerHex <= 4.5 ? 'CHEAP' : 'MID',
    hdrnRegime: hdrnPerHex >= 4.2e-6 ? 'RICH' : hdrnPerHex <= 2.8e-6 ? 'CHEAP' : 'MID',
    tShareUsdRough: +tShareUsd.toFixed(2),
    hdrnLiqUsd: 25926,
    dayBurnsRecent: 0,
  },
  makeHsi: {
    example10k5555: make10k,
    sweep: makeSweep,
    breakevenIcosaUsd: +(make10k.cost / make10k.icsa).toFixed(4),
    multipleVsSpot: +((make10k.cost / make10k.icsa) / ICSA_USD).toFixed(1),
  },
  loanDump: {
    hdrnFrom10k5555: +loanHdrn.toFixed(0),
    loanUsdSpot: +(loanHdrn * HDRN_USD).toFixed(4),
    vsHexPct: +(((loanHdrn * HDRN_USD) / make10k.cost) * 100).toFixed(3),
    breakevenMultiple: +loanDumpBeMult.toFixed(0),
  },
  auctions: {
    bestByKeepRoi: bestAuction,
    grid: fillable,
    unfillable: auctionGrid.filter((r) => r.unfillable).length,
    rule: 'After winning, KEEP the HEX stake. ICSA exit is a floor check only — principal dominates.',
  },
  staking: {
    hdrnPoolDayDelta: hdrnDelta.toString(),
    icsaPoolDayDelta: icsaDelta.toString(),
    hdrnStake: stakeYields,
    icsaStake: icsaStakeYields,
    note: 'Recent Hedron dayBurntTotal=0; pool deltas are mostly seed/carry, not auction burns.',
  },
  sensitivity: { icsaSens, hdrnSens },
  ranking: [
    {
      rank: 1,
      id: 'auction_keep',
      title: 'Auction → keep HEX stake',
      edge: 'extreme',
      when: 'Any liquidatable/live HSI where HDRN fill << principal',
      now: bestAuction
        ? `Best sim ROI keep ~${bestAuction.roiKeepPct}% (${bestAuction.tShares} T / ${bestAuction.loanedDays}d loan)`
        : 'no fillable',
    },
    {
      rank: 2,
      id: 'buy_icsa',
      title: 'Buy / hold ICSA',
      edge: 'relative',
      when: 'ICSA spot << HEX-implied make-HSI (~22x undervalued now)',
      now: `Spot $${ICSA_USD.toFixed(4)} vs BE $${(make10k.cost / make10k.icsa).toFixed(4)}`,
    },
    {
      rank: 3,
      id: 'hold_hex',
      title: 'Hold existing HEX / HSI',
      edge: 'avoidance',
      when: 'ICSA exits destroy value; HDRN mid/cheap so no forced loan',
      now: 'Do not hexStakeSell into this tape',
    },
    {
      rank: 4,
      id: 'mint_hdrn',
      title: 'Mint HDRN (do not loan)',
      edge: 'optionality',
      when: 'Want auction fuel without 90d default risk for dust USD',
      now: `Full loan on 10k HEX ≈ $${(loanHdrn * HDRN_USD).toFixed(3)} — not worth collateral risk`,
    },
    {
      rank: 5,
      id: 'stake_icsa',
      title: 'Stake ICSA (dual yield)',
      edge: 'passive',
      when: 'No actionable auctions; parking ICSA bought cheap',
      now: icsaStakeYields[1]
        ? `~${icsaStakeYields[1].aprPct}% APR sample on 1k ICSA (1-day delta annualized)`
        : '',
    },
    {
      rank: 6,
      id: 'stake_hdrn',
      title: 'Stake HDRN → ICSA',
      edge: 'weak / competing',
      when: 'Burns elevated AND you will not need HDRN for auctions',
      now: 'Burns ~0; APR from seed dust only — prefer auction inventory',
    },
    {
      rank: 7,
      id: 'make_hsi',
      title: 'Make HSI → sell ICSA',
      edge: 'NEGATIVE',
      when: 'Only if ICSA ≳ 22× current spot',
      now: `${make10k.edgePct}% on 10k/5555 example`,
    },
    {
      rank: 8,
      id: 'loan_dump',
      title: 'Loan HDRN → dump',
      edge: 'NEGATIVE',
      when: `Only if HDRN ≳ ${loanDumpBeMult.toFixed(0)}× spot`,
      now: `Loan proceeds ~${((loanHdrn * HDRN_USD) / make10k.cost * 100).toFixed(2)}% of HEX cost`,
    },
  ],
  decisionTree: [
    {
      if: 'Live/liquidatable auction with fillUsd << principal',
      then: 'Buy HDRN → win → KEEP stake (never sell to Icosa on this tape)',
    },
    {
      if: 'No auctions, want directional',
      then: 'Buy ICSA (cheap vs HEX-implied) or accumulate HEX / stake HEX',
    },
    {
      if: 'Own HSI and tempted to exit',
      then: 'Hold. hexStakeSell is -95% EV. Loan only if you need HDRN for a better auction.',
    },
    {
      if: 'Sitting on ICSA, no auctions',
      then: 'icsaStakeStart — dual ICSA+HDRN yield; min days scale with size',
    },
    {
      if: 'Sitting on HDRN, burns dead, auctions exist',
      then: 'Do not stake HDRN — keep dry powder for auction bids',
    },
    {
      if: 'ICSA pumps >~22× or HDRN pumps >~820×',
      then: 'Re-open make-HSI / loan-dump — currently dormant paths',
    },
  ],
}

console.log(JSON.stringify(out, null, 2))
