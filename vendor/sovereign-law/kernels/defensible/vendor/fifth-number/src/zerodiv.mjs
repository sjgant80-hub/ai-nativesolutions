// WHAT EACH RUNG LOSES — property taxes of the tower, exhibited by computation (never asserted):
//   C loses order · H loses commutativity · O loses associativity · S loses division (zero-divisors),
// and norm-multiplicativity |ab|^2 = |a|^2|b|^2 (a composition algebra) holds through O and BREAKS at S.
import * as cd from './cd.mjs';
import { rng } from './rng.mjs';
import { nullspace } from './rat.mjs';

const okDim = (n) => cd.zero(n) !== null;

// Basis product table: e_i e_j = sign * e_k. Built FROM cd.mul, so the table cannot drift from the kernel.
export function basisTable(n, g) {
  if (!okDim(n)) return null;
  const k = [], s = [];
  for (let i = 0; i < n; i++) {
    k.push([]); s.push([]);
    for (let j = 0; j < n; j++) {
      const p = cd.mul(cd.unit(n, i), cd.unit(n, j), g);
      if (p === null) return null;
      const at = p.findIndex((v) => v !== 0);
      k[i].push(at); s[i].push(p[at]);
    }
  }
  return { n, k, s };
}

// product of two sparse term lists [[index, coeff], ...] -> dense vector
export function mulTerms(T, a, b) {
  const out = new Array(T.n).fill(0);
  for (const [i, x] of a) for (const [j, y] of b) out[T.k[i][j]] += T.s[i][j] * x * y;
  return out.map((v) => v + 0);
}

// every two-term vector e_i + s e_j  (i<j, s = +-1; overall sign is immaterial)
export function twoTerm(n) {
  if (!okDim(n) || n < 2) return [];
  const out = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (const s of [1, -1]) out.push([[i, 1], [j, s]]);
  return out;
}

// ENUMERATE the zero-divisor family: all ordered pairs of non-zero two-term vectors with a*b = 0.
export function zeroProducts(n, g) {
  const T = basisTable(n, g);
  if (T === null) return null;
  const V = twoTerm(n), found = [];
  for (const a of V) for (const b of V) if (mulTerms(T, a, b).every((v) => v === 0)) found.push({ a, b });
  return found;
}

export function familyStats(n, g) {
  const z = zeroProducts(n, g);
  if (z === null) return null;
  const key = (t) => t.map((x) => x.join(':')).join('|');
  const A = new Set(z.map((p) => key(p.a))), B = new Set(z.map((p) => key(p.b)));
  const units = new Set();
  z.forEach((p) => { p.a.forEach((t) => units.add(t[0])); p.b.forEach((t) => units.add(t[0])); });
  return { dim: n, vectors: twoTerm(n).length, orderedPairs: z.length, distinctLeft: A.size, distinctRight: B.size, unitsUsed: units.size, firstPair: z.length > 0 ? z[0] : null };
}

const units = (n) => (okDim(n) ? Array.from({ length: n }, (_, i) => cd.unit(n, i)) : []);

// first pair of basis units with a*b != b*a, or null
export function noncommutative(n, g) {
  const U = units(n);
  if (U.length === 0) return null;
  for (const a of U) for (const b of U) {
    const ab = cd.mul(a, b, g), ba = cd.mul(b, a, g);
    if (ab.some((v, i) => v !== ba[i])) return { a, b, ab, ba };
  }
  return null;
}

// first triple of basis units with (ab)c != a(bc), or null
export function nonassociative(n, g) {
  const U = units(n);
  if (U.length === 0) return null;
  for (const a of U) for (const b of U) for (const c of U) {
    const l = cd.mul(cd.mul(a, b, g), c, g), r = cd.mul(a, cd.mul(b, c, g), g);
    if (l.some((v, i) => v !== r[i])) return { a, b, c, l, r };
  }
  return null;
}

// norm multiplicativity on N deterministic random integer pairs: returns {tested, failures, firstFailure}
export function normTest(n, samples, seed, g) {
  if (!okDim(n) || !Number.isInteger(samples) || samples < 1 || samples > 100000) return null;
  const R = rng(seed), draw = () => Array.from({ length: n }, () => Math.floor(R() * 11) - 5);
  let failures = 0, firstFailure = null;
  for (let t = 0; t < samples; t++) {
    const a = draw(), b = draw();
    const lhs = cd.norm2(cd.mul(a, b, g)), rhs = cd.norm2(a) * cd.norm2(b);
    if (lhs !== rhs) { failures++; if (firstFailure === null) firstFailure = { a, b, lhs, rhs }; }
  }
  return { dim: n, tested: samples, failures, firstFailure };
}

// the norm break AT the seam: a zero-divisor pair has |a|^2 |b|^2 > 0 = |ab|^2
export function seamNormBreak(n, g) {
  const z = zeroProducts(n, g);
  if (z === null || z.length === 0) return null;
  const { a, b } = z[0];
  const A = cd.sparse(n, a), B = cd.sparse(n, b);
  return { a: A, b: B, product: cd.mul(A, B, g), normA2: cd.norm2(A), normB2: cd.norm2(B), normProduct2: cd.norm2(cd.mul(A, B, g)) };
}

// dimension of the left annihilator { x : a x = 0 } of a, EXACT (integer nullspace of left-multiplication L_a)
export function annihilator(a, g) {
  if (!Array.isArray(a) || cd.norm2(a) === null) return null;
  const n = a.length, cols = [];
  for (let j = 0; j < n; j++) cols.push(cd.mul(a, cd.unit(n, j), g));
  const M = Array.from({ length: n }, (_, r) => cols.map((c) => c[r]));
  const basis = nullspace(M);
  if (basis === null) return null;
  const verified = basis.every((x) => cd.isZero(cd.mul(a, x, g)));
  return { dim: basis.length, basis, verified };
}
