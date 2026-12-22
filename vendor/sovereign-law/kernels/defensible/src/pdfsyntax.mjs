// pdfsyntax.mjs — the grammar of a PDF file, read on this computer with nothing fetched: its objects (numbers, names, strings, arrays, dictionaries, references,
// streams), the table of every object in the file, the compressed object streams, and the filters that unsqueeze a stream. A PDF's object table is rebuilt by reading the
// file itself, not by trusting its cross-reference table, so a file whose table is damaged, or that was edited by appending, still opens: where an object is defined twice,
// the one nearer the end of the file is the live one. A file that is encrypted, or not a PDF, is said to be so and is not guessed at.
//   Name, Op, Ref, Str                              the kinds of value
//   parseValue(buf, i, refs?)  → { v, i } | null    one value starting at i (an Op for a bare word; null at the end)
//   load(bytes)                → { ok, doc } | { ok:false, why }
//   doc.get(n)                 → the value of object n (a stream is { dict, raw })
//   doc.deref(x)               → x, or the object it points at
//   doc.decode(stream)         → { ok, bytes } | { ok:false, why }      the stream's bytes through every filter it names
//   doc.trailer, doc.encrypted, doc.numbers (every live object number, ascending)
// Pure and total: hostile input never throws.
import { zlib, inflateRaw } from './inflate.mjs';

export class Name { constructor(v) { this.v = v; } }
export class Op { constructor(v) { this.v = v; } }
export class Ref { constructor(n, g) { this.n = n; this.g = g; } }
export class Str { constructor(b) { this.b = b; } }

const WS = new Uint8Array(256), DELIM = new Uint8Array(256);
for (const c of [0, 9, 10, 12, 13, 32]) WS[c] = 1;
for (const ch of '()<>[]{}/%') DELIM[ch.charCodeAt(0)] = 1;
const isReg = (c) => c !== undefined && WS[c] === 0 && DELIM[c] === 0;
const isDigit = (c) => c >= 48 && c <= 57;
const hexVal = (c) => (c >= 48 && c <= 57 ? c - 48 : c >= 65 && c <= 70 ? c - 55 : c >= 97 && c <= 102 ? c - 87 : -1);
const MAX_DEPTH = 64;

/** skipWs(buf, i) → the first index at or after i that is not white space or a comment */
export function skipWs(buf, i) {
  for (;;) {
    while (WS[buf[i]] === 1) i++;
    if (buf[i] !== 37) return i;                                  // % starts a comment that runs to the end of the line
    while (buf[i] !== undefined && buf[i] !== 10 && buf[i] !== 13) i++;
  }
}

const token = (buf, i) => { let j = i; while (isReg(buf[j])) j++; return j; };
const text = (buf, a, b) => { let s = ''; for (let k = a; k < b; k++) s += String.fromCharCode(buf[k]); return s; };
const isInt = (s) => /^[+-]?\d+$/.test(s);

function literalString(buf, i) {                                    // i is just after the opening (
  let depth = 1, out = '';
  while (i < buf.length) {
    const c = buf[i++];
    if (c === 92) {                                                // backslash
      const e = buf[i++];
      if (e === undefined) break;
      if (e === 110) out += '\n'; else if (e === 114) out += '\r'; else if (e === 116) out += '\t'; else if (e === 98) out += '\b'; else if (e === 102) out += '\f';
      else if (e >= 48 && e <= 55) {
        let v = e - 48, n = 1;
        while (n < 3 && buf[i] >= 48 && buf[i] <= 55) { v = v * 8 + (buf[i++] - 48); n++; }
        out += String.fromCharCode(v & 255);
      } else if (e === 13) { if (buf[i] === 10) i++; } else if (e === 10) { /* a line continuation */ } else out += String.fromCharCode(e);
    } else if (c === 40) { depth++; out += '('; } else if (c === 41) { if (--depth === 0) return { s: out, i }; out += ')'; } else out += String.fromCharCode(c);
  }
  return { s: out, i };
}

