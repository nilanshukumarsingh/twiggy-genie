/**
 * All monetary amounts are stored and computed in integer paise (1 INR = 100 paise)
 * to eliminate IEEE-754 floating-point drift.
 */

export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) {
    throw new Error(`Invalid rupee amount: ${rupees}`);
  }
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number): number {
  return Math.round(paise) / 100;
}

export function formatInr(paise: number): string {
  const rupees = paiseToRupees(paise);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}

export function calculateGstPaise(subtotalPaise: number, bps = 500): number {
  return Math.round((subtotalPaise * bps) / 10000);
}
