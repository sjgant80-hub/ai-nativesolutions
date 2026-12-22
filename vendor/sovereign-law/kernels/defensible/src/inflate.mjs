// inflate.mjs — DEFLATE (RFC 1951) and zlib (RFC 1950) decoding in whole-number arithmetic. It is the one decompressor the PDF reader stands on: a PDF's pages are
// stored squeezed, and a reader that cannot unsqueeze them can read nothing. Written here, not fetched, so the same bytes decode the same way in a browser tab, a worker
// and the offline runner, with no package and no network. Pure and total: junk in is { ok:false, why }, never a throw; a stream may not claim more than `max` bytes.
//   inflateRaw(bytes, max?)  → { ok, bytes } | { ok:false, why }     the bare DEFLATE stream
//   zlib(bytes, max?)        → { ok, bytes } | { ok:false, why }     two header bytes, DEFLATE, the Adler-32 of the output (it must match)
//   adler32(bytes)           → the Adler-32 checksum, a whole number
export const MAX_OUT = 512 * 1024 * 1024;
const LBASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DBASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const DEXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

/** adler32(bytes) → the Adler-32 of the bytes, an unsigned whole number */
export function adler32(bytes) {
  let a = 1, b = 0;
  const n = bytes && bytes.length ? bytes.length : 0;
  for (let i = 0; i < n; i++) { a = (a + bytes[i]) % 65521; b = (b + a) % 65521; }
  return ((b << 16) | a) >>> 0;
}

// a canonical Huffman code from its code lengths: how many codes of each length, and the symbols in code order. null when the lengths over-subscribe the code.
function huffman(lengths, n) {
  const count = new Uint16Array(16), symbol = new Uint16Array(n);
  for (let i = 0; i < n; i++) count[lengths[i]]++;
  let left = 1;
  for (let len = 1; len < 16; len++) { left <<= 1; left -= count[len]; if (left < 0) return null; }
  const offs = new Uint16Array(16);
  for (let len = 1; len < 15; len++) offs[len + 1] = offs[len] + count[len];
  for (let i = 0; i < n; i++) if (lengths[i] !== 0) symbol[offs[lengths[i]]++] = i;
  return { count, symbol };
}

let FIXED = null;
function fixedTables() {
  if (FIXED) return FIXED;
  const l = new Uint8Array(288);
  for (let i = 0; i < 144; i++) l[i] = 8;
  for (let i = 144; i < 256; i++) l[i] = 9;
  for (let i = 256; i < 280; i++) l[i] = 7;
  for (let i = 280; i < 288; i++) l[i] = 8;
  const d = new Uint8Array(32).fill(5);
  FIXED = { lit: huffman(l, 288), dist: huffman(d, 32) };
  return FIXED;
}