/** parseValue(buf, i, refs = true) → { v, i } | null: the value starting at or after i. A bare word is an Op; ] and >> come back as Ops so a caller can see them close. */
export function parseValue(buf, i, refs = true, depth = 0) {
  if (!(buf instanceof Uint8Array) || !Number.isInteger(i) || depth > MAX_DEPTH) return null;
  i = skipWs(buf, i);
  if (i >= buf.length) return null;
  const c = buf[i];
  if (c === 47) {                                                  // /Name
    const j = token(buf, i + 1);
    let s = '';
    for (let k = i + 1; k < j; k++) {
      if (buf[k] === 35 && hexVal(buf[k + 1]) >= 0 && hexVal(buf[k + 2]) >= 0) { s += String.fromCharCode(hexVal(buf[k + 1]) * 16 + hexVal(buf[k + 2])); k += 2; } else s += String.fromCharCode(buf[k]);
    }
    return { v: new Name(s), i: j };
  }
  if (c === 40) { const r = literalString(buf, i + 1); return { v: new Str(r.s), i: r.i }; }
  if (c === 60) {
    if (buf[i + 1] === 60) {                                       // << dictionary >>
      const d = new Map();
      let k = i + 2;
      for (;;) {
        const key = parseValue(buf, k, refs, depth + 1);
        if (!key) return { v: d, i: buf.length };
        if (key.v instanceof Op && key.v.v === '>>') return { v: d, i: key.i };
        k = key.i;
        if (!(key.v instanceof Name)) continue;                    // junk where a key belongs is stepped over
        const val = parseValue(buf, k, refs, depth + 1);
        if (!val) return { v: d, i: buf.length };
        if (val.v instanceof Op && val.v.v === '>>') return { v: d, i: val.i };
        d.set(key.v.v, val.v); k = val.i;
      }
    }
    let k = i + 1, hi = -1, out = '';                              // <hex string>
    while (buf[k] !== undefined && buf[k] !== 62) {
      const h = hexVal(buf[k++]);
      if (h < 0) continue;
      if (hi < 0) hi = h; else { out += String.fromCharCode(hi * 16 + h); hi = -1; }
    }
    if (hi >= 0) out += String.fromCharCode(hi * 16);
    return { v: new Str(out), i: k + 1 };
  }
  if (c === 62) return buf[i + 1] === 62 ? { v: new Op('>>'), i: i + 2 } : { v: new Op('>'), i: i + 1 };
  if (c === 91) {                                                  // [ array ]
    const a = [];
    let k = i + 1;
    for (;;) {
      const x = parseValue(buf, k, refs, depth + 1);
      if (!x) return { v: a, i: buf.length };
      if (x.v instanceof Op && x.v.v === ']') return { v: a, i: x.i };
      a.push(x.v); k = x.i;
    }
  }
  if (c === 93) return { v: new Op(']'), i: i + 1 };
  if (c === 41 || c === 123 || c === 125) return parseValue(buf, i + 1, refs, depth);   // a stray ) { } is stepped over
  const j = token(buf, i), w = text(buf, i, j);
  if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) {
    if (refs && isInt(w) && w[0] !== '-' && w[0] !== '+') {
      const a = skipWs(buf, j), b = token(buf, a), g = text(buf, a, b);
      if (isInt(g) && g[0] !== '-' && g[0] !== '+') {
        const c2 = skipWs(buf, b), d = token(buf, c2);
        if (d === c2 + 1 && buf[c2] === 82) return { v: new Ref(Number(w), Number(g)), i: d };
      }
    }
    return { v: Number(w), i: j };
  }
  if (w === 'true') return { v: true, i: j };
  if (w === 'false') return { v: false, i: j };
  if (w === 'null') return { v: null, i: j };
  return { v: new Op(w), i: j };
}

const find = (buf, pat, from) => {                                // the first index of the bytes `pat` at or after `from`, or -1
  const first = pat.charCodeAt(0), n = pat.length;
  for (let i = buf.indexOf(first, from); i !== -1; i = buf.indexOf(first, i + 1)) {
    let k = 1;
    while (buf[i + k] === pat.charCodeAt(k)) k++;                   // past the end of the pattern charCodeAt is NaN, past the end of the bytes they are undefined: either stops it
    if (k === n) return i;
  }
  return -1;
};

