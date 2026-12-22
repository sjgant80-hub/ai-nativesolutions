// THE NUMBER TOWER — Cayley-Dickson doubling R -> C -> H -> O -> S (sedenions), exact integer arithmetic.
//   (a,b)(c,d) = (ac + g·d*b , da + b·c*)      conj (a,b) = (a*, -b)
// g = -1 at every level is the standard (definite) tower; g = +1 is the split tower. `gs` carries one
// sign per doubling level, top level first, so the tower can be split at any rung.
// Coordinates are integers capped at LIM, so every product/sum stays far inside 2^53: the arithmetic is EXACT.
// Every export is a pure kernel: hostile input returns null, never throws.

export const LIM = 2 ** 20;
export const STANDARD = -1;

const okVec = (x) => Array.isArray(x) && x.length >= 1 && x.length <= 32 && (x.length & (x.length - 1)) === 0
  && x.every((v) => Number.isSafeInteger(v) && Math.abs(v) <= LIM);

function levels(n) { return Math.log2(n); }

function gsFor(n, g) {
  if (Array.isArray(g)) return g.length === levels(n) && g.every((s) => s === 1 || s === -1) ? g : null;
  const s = g === undefined ? STANDARD : g;
  if (s !== 1 && s !== -1) return null;
  return new Array(levels(n)).fill(s);
}

function conjRaw(x) {
  return x.map((v, i) => (i === 0 ? v : -v) + 0);
}

function mulRaw(x, y, gs, d0) {
  const n = x.length;
  if (n === 1) return [x[0] * y[0] + 0];
  const h = n / 2;
  const a = x.slice(0, h), b = x.slice(h), c = y.slice(0, h), d = y.slice(h);
  const g = gs[d0];
  const ac = mulRaw(a, c, gs, d0 + 1), dsb = mulRaw(conjRaw(d), b, gs, d0 + 1);
  const da = mulRaw(d, a, gs, d0 + 1), bcs = mulRaw(b, conjRaw(c), gs, d0 + 1);
  const left = ac.map((v, i) => v + g * dsb[i] + 0);
  const right = da.map((v, i) => v + bcs[i] + 0);
  return left.concat(right);
}

// Multiply two same-dimension vectors. null on any malformed input (wrong shape, non-integer, out of range).
export function mul(x, y, g) {
  if (!okVec(x) || !okVec(y) || x.length !== y.length) return null;
  const gs = gsFor(x.length, g);
  if (gs === null) return null;
  return mulRaw(x, y, gs, 0);
}

// conjugation: the real part kept, every other coordinate negated.
export function conj(x) { return okVec(x) ? conjRaw(x) : null; }

export function add(x, y) {
  if (!okVec(x) || !okVec(y) || x.length !== y.length) return null;
  return x.map((v, i) => v + y[i] + 0);
}

export function sub(x, y) {
  if (!okVec(x) || !okVec(y) || x.length !== y.length) return null;
  return x.map((v, i) => v - y[i] + 0);
}

export function scale(k, x) {
  if (!Number.isSafeInteger(k) || Math.abs(k) > LIM || !okVec(x)) return null;
  return x.map((v) => v * k + 0);
}

// squared Euclidean norm (integer, exact). null on bad input.
export function norm2(x) {
  if (!okVec(x)) return null;
  return x.reduce((s, v) => s + v * v, 0);
}

export function isZero(x) { return okVec(x) && x.every((v) => v === 0); }

export function zero(n) { return Number.isInteger(n) && n >= 1 && n <= 32 && (n & (n - 1)) === 0 ? new Array(n).fill(0) : null; }

export function unit(n, i) {
  if (!Number.isInteger(i) || i < 0 || i >= n || zero(n) === null) return null;
  const v = zero(n);
  v[i] = 1;
  return v;
}

// A vector from sparse terms [[index, coefficient], ...].
export function sparse(n, terms) {
  const v = zero(n);
  if (v === null || !Array.isArray(terms)) return null;
  for (const t of terms) {
    if (!Array.isArray(t) || !Number.isInteger(t[0]) || t[0] < 0 || typeof t[1] !== 'number') return null;   // an index past the end makes NaN; okVec rejects it
    v[t[0]] += t[1];
  }
  return okVec(v) ? v : null;
}

export const TOWER = [
  { name: 'R', dim: 1 }, { name: 'C', dim: 2 }, { name: 'H', dim: 4 }, { name: 'O', dim: 8 }, { name: 'S', dim: 16 },
];
