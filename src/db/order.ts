// Fractional indexes (docs/architecture.md): `order` is a string that sorts between its
// neighbors, so moving a page changes only that page. Base 62, compared as plain strings.

const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

/** Midpoint of two fractions written in DIGITS ('' is 0, null is 1). Never ends in '0'. */
function midpoint(a: string, b: string | null): string {
  if (b !== null) {
    // Shared prefix: keep it and look at what follows.
    let n = 0
    while ((a[n] ?? '0') === b[n]) n++
    if (n > 0) return b.slice(0, n) + midpoint(a.slice(n), b.slice(n))
  }
  const digitA = a ? DIGITS.indexOf(a[0]) : 0
  const digitB = b !== null ? DIGITS.indexOf(b[0]) : DIGITS.length
  if (digitB - digitA > 1) return DIGITS[Math.round((digitA + digitB) / 2)]
  // Consecutive digits: go one place deeper.
  if (b !== null && b.length > 1) return b.slice(0, 1)
  return DIGITS[digitA] + midpoint(a.slice(1), null)
}

function isValid(key: string | undefined): key is string {
  return !!key && !key.endsWith('0') && [...key].every((c) => DIGITS.includes(c))
}

/**
 * A key that sorts after `before` and before `after` (either may be missing).
 * Keys from another device may be equal or invalid: then the result still sorts after `before`.
 */
export function orderBetween(before?: string, after?: string): string {
  const a = isValid(before) ? before : ''
  const b = isValid(after) && after > a ? after : null
  return midpoint(a, b)
}

/** Compares two items by order, then by id, so equal keys from two devices still sort the same everywhere. */
export function compareOrder(a: { order: string; id: string }, b: { order: string; id: string }): number {
  if (a.order !== b.order) return a.order < b.order ? -1 : 1
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}
