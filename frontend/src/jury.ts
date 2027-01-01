/** Condorcet's jury, with members whose mistakes are linked. */
const erf = (x: number) => { const t = 1 / (1 + 0.3275911 * Math.abs(x)), y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x < 0 ? -y : y }
export const phi = (x: number) => (1 + erf(x / Math.SQRT2)) / 2
export function inverse(p: number): number { let a = -8, b = 8; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (phi(m) < p) a = m; else b = m } return (a + b) / 2 }

/** Chance that more than half of n independent members are right. */
export function majority(n: number, p: number): number {
  let sum = 0, c = 1
  for (let k = 0; k <= n; k++) { if (k > 0) c = (c * (n - k + 1)) / k; if (2 * k > n) sum += c * p ** k * (1 - p) ** (n - k); else if (2 * k === n) sum += (c * p ** k * (1 - p) ** (n - k)) / 2 }
  return sum
}
/** The same when all members share a part of their luck. A hidden number moves all of them together; the result is the average over it. */
export function jury(n: number, p: number, same: number): number {
  if (same >= 0.999) return p
  const q = inverse(p), a = Math.sqrt(same), b = Math.sqrt(1 - same)
  let sum = 0, w = 0
  for (let z = -6; z <= 6.0001; z += 0.1) { const d = Math.exp((-z * z) / 2); sum += d * majority(n, phi((q + a * z) / b)); w += d }
  return sum / w
}
