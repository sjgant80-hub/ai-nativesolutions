// THE DECIDABLE VALUE — the 5th number as an estate datatype.
//
// A value is two independent channels, LIT and SHADOW, carried by two idempotents of the split algebra:
//     e1 = (1+j)/2   e2 = (1-j)/2   with  j*j = +1:   e1*e1=e1  e2*e2=e2  e1*e2=0  e1+e2=1
// so  x = l*e1 + s*e2  and  x*y = (l l')e1 + (s s')e2 : the channels never mix.
// A channel is a finite number or NULL; NULL propagates (null op anything = null).
// A value ANSWERS only where it is a unit: both channels supported (non-zero, non-null) <=> l*s != 0, the norm
// of the split algebra. Everything else is the SEAM — zero-divisors and null — and the seam is the ABSTAIN.
// No threshold: predict-or-abstain is "is x invertible?".
//
// Bridge to the tower (core 1): (p + q j) <-> (l, s) = (p+q, p-q) is the same product as cd.mul with g = +1 on
// [p,q]. The 16-D lift splits the sedenion tower at its top rung (gs = [+1,-1,-1,-1]) so e1,e2 are real
// operators on all of S.  Estate targets: konomi-slm's ABSTAIN verdict and the Muzzle's home/husk projectors.
import * as cd from './cd.mjs';

export const SPLIT_TOP = [1, -1, -1, -1];

const live = (v) => typeof v === 'number' && Number.isFinite(v);
const chan = (v) => (live(v) ? v + 0 : null);

export function dv(l, s) { return Object.freeze({ l: chan(l), s: chan(s) }); }
export function isDv(x) {
  return x !== null && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length === 2
    && Object.getOwnPropertyDescriptor(x, 'l') !== undefined && Object.getOwnPropertyDescriptor(x, 's') !== undefined
    && (x.l === null || live(x.l)) && (x.s === null || live(x.s));
}

export const E1 = dv(1, 0), E2 = dv(0, 1), ONE = dv(1, 1), ZERO = dv(0, 0), NULL = dv(null, null);
// j = e1 - e2 : j*j = 1
export const J = dv(1, -1);

const both = (x, y, f) => (isDv(x) && isDv(y)
  ? dv(x.l === null || y.l === null ? null : f(x.l, y.l), x.s === null || y.s === null ? null : f(x.s, y.s))
  : null);

export const add = (x, y) => both(x, y, (a, b) => a + b);
export const sub = (x, y) => both(x, y, (a, b) => a - b);
export const mul = (x, y) => both(x, y, (a, b) => a * b);
export function neg(x) { return isDv(x) ? dv(x.l === null ? null : -x.l, x.s === null ? null : -x.s) : null; }

// a channel with no inverse is NULL — the inverse of a zero-divisor answers on one channel and abstains on the other
export function inv(x) {
  if (!isDv(x)) return null;
  return dv(1 / x.l, 1 / x.s);                        // 1/0 and 1/null are not finite: dv turns them into NULL
}

export function eq(x, y) { return isDv(x) && isDv(y) && x.l === y.l && x.s === y.s; }

// split-algebra coordinates: x = p + q j
export function fromSplit(p, q) { return live(p) && live(q) ? dv(p + q, p - q) : null; }
export function toSplit(x) { return isDv(x) && x.l !== null && x.s !== null ? { p: (x.l + x.s) / 2, q: (x.l - x.s) / 2 } : null; }

// which channels carry support
export function support(x) {
  if (!isDv(x)) return { lit: false, shadow: false };
  return { lit: x.l !== null && x.l !== 0, shadow: x.s !== null && x.s !== 0 };
}

// ANSWER (unit) | LIT | SHADOW (half-answer: one channel speaks) | ABSTAIN (nothing supported)
export function verdict(x) {
  const u = support(x);
  if (u.lit && u.shadow) return 'ANSWER';
  if (u.lit) return 'LIT';
  if (u.shadow) return 'SHADOW';
  return 'ABSTAIN';
}

// the seam: not a unit. Exactly the non-invertible values (zero-divisors, zero, null channels).
export function isSeam(x) { return isDv(x) && verdict(x) !== 'ANSWER'; }

// the two projections of a value: home (lit) and husk (shadow); home + husk = x
export function project(x) { return isDv(x) ? { home: mul(E1, x), husk: mul(E2, x) } : null; }

// independent sources combine by multiplication; the verdict of the product is the algebra's own decision
export function combine(list) {
  if (!Array.isArray(list) || list.length === 0 || list.length > 1024 || !list.every(isDv)) return null;
  return list.reduce((acc, v) => mul(acc, v), ONE);
}

// two sources that each have something to say, whose product has nothing: disagreement found with no threshold
export function conflict(x, y) {
  const p = mul(x, y);
  return p !== null && verdict(x) !== 'ABSTAIN' && verdict(y) !== 'ABSTAIN' && verdict(p) === 'ABSTAIN';
}

// ── estate mapping ─────────────────────────────────────────────────────────────────────────────
// konomi-slm routes an input to a verified pattern with a membership score and ABSTAINs below ROUTE_MIN (0.35).
// Embedding that evidence is the ONLY place a cut-off lives: score >= min puts the evidence in the LIT channel,
// below it in the SHADOW channel. Everything after the embedding is algebra.
export const ROUTE_MIN = 0.35;
export function evidence(score, min) {
  const m = live(min) ? min : ROUTE_MIN;
  if (!live(score)) return NULL;
  return score >= m ? dv(score, 0) : dv(0, 1 - score);
}
export function slmVerdict(x) {
  const v = verdict(x);
  return v === 'LIT' || v === 'ANSWER' ? 'ANSWER' : 'ABSTAIN';
}

// ── the 16-D lift: e1, e2 as real operators on the split-top sedenions ──────────────────────────
// twice(P_i x) = (1 +- j) x, kept integral. home2 + husk2 = 2x. null on malformed input.
export function jTop() { return cd.unit(16, 8); }
export function lift(x) {
  const J16 = jTop();
  const jx = cd.mul(J16, x, SPLIT_TOP);
  if (jx === null) return null;
  return { home2: cd.add(x, jx), husk2: cd.sub(x, jx) };
}
