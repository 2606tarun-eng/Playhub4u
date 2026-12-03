/**
 * Money helpers. All internal arithmetic happens in integer paise so that
 * JavaScript floating-point errors cannot leak into a user's balance.
 *
 * Values crossing the API boundary stay in rupees (number), which keeps the
 * public contract stable while the frontend is redesigned.
 */

/** Small correction for values like 1.005 that binary floats store as 100.4999… */
const PAISE_EPSILON = 1e-9

export function toPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) return 0
  return Math.round(rupees * 100 + Math.sign(rupees) * PAISE_EPSILON)
}

export function fromPaise(paise: number): number {
  if (!Number.isFinite(paise)) return 0
  return Math.round(paise) / 100
}

export function round2(rupees: number): number {
  return fromPaise(toPaise(rupees))
}

export function floorPaise(paise: number): number {
  if (!Number.isFinite(paise)) return 0
  return Math.floor(paise)
}

export function addRupees(...values: number[]): number {
  const totalPaise = values.reduce((sum, value) => sum + toPaise(value), 0)
  return fromPaise(totalPaise)
}

export function subRupees(a: number, b: number): number {
  return fromPaise(toPaise(a) - toPaise(b))
}

/** Allocate a share of an amount, flooring to whole paise (never over-paying). */
export function allocateRupees(rupees: number, share: number): number {
  if (!Number.isFinite(share) || share < 0) return 0
  return fromPaise(floorPaise(toPaise(rupees) * share))
}
