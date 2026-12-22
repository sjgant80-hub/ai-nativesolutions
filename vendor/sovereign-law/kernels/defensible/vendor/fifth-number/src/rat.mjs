// Exact integer linear algebra (BigInt, no floats): rank and nullspace of an integer matrix by
// fraction-free Gauss-Jordan. Used to count the dimension of a zero-divisor's annihilator EXACTLY.

const abs = (a) => (a < 0n ? -a : a);
const gcd = (a, b) => { a = abs(a); b = abs(b); while (b !== 0n) { [a, b] = [b, a % b]; } return a; };

function okMatrix(M) {
  return Array.isArray(M) && M.length >= 1 && M.length <= 64 && Array.isArray(M[0]) && M[0].length >= 1 && M[0].length <= 64
    && M.every((r) => Array.isArray(r) && r.length === M[0].length && r.every((v) => Number.isSafeInteger(v)));
}

function reduce(M) {
  const A = M.map((r) => r.map((v) => BigInt(v)));
  const rows = A.length, cols = A[0].length;
  const pivots = [];
  let r = 0;
  for (let c = 0; c < cols && r < rows; c++) {
    let p = r;
    while (p < rows && A[p][c] === 0n) p++;
    if (p === rows) continue;
    [A[r], A[p]] = [A[p], A[r]];
    for (let i = 0; i < rows; i++) {
      if (i === r || A[i][c] === 0n) continue;
      const f = A[i][c], g = A[r][c];
      A[i] = A[i].map((v, j) => v * g - A[r][j] * f);
      const d = A[i].reduce((m, v) => gcd(m, v), 0n);
      if (d > 0n) A[i] = A[i].map((v) => v / d);
    }
    pivots.push(c);
    r++;
  }
  return { A, pivots, cols };
}

export function rank(M) {
  if (!okMatrix(M)) return null;
  return reduce(M).pivots.length;
}

// Integer basis of { x : M x = 0 }.
export function nullspace(M) {
  if (!okMatrix(M)) return null;
  const { A, pivots, cols } = reduce(M);
  const free = [];
  for (let c = 0; c < cols; c++) if (!pivots.includes(c)) free.push(c);
  return free.map((f) => {
    const x = new Array(cols).fill(0n);
    let L = 1n;
    pivots.forEach((c, r) => { const p = abs(A[r][c]); L = L * p / gcd(L, p); });
    x[f] = L;
    pivots.forEach((c, r) => { x[c] = -A[r][f] * L / A[r][c]; });
    const d = x.reduce((m, v) => gcd(m, v), 0n);
    return x.map((v) => Number(v / (d === 0n ? 1n : d)));
  });
}

// ── exact projectors ─────────────────────────────────────────────────────────────────────────────────
// determinant and adjugate of a small BigInt matrix by Laplace expansion (k <= 6)
function detB(A) {
  const n = A.length;
  if (n === 1) return A[0][0];
  let s = 0n;
  for (let j = 0; j < n; j++) s += (j % 2 === 0 ? 1n : -1n) * A[0][j] * detB(A.slice(1).map((r) => r.filter((_, c) => c !== j)));
  return s;
}

function adjB(A) {
  const n = A.length;
  if (n === 1) return [[1n]];
  const cof = (i, j) => (((i + j) % 2 === 0) ? 1n : -1n) * detB(A.filter((_, r) => r !== i).map((r) => r.filter((_, c) => c !== j)));
  return A.map((_, i) => A.map((__, j) => cof(j, i)));
}

// The ORTHOGONAL projector onto span(basis) in R^n, exactly:  P = K (K^T K)^-1 K^T = K adj(G) K^T / det(G).
// Returned as { num: integer n x n matrix, den: positive integer } with P = num / den, in lowest terms.
// null for malformed input, dependent vectors, or entries that would not stay exact in a double.
export function projectorOnto(basis, n) {
  if (!Number.isInteger(n) || n < 1 || n > 64 || !Array.isArray(basis) || basis.length > 6) return null;
  if (!basis.every((v) => Array.isArray(v) && v.length === n && v.every((c) => Number.isSafeInteger(c)))) return null;
  if (basis.length === 0) return { num: Array.from({ length: n }, () => new Array(n).fill(0)), den: 1 };
  const B = basis.map((v) => v.map((c) => BigInt(c)));
  const G = B.map((u) => B.map((v) => u.reduce((s, c, i) => s + c * v[i], 0n)));
  const d = detB(G);
  if (d === 0n) return null;
  const adj = adjB(G);
  const raw = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (__, j) => {
    let s = 0n;
    for (let a = 0; a < B.length; a++) for (let b = 0; b < B.length; b++) s += B[a][i] * adj[a][b] * B[b][j];
    return s;
  }));
  // d = det of a Gram matrix of independent vectors: strictly positive, so no sign to normalise
  const g = raw.reduce((m, r) => r.reduce((mm, v) => gcd(mm, v), m), d);
  const num = raw.map((r) => r.map((v) => v / g));
  const den = d / g;
  // an orthogonal projector has |P_ij| <= 1, so every |num_ij| <= den: if den is exact in a double, so is everything
  return den <= 9007199254740991n ? { num: num.map((r) => r.map(Number)), den: Number(den) } : null;
}
