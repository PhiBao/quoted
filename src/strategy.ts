export type Posture = 'normal' | 'defensive' | 'paused';
export type Quote = { mid: number; spreadBps: number; bid: number; ask: number; bidSizeHbar: number; askSizeSauce: number };
export type Inventory = { hbar: number; whbar: number; sauce: number; lp: number; lpValueHbar: number; sauceValueHbar: number; totalHbar: number; skew: number };
export type Action = 'add-liquidity' | 'buy-sauce' | 'sell-sauce' | 'hold';
export type Decision = { action: Action; reason: string; posture: Posture };

export function makeQuote(mid: number, volBps: number, hbar: number, sauce: number): Quote {
  const spreadBps = Math.round(150 + Math.min(Math.max(volBps, 0) * 2, 300));
  const half = spreadBps / 20000;
  return {
    mid,
    spreadBps,
    bid: mid * (1 - half),
    ask: mid * (1 + half),
    bidSizeHbar: Math.max(0, hbar * 0.02),
    askSizeSauce: Math.max(0, sauce * 0.02),
  };
}

export function inventoryValue(hbar: number, whbar: number, sauce: number, lp: number, lpTotal: number, hbarReserve: number, mid: number): Inventory {
  const lpValueHbar = lpTotal > 0 ? (hbarReserve * lp / lpTotal) * 2 : 0;
  const sauceValueHbar = mid > 0 ? sauce / mid : 0;
  const totalHbar = hbar + whbar + lpValueHbar + sauceValueHbar;
  const sauceExposure = sauceValueHbar + (lpValueHbar / 2);
  const skew = totalHbar > 0 ? (sauceExposure - totalHbar / 2) / totalHbar : 0;
  return { hbar, whbar, sauce, lp, lpValueHbar, sauceValueHbar, totalHbar, skew };
}

export function chooseAction(inv: Inventory, volBps: number, params: { maxLpHbar: number; minHbar: number; cooldownActive: boolean }): Decision {
  const posture: Posture = volBps > 300 ? 'defensive' : 'normal';
  if (params.cooldownActive) return { action: 'hold', reason: 'Cooldown active — no new on-chain action.', posture };
  if (inv.totalHbar < params.minHbar) return { action: 'hold', reason: 'Inventory below minimum — holding.', posture };
  if (inv.skew > 0.30 && inv.sauce > 1) {
    return { action: 'sell-sauce', reason: `Sauce exposure ${(inv.skew * 100).toFixed(1)}% over target — sell sauce for HBAR.`, posture };
  }
  if (inv.skew < -0.30 && inv.hbar > 20) {
    return { action: 'buy-sauce', reason: `Sauce exposure ${(inv.skew * 100).toFixed(1)}% under target — buy sauce with HBAR.`, posture };
  }
  if (inv.lpValueHbar < params.maxLpHbar && inv.hbar > 10) {
    return { action: 'add-liquidity', reason: `LP value ${inv.lpValueHbar.toFixed(2)} HBAR below target ${params.maxLpHbar} HBAR — add liquidity.`, posture };
  }
  return { action: 'hold', reason: `Inventory within bounds; ${posture} posture.`, posture };
}