// the value of the object whose "obj" ends just before `at`: the value, or a stream { dict, raw }
function parseObjectAt(buf, at) {
  const val = parseValue(buf, at, true);
  if (!val) return null;
  if (!(val.v instanceof Map)) return val.v;
  const k = skipWs(buf, val.i);
  if (text(buf, k, k + 6) !== 'stream') return val.v;
  let s = k + 6;
  if (buf[s] === 13 && buf[s + 1] === 10) s += 2; else if (buf[s] === 10 || buf[s] === 13) s += 1;
  // the declared Length is trusted only when "endstream" really follows it; otherwise the stream ends at the first "endstream"
  const L = val.v.get('Length');
  let e;
  if (Number.isInteger(L) && L >= 0 && text(buf, skipWs(buf, s + L), skipWs(buf, s + L) + 9) === 'endstream') e = s + L;
  else {
    const end = find(buf, 'endstream', s);
    e = end === -1 ? buf.length : end;
    if (buf[e - 1] === 10) e--;                                   // the end of line before "endstream" is not data (an empty stream gives e < s, which subarray reads as empty)
    if (buf[e - 1] === 13) e--;
  }
  return { dict: val.v, raw: buf.subarray(s, e) };
}

// ---- the filters --------------------------------------------------------------------------------------------------
function ascii85(b) {
  const out = [];
  let grp = [], i = 0;
  const s = b;
  if (s[0] === 60 && s[1] === 126) i = 2;
  for (; i < s.length; i++) {
    const c = s[i];
    if (WS[c] === 1) continue;
    if (c === 126) break;                                          // ~> ends the data
    if (c === 122 && grp.length === 0) { out.push(0, 0, 0, 0); continue; }
    if (c < 33 || c > 117) return null;
    grp.push(c - 33);
    if (grp.length === 5) { let v = 0; for (const d of grp) v = v * 85 + d; out.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); grp = []; }
  }
  if (grp.length === 1) return null;
  if (grp.length) { const n = grp.length; while (grp.length < 5) grp.push(84); let v = 0; for (const d of grp) v = v * 85 + d; const four = [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]; out.push(...four.slice(0, n - 1)); }
  return Uint8Array.from(out);
}
function asciiHex(b) {
  const out = [];
  let hi = -1;
  for (const c of b) {
    if (c === 62) break;
    const h = hexVal(c);
    if (h < 0) continue;
    if (hi < 0) hi = h; else { out.push(hi * 16 + h); hi = -1; }
  }
  if (hi >= 0) out.push(hi * 16);
  return Uint8Array.from(out);
}
function runLength(b) {
  const out = [];
  for (let i = 0;;) {
    const n = b[i++];                                              // undefined at the end of the data
    if (n === undefined) break;
    if (n < 128) { for (let k = 0; k <= n && i < b.length; k++) out.push(b[i++]); }
    else if (n > 128) { const v = b[i++]; for (let k = 0; k < 257 - n; k++) out.push(v); }
    else break;                                                    // 128 ends the data
  }
  return Uint8Array.from(out);
}
// a PNG predictor (10..15): each row begins with its filter byte
function pngPredictor(b, columns, colors, bpc) {
  const bpp = Math.max(1, Math.ceil((colors * bpc) / 8)), rowLen = Math.ceil((columns * colors * bpc) / 8), stride = rowLen + 1;
  const rows = Math.floor(b.length / stride);
  const out = new Uint8Array(rows * rowLen);
  for (let r = 0; r < rows; r++) {
    const f = b[r * stride], o = r * rowLen, p = o - rowLen;
    for (let x = 0; x < rowLen; x++) {
      const v = b[r * stride + 1 + x], left = x >= bpp ? out[o + x - bpp] : 0, up = r > 0 ? out[p + x] : 0, ul = r > 0 && x >= bpp ? out[p + x - bpp] : 0;
      let add = 0;
      if (f === 1) add = left; else if (f === 2) add = up; else if (f === 3) add = (left + up) >> 1;
      else if (f === 4) {
        const pp = left + up - ul, pa = Math.abs(pp - left), pb = Math.abs(pp - up), pc = Math.abs(pp - ul);
        const nearerThanUp = pa <= pb;
        add = nearerThanUp && pa <= pc ? left : pb <= pc ? up : ul;
      }
      out[o + x] = (v + add) & 255;
    }
  }
  return out;
}