/** inflateRaw(bytes, max) → { ok:true, bytes } | { ok:false, why }: the DEFLATE stream decoded; "why" names what is wrong with it */
export function inflateRaw(src, max = MAX_OUT) {
  if (!(src instanceof Uint8Array)) return { ok: false, why: 'not bytes' };
  const cap = Number.isInteger(max) && max > 0 ? Math.min(max, MAX_OUT) : MAX_OUT;
  let pos = 0, bitBuf = 0, bitCnt = 0, out = new Uint8Array(Math.min(Math.max(src.length * 4, 1024), cap)), o = 0;
  const fail = (why) => ({ ok: false, why });
  const bits = (need) => {
    while (bitCnt < need) {
      if (pos >= src.length) return -1;
      bitBuf |= src[pos++] << bitCnt;
      bitCnt += 8;
    }
    const v = bitBuf & ((1 << need) - 1);
    bitBuf >>>= need; bitCnt -= need;
    return v;
  };
  const decode = (h) => {
    let code = 0, first = 0, index = 0;
    for (let len = 1; len < 16; len++) {
      const b = bits(1);
      if (b < 0) return -1;
      code |= b;
      const c = h.count[len];
      if (code - c < first) return h.symbol[index + (code - first)];
      index += c; first += c; first <<= 1; code <<= 1;
    }
    return -2;
  };
  const room = (n) => {
    if (o + n <= out.length) return true;
    if (o + n > cap) return false;
    let size = out.length;
    while (size < o + n) size *= 2;
    const grown = new Uint8Array(Math.min(size, cap));
    grown.set(out.subarray(0, o));
    out = grown;
    return true;
  };
  let last = 0;
  while (!last) {
    last = bits(1);
    const type = bits(2);
    if (last < 0 || type < 0) return fail('the stream ends inside a block header');
    if (type === 0) {
      bitBuf = 0; bitCnt = 0;                                    // a stored block starts on a byte boundary
      if (pos + 4 > src.length) return fail('a stored block is cut short');
      const len = src[pos] | (src[pos + 1] << 8), nlen = src[pos + 2] | (src[pos + 3] << 8);
      pos += 4;
      if ((len ^ 0xffff) !== nlen) return fail('a stored block length does not match its check');
      if (pos + len > src.length) return fail('a stored block is cut short');
      if (!room(len)) return fail('the stream holds more than it may');
      out.set(src.subarray(pos, pos + len), o);
      o += len; pos += len;
    } else if (type === 1 || type === 2) {
      let lit, dist;
      if (type === 1) ({ lit, dist } = fixedTables());
      else {
        const nlen = bits(5) + 257, ndist = bits(5) + 1, ncode = bits(4) + 4;
        if (nlen < 257 || ndist < 1 || ncode < 4) return fail('the stream ends inside a block header');
        if (nlen > 286 || ndist > 30) return fail('a code claims too many symbols');
        const lens = new Uint8Array(320);
        for (let i = 0; i < ncode; i++) { const v = bits(3); if (v < 0) return fail('the stream ends inside a block header'); lens[ORDER[i]] = v; }
        const lencode = huffman(lens.subarray(0, 19), 19);
        if (!lencode) return fail('the code lengths over-subscribe a code');
        const all = new Uint8Array(320);
        let idx = 0;
        while (idx < nlen + ndist) {
          const sym = decode(lencode);
          if (sym < 0) return fail(sym === -1 ? 'the stream ends inside a code' : 'a code is not in its table');
          if (sym < 16) all[idx++] = sym;
          else {
            if (sym === 16 && idx === 0) return fail('a length repeat has nothing to repeat');
            const extra = bits(sym === 16 ? 2 : sym === 17 ? 3 : 7);
            if (extra < 0) return fail('the stream ends inside a code');
            let rep = (sym === 18 ? 11 : 3) + extra;
            const val = sym === 16 ? all[idx - 1] : 0;
            if (idx + rep > nlen + ndist) return fail('a length repeat runs past the code');
            while (rep--) all[idx++] = val;
          }
        }
        if (all[256] === 0) return fail('a block has no end-of-block code');
        lit = huffman(all.subarray(0, nlen), nlen);
        dist = huffman(all.subarray(nlen, nlen + ndist), ndist);
        if (!lit || !dist) return fail('the code lengths over-subscribe a code');
      }
      for (;;) {
        const sym = decode(lit);
        if (sym < 0) return fail(sym === -1 ? 'the stream ends inside a block' : 'a code is not in its table');
        if (sym < 256) { if (!room(1)) return fail('the stream holds more than it may'); out[o++] = sym; continue; }
        if (sym === 256) break;
        const li = sym - 257;
        if (li >= 29) return fail('a length symbol is out of range');
        const eb = bits(LEXT[li]);
        if (eb < 0) return fail('the stream ends inside a block');
        const len = LBASE[li] + eb;
        const ds = decode(dist);
        if (ds < 0) return fail(ds === -1 ? 'the stream ends inside a block' : 'a code is not in its table');
        if (ds >= 30) return fail('a distance symbol is out of range');
        const db = bits(DEXT[ds]);
        if (db < 0) return fail('the stream ends inside a block');
        const d = DBASE[ds] + db;
        if (d > o) return fail('a copy reaches back before the start');
        if (!room(len)) return fail('the stream holds more than it may');
        for (let i = 0; i < len; i++) { out[o] = out[o - d]; o++; }
      }
    } else return fail('a block has a type that does not exist');
  }
  return { ok: true, bytes: out.slice(0, o) };
}

/** zlib(bytes, max) → { ok:true, bytes } | { ok:false, why }: a zlib stream (RFC 1950) decoded and held to its Adler-32 */
export function zlib(src, max = MAX_OUT) {
  if (!(src instanceof Uint8Array)) return { ok: false, why: 'not bytes' };
  if (src.length < 6) return { ok: false, why: 'too short for a zlib stream' };
  const cmf = src[0], flg = src[1];
  if ((cmf & 15) !== 8) return { ok: false, why: 'not the deflate method' };
  if (((cmf * 256) + flg) % 31 !== 0) return { ok: false, why: 'the zlib header check fails' };
  if (flg & 32) return { ok: false, why: 'a preset dictionary is not supported' };
  const r = inflateRaw(src.subarray(2, src.length - 4), max);
  if (!r.ok) return r;
  const want = ((src[src.length - 4] << 24) | (src[src.length - 3] << 16) | (src[src.length - 2] << 8) | src[src.length - 1]) >>> 0;
  if (adler32(r.bytes) !== want) return { ok: false, why: 'the checksum does not match' };
  return r;
}

export default { MAX_OUT, adler32, inflateRaw, zlib };
