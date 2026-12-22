// THE SEAM AS A PROJECTOR (round 2). The 4-D annihilator of a definite-sedenion zero-divisor a is a real subspace;
// its ORTHOGONAL projector P is exact (rational, BigInt) with P^2 = P and P^T = P. Then
//     shadow(x) = P x          lit(x) = (I - P) x          a * x = a * lit(x)     (the shadow is invisible to a)
// so "a answers on x" is an algebraic fact about x's components, not a score: x ABSTAINS iff lit(x) = 0 iff a*x = 0.
import * as cd from './cd.mjs';
import { annihilator } from './zerodiv.mjs';
import { projectorOnto } from './rat.mjs';
import { dv } from './value.mjs';

// the exact projector onto Ann(a) in R^n: { num, den, rank } or null
export function shadowProjector(a, g) {
  const A = annihilator(a, g);
  if (A === null || !A.verified) return null;
  const P = projectorOnto(A.basis, a.length);
  return P === null ? null : { num: P.num, den: P.den, rank: A.dim };
}

const okX = (P, x) => P !== null && typeof P === 'object' && Array.isArray(P.num) && Array.isArray(x) && x.length === P.num.length && x.every((v) => Number.isSafeInteger(v));

// shadow and lit components of an integer vector, scaled by den so they stay integral:  den*P x  and  den*(I-P) x
export function split(P, x) {
  if (!okX(P, x)) return null;
  const shadow = P.num.map((row) => row.reduce((s, c, k) => s + c * x[k], 0) + 0);
  const lit = x.map((v, i) => P.den * v - shadow[i] + 0);
  return { den: P.den, shadow, lit };
}

const zero = (v) => v.every((c) => c === 0);

// ABSTAIN: nothing outside the shadow (a*x = 0) · ANSWER: nothing in the shadow · PARTIAL: both live
export function gateVerdict(P, x) {
  const s = split(P, x);
  if (s === null) return 'ABSTAIN';
  if (zero(s.lit)) return 'ABSTAIN';
  return zero(s.shadow) ? 'ANSWER' : 'PARTIAL';
}

// the left-multiplication matrix of a (columns a*e_j), integer, for tests and for the symmetric-operator check
export function leftMatrix(a, g) {
  if (!Array.isArray(a) || cd.norm2(a) === null) return null;
  const n = a.length, cols = [];
  for (let j = 0; j < n; j++) cols.push(cd.mul(a, cd.unit(n, j), g));
  return Array.from({ length: n }, (_, r) => cols.map((c) => c[r]));
}

export function isSymmetric(M) {
  return Array.isArray(M) && M.every((r, i) => Array.isArray(r) && r.length === M.length && r.every((v, j) => M[j] !== undefined && M[j][i] === v));
}

// the 16-D split-top operators 2*e1 = 1 + L_j and 2*e2 = 1 - L_j as integer matrices (round 1's lift)
export function splitOperators(gs) {
  const n = 16, J = cd.unit(n, 8), cols = [];
  for (let c = 0; c < n; c++) {
    const col = cd.mul(J, cd.unit(n, c), gs);
    if (col === null) return null;
    cols.push(col);
  }
  const Lj = Array.from({ length: n }, (_, r) => cols.map((col) => col[r]));
  const I = (r, c) => (r === c ? 1 : 0);
  return { home2: Lj.map((row, r) => row.map((v, c) => I(r, c) + v)), husk2: Lj.map((row, r) => row.map((v, c) => I(r, c) - v)) };
}

// ── the seam as the Value's channel source (round 3) ──────────────────────────────────────────────────
// A gate (a, P) turns a vector into a two-channel Value: lit = |lit(x)|^2, shadow = |shadow(x)|^2 (both over den^2, exact for
// integer input). Then the Value's own algebra decides: slmVerdict(toValue) is ANSWER exactly when a*x != 0, and independent
// gates combine by the Value product: two gates answer together iff BOTH a*x != 0 and b*x != 0.
export function toValue(P, x) {
  const s = split(P, x);
  if (s === null) return null;
  const sq = (v) => v.reduce((t, c) => t + c * c, 0) / (s.den * s.den);
  return dv(sq(s.lit), sq(s.shadow));
}