const NAMES = { Fl: 'FlateDecode', AHx: 'ASCIIHexDecode', A85: 'ASCII85Decode', RL: 'RunLengthDecode', LZW: 'LZWDecode', CCF: 'CCITTFaxDecode', DCT: 'DCTDecode' };

/** load(bytes) → { ok:true, doc } | { ok:false, why } */
export function load(bytes) {
  if (!(bytes instanceof Uint8Array)) return { ok: false, why: 'not bytes' };
  const buf = bytes;
  const head = find(buf.subarray(0, Math.min(buf.length, 2048)), '%PDF-', 0);
  if (head < 0) return { ok: false, why: 'not a PDF file' };
  // every "N G obj" in the file, in file order
  const defs = [];
  for (let j = buf.indexOf(111, 0); j !== -1; j = buf.indexOf(111, j + 1)) {
    if (buf[j + 1] !== 98 || buf[j + 2] !== 106 || isReg(buf[j + 3]) || WS[buf[j - 1]] !== 1) continue;      // not "obj" standing alone after a space
    let k = j - 1;                                                // (before the start of the file buf[k] is undefined: not a space, not a digit, not a regular byte)
    while (WS[buf[k]] === 1) k--;
    while (isDigit(buf[k])) k--;
    if (WS[buf[k]] !== 1) continue;                               // the generation is a run of digits with a space before it (with no digits the byte here is the one before "obj", which is not a space)
    while (WS[buf[k]] === 1) k--;
    const last = k;                                               // the last digit of the number
    while (isDigit(buf[k])) k--;
    if (k === last || isReg(buf[k])) continue;                    // the number is a run of digits that stands alone
    const start = k + 1;                                          // where the number's digits begin
    defs.push({ n: Number(text(buf, start, last + 1)), pos: start, at: j + 3 });
  }
  const direct = new Map();                                       // n → the last definition in the file
  for (const d of defs) direct.set(d.n, d);
  const cache = new Map();
  const compressed = new Map();                                   // n → { stm, idx, pos } for objects inside object streams
  const doc = { buf, trailer: null, encrypted: false, numbers: [], version: text(buf, head + 5, Math.min(buf.length, head + 8)) };
  const raw = (n) => { const d = direct.get(n); if (!d) return undefined; if (!cache.has(n)) { cache.set(n, parseObjectAt(buf, d.at)); } return cache.get(n); };
  const deref = (x, depth = 0) => { while (x instanceof Ref && depth++ < 32) x = doc.get(x.n); return x instanceof Ref ? undefined : x; };
  const count = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
  doc.deref = deref;
  doc.decode = (s) => {
    if (!s || !s.dict || !(s.raw instanceof Uint8Array)) return { ok: false, why: 'not a stream' };
    let f = deref(s.dict.get('Filter')), p = deref(s.dict.get('DecodeParms') ?? s.dict.get('DP'));
    const filters = f === undefined || f === null ? [] : Array.isArray(f) ? f.map((x) => deref(x)) : [f];
    const parms = Array.isArray(p) ? p.map((x) => deref(x)) : [p];
    let b = s.raw;
    for (let k = 0; k < filters.length; k++) {
      const nm = filters[k] instanceof Name ? NAMES[filters[k].v] || filters[k].v : '', prm = parms[k] instanceof Map ? parms[k] : null;
      if (nm === 'FlateDecode') {
        let r = zlib(b);
        if (!r.ok && b.length > 2) r = inflateRaw(b.subarray(2));        // a bad checksum or header: take the bytes the stream does give
        if (!r.ok) return { ok: false, why: `FlateDecode: ${r.why}` };
        b = r.bytes;
        const pred = prm ? count(deref(prm.get('Predictor'))) : 1;
        if (pred >= 10) b = pngPredictor(b, count(deref(prm.get('Columns'))) || 1, count(deref(prm.get('Colors'))) || 1, count(deref(prm.get('BitsPerComponent'))) || 8);
        else if (pred !== 1 && pred !== 0) return { ok: false, why: `predictor ${pred} is not supported` };
      } else if (nm === 'ASCII85Decode') { const r = ascii85(b); if (!r) return { ok: false, why: 'ASCII85Decode: bad data' }; b = r; }
      else if (nm === 'ASCIIHexDecode') b = asciiHex(b);
      else if (nm === 'RunLengthDecode') b = runLength(b);
      else return { ok: false, why: `the ${nm || 'unnamed'} filter is not supported` };
    }
    return { ok: true, bytes: b };
  };
  // object streams: the objects they hold take part, in the order of their stream's place in the file; and the cross-reference streams, which carry a trailer
  const stms = [], xrefs = [];
  for (const d of defs) {
    const win = buf.subarray(d.pos, Math.min(buf.length, d.pos + 400));
    if (find(win, '/ObjStm', 0) !== -1) stms.push(d);
    if (find(win, '/XRef', 0) !== -1) xrefs.push(d);
  }
  for (const d of stms) {
    if (direct.get(d.n) !== d) continue;
    const o = raw(d.n);
    if (!o || !o.dict || !(o.dict.get('Type') instanceof Name) || o.dict.get('Type').v !== 'ObjStm') continue;
    const dec = doc.decode(o);
    if (!dec.ok) continue;
    const N = count(deref(o.dict.get('N'))), first = count(deref(o.dict.get('First')));
    if (N > 1000000 || first < 1) continue;
    let k = 0;
    const nums = [];
    for (let m = 0; m < N; m++) {
      const a = parseValue(dec.bytes, k, false), b = a && parseValue(dec.bytes, a.i, false);
      if (!b || typeof a.v !== 'number' || typeof b.v !== 'number') break;      // (b is null when a is)
      nums.push([a.v, b.v]); k = b.i;
    }
    nums.forEach(([n, off]) => { const was = direct.get(n); if (!was || was.pos < d.pos) compressed.set(n, { off, first, pos: d.pos, dec: dec.bytes }); });
  }
  doc.get = (n) => {
    const c = compressed.get(n);
    if (c) {
      const key = `c${n}`;
      if (!cache.has(key)) { const r = parseValue(c.dec, c.first + c.off, true); cache.set(key, r ? r.v : undefined); }
      return cache.get(key);
    }
    return raw(n);
  };
  doc.numbers = [...new Set([...direct.keys(), ...compressed.keys()])].sort((a, b) => a - b);
  // the trailer: the last trailer dictionary, or cross-reference stream dictionary, that names a Root
  let best = null, bestPos = -1;
  for (let t = find(buf, 'trailer', 0); t !== -1; t = find(buf, 'trailer', t + 7)) {
    const r = parseValue(buf, t + 7, true);
    if (r && r.v instanceof Map && r.v.has('Root')) { best = r.v; bestPos = t; }
  }
  for (const d of xrefs) {
    if (d.pos < bestPos) continue;
    const o = raw(d.n);
    if (o && o.dict instanceof Map && o.dict.get('Type') instanceof Name && o.dict.get('Type').v === 'XRef' && o.dict.has('Root')) { best = o.dict; bestPos = d.pos; }
  }
  if (!best) for (const n of doc.numbers) { const o = doc.get(n); if (o instanceof Map && o.get('Type') instanceof Name && o.get('Type').v === 'Catalog') best = new Map([['Root', new Ref(n, 0)]]); }
  doc.trailer = best;
  doc.encrypted = !!(best && best.has('Encrypt'));
  if (!best) return { ok: false, why: 'no document catalog could be found' };
  return { ok: true, doc };
}

export default { Name, Op, Ref, Str, skipWs, parseValue, load };
