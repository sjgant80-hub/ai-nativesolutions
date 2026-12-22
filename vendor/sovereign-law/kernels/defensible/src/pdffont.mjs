// pdffont.mjs — what the bytes of a PDF's text mean. A PDF does not store letters; it stores codes, and each font says which letter a code stands for and how far to move
// along after drawing it. This reads that out of a font dictionary: the ToUnicode map the producer left for exactly this purpose, else the font's named encoding with its
// listed differences, and the width of every code so the reader can tell a gap between words from a gap between letters. A code it cannot turn into a letter is counted,
// never guessed, so a page of unreadable codes is known to be unreadable.
//   parseCMap(bytes)        → { spaces: [{ lo, hi, n }], chars: Map code → string, ranges: [{ lo, hi, units }] }
//   loadFont(doc, fontDict) → { kind, name, decode(str) → { glyphs: [{ u, w, space }], unmapped } }
// Pure and total: hostile input never throws.
import { parseValue, Name, Str, Op, Ref } from './pdfsyntax.mjs';

const WIN = '\u20ac\ufffd\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\ufffd\u017d\ufffd\ufffd\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\ufffd\u017e\u0178';
const MAC = '\u00c4\u00c5\u00c7\u00c9\u00d1\u00d6\u00dc\u00e1\u00e0\u00e2\u00e4\u00e3\u00e5\u00e7\u00e9\u00e8\u00ea\u00eb\u00ed\u00ec\u00ee\u00ef\u00f1\u00f3\u00f2\u00f4\u00f6\u00f5\u00fa\u00f9\u00fb\u00fc\u2020\u00b0\u00a2\u00a3\u00a7\u2022\u00b6\u00df\u00ae\u00a9\u2122\u00b4\u00a8\u2260\u00c6\u00d8\u221e\u00b1\u2264\u2265\u00a5\u00b5\u2202\u2211\u220f\u03c0\u222b\u00aa\u00ba\u03a9\u00e6\u00f8\u00bf\u00a1\u00ac\u221a\u0192\u2248\u2206\u00ab\u00bb\u2026\u00a0\u00c0\u00c3\u00d5\u0152\u0153\u2013\u2014\u201c\u201d\u2018\u2019\u00f7\u25ca\u00ff\u0178\u2044\u20ac\u2039\u203a\ufb01\ufb02\u2021\u00b7\u201a\u201e\u2030\u00c2\u00ca\u00c1\u00cb\u00c8\u00cd\u00ce\u00cf\u00cc\u00d3\u00d4\uf8ff\u00d2\u00da\u00db\u00d9\u0131\u02c6\u02dc\u00af\u02d8\u02d9\u02da\u00b8\u02dd\u02db\u02c7';
const GLYPHS = {
  space: ' ', exclam: '!', quotedbl: '"', numbersign: '#', dollar: '$', percent: '%', ampersand: '&', quotesingle: "'", parenleft: '(', parenright: ')', asterisk: '*', plus: '+', comma: ',', hyphen: '-', minus: '\u2212',
  period: '.', slash: '/', colon: ':', semicolon: ';', less: '<', equal: '=', greater: '>', question: '?', at: '@', bracketleft: '[', backslash: '\\', bracketright: ']', asciicircum: '^', underscore: '_', grave: '`',
  braceleft: '{', bar: '|', braceright: '}', asciitilde: '~', zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9',
  quoteright: '\u2019', quoteleft: '\u2018', quotedblleft: '\u201c', quotedblright: '\u201d', quotesinglbase: '\u201a', quotedblbase: '\u201e', endash: '\u2013', emdash: '\u2014', bullet: '\u2022', periodcentered: '\u00b7',
  ellipsis: '\u2026', fi: '\ufb01', fl: '\ufb02', ff: '\ufb00', ffi: '\ufb03', ffl: '\ufb04', copyright: '\u00a9', registered: '\u00ae', trademark: '\u2122', degree: '\u00b0', section: '\u00a7', paragraph: '\u00b6',
  Euro: '\u20ac', sterling: '\u00a3', yen: '\u00a5', cent: '\u00a2', currency: '\u00a4', nbspace: '\u00a0', nonbreakingspace: '\u00a0', multiply: '\u00d7', divide: '\u00f7', plusminus: '\u00b1', onehalf: '\u00bd',
  onequarter: '\u00bc', threequarters: '\u00be', guillemotleft: '\u00ab', guillemotright: '\u00bb', dagger: '\u2020', daggerdbl: '\u2021', germandbls: '\u00df', exclamdown: '\u00a1', questiondown: '\u00bf',
  agrave: '\u00e0', aacute: '\u00e1', acircumflex: '\u00e2', atilde: '\u00e3', adieresis: '\u00e4', aring: '\u00e5', ae: '\u00e6', ccedilla: '\u00e7', egrave: '\u00e8', eacute: '\u00e9', ecircumflex: '\u00ea', edieresis: '\u00eb',
  igrave: '\u00ec', iacute: '\u00ed', icircumflex: '\u00ee', idieresis: '\u00ef', ntilde: '\u00f1', ograve: '\u00f2', oacute: '\u00f3', ocircumflex: '\u00f4', otilde: '\u00f5', odieresis: '\u00f6', oslash: '\u00f8',
  ugrave: '\u00f9', uacute: '\u00fa', ucircumflex: '\u00fb', udieresis: '\u00fc', Agrave: '\u00c0', Aacute: '\u00c1', Adieresis: '\u00c4', Eacute: '\u00c9', Odieresis: '\u00d6', Udieresis: '\u00dc', Ccedilla: '\u00c7', Ntilde: '\u00d1',
};
const STD = { 39: '\u2019', 96: '\u2018', 161: '\u00a1', 162: '\u00a2', 163: '\u00a3', 164: '\u2044', 165: '\u00a5', 166: '\u0192', 167: '\u00a7', 168: '\u00a4', 169: "'", 170: '\u201c', 171: '\u00ab', 174: '\ufb01', 175: '\ufb02', 177: '\u2013', 178: '\u2020', 179: '\u2021', 180: '\u00b7', 182: '\u00b6', 183: '\u2022', 184: '\u201a', 185: '\u201e', 186: '\u201d', 187: '\u00bb', 188: '\u2026', 191: '\u00bf', 208: '\u2014' };

// Helvetica and Times-Roman widths of the characters 32..126, in thousandths of an em: used only when a font gives none of its own
const HELV = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const TIMES = [250, 333, 408, 500, 500, 833, 778, 180, 333, 333, 500, 564, 250, 333, 250, 278, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 278, 278, 564, 564, 564, 444, 921, 722, 667, 667, 722, 611, 556, 722, 722, 333, 389, 722, 611, 889, 722, 722, 556, 722, 667, 556, 611, 722, 722, 944, 722, 722, 611, 333, 278, 333, 469, 500, 333, 444, 500, 444, 500, 444, 333, 500, 500, 278, 278, 500, 278, 778, 500, 500, 500, 500, 333, 389, 278, 500, 500, 722, 500, 500, 444, 480, 200, 480, 541];

const str = (x) => (x instanceof Str ? x.b : '');
const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
const code = (s) => { let v = 0; for (let i = 0; i < s.length; i++) v = v * 256 + s.charCodeAt(i); return v; };
const utf16 = (s) => { let out = ''; for (let i = 0; i + 1 < s.length; i += 2) out += String.fromCharCode(s.charCodeAt(i) * 256 + s.charCodeAt(i + 1)); return out; };

/** parseCMap(bytes) → { spaces, chars, ranges }: the code-space ranges, the single-code mappings and the ranges of a CMap or ToUnicode stream */
export function parseCMap(bytes) {
  const out = { spaces: [], chars: new Map(), ranges: [] };
  if (!(bytes instanceof Uint8Array)) return out;
  const toks = [];
  for (let i = 0, guard = 0; guard < 2000000; guard++) { const r = parseValue(bytes, i, false); if (!r || r.i <= i) break; toks.push(r.v); i = r.i; }
  const isOp = (t, v) => t instanceof Op && t.v === v;
  // the tokens after toks[i] up to the word that ends the section (past the last token toks[i] is undefined): { body, next } with next the index of that word
  const section = (i, end) => { const body = []; for (i++; toks[i] !== undefined && !isOp(toks[i], end); i++) body.push(toks[i]); return { body, next: i }; };
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (isOp(t, 'begincodespacerange')) {
      const { body, next } = section(i, 'endcodespacerange'); i = next;
      for (let k = 0; body[k] !== undefined; k += 2) {
        if (body[k] instanceof Str && body[k + 1] instanceof Str) out.spaces.push({ lo: code(body[k].b), hi: code(body[k + 1].b), n: body[k].b.length });
      }
    } else if (isOp(t, 'beginbfchar')) {
      const { body, next } = section(i, 'endbfchar'); i = next;
      for (let k = 0; body[k] !== undefined; k += 2) {
        if (body[k] instanceof Str && body[k + 1] instanceof Str) out.chars.set(code(body[k].b), utf16(body[k + 1].b));
      }
    } else if (isOp(t, 'beginbfrange')) {
      const { body, next } = section(i, 'endbfrange'); i = next;
      for (let k = 0; body[k] !== undefined; k += 3) {
        if (!(body[k] instanceof Str) || !(body[k + 1] instanceof Str)) continue;
        const lo = code(body[k].b), hi = code(body[k + 1].b), d = body[k + 2];
        if (d instanceof Str) out.ranges.push({ lo, hi, units: Array.from(utf16(d.b), (c) => c.charCodeAt(0)) });
        else if (Array.isArray(d)) d.forEach((x, j) => { if (x instanceof Str && lo + j <= hi) out.chars.set(lo + j, utf16(x.b)); });
      }
    }
  }
  return out;
}

const lookup = (cm, c) => {
  const direct = cm.chars.get(c);
  if (direct !== undefined) return direct;
  for (const r of cm.ranges) if (c >= r.lo && c <= r.hi && r.units.length) { const u = r.units.slice(); u[u.length - 1] += c - r.lo; return String.fromCharCode(...u); }
  return undefined;
};

const named = (nm) => {
  if (GLYPHS[nm] !== undefined) return GLYPHS[nm];
  if (/^[A-Za-z]$/.test(nm)) return nm;
  let m = /^uni([0-9A-Fa-f]{4})/.exec(nm) || /^u([0-9A-Fa-f]{4,6})$/.exec(nm);
  if (m) return String.fromCodePoint(parseInt(m[1], 16));
  m = /^([A-Za-z]+)\.\w+$/.exec(nm);
  return m ? named(m[1]) : undefined;
};

// the letter a byte stands for in a named base encoding
const baseChar = (enc, b) => {
  if (b < 32) return undefined;
  if (b < 127) return enc === 'StandardEncoding' && STD[b] ? STD[b] : String.fromCharCode(b);
  if (enc === 'MacRomanEncoding') return b >= 128 ? MAC[b - 128] : undefined;
  if (enc === 'StandardEncoding') return STD[b];
  if (b >= 128 && b < 160) { const c = WIN[b - 128]; return c === '\ufffd' ? undefined : c; }
  return b >= 160 ? String.fromCharCode(b) : undefined;
};

const stdWidths = (base) => {
  const n = base.replace(/^[A-Z]{6}\+/, '').toLowerCase();
  if (/courier|mono|consolas/.test(n)) return () => 600;
  const t = /times|serif|georgia|garamond|palatino|book/.test(n) && !/sans/.test(n) ? TIMES : HELV;
  return (c) => (c >= 32 && c <= 126 ? t[c - 32] : 500);
};

/** loadFont(doc, fontDict) → { kind, name, decode(str) }: str is a binary string; the glyphs are { u: the letters, w: the advance in thousandths of an em, space: whether Tw applies } */
export function loadFont(doc, dict) {
  const d = doc.deref(dict);
  const get = (k) => (d instanceof Map ? doc.deref(d.get(k)) : undefined);
  const nm = (x) => (x instanceof Name ? x.v : '');
  const kind = nm(get('Subtype')), base = nm(get('BaseFont')), font = { kind, name: base };
  let cmap = null;
  const tu = get('ToUnicode');
  if (tu && tu.raw) { const dec = doc.decode(tu); if (dec.ok) cmap = parseCMap(dec.bytes); }
  const memo = new Map();
  if (kind === 'Type0') {
    const enc = get('Encoding');
    let spaces = [];
    if (enc && enc.raw) { const dec = doc.decode(enc); if (dec.ok) spaces = parseCMap(dec.bytes).spaces; }
    const desc = get('DescendantFonts');
    const cid = doc.deref(Array.isArray(desc) ? desc[0] : desc);
    const cget = (k) => (cid instanceof Map ? doc.deref(cid.get(k)) : undefined);
    const dw = cget('DW') === undefined ? 1000 : num(cget('DW'));
    const W = new Map();
    const w = cget('W');
    if (Array.isArray(w)) {
      for (let i = 0; i < w.length;) {
        const a = doc.deref(w[i]), b = doc.deref(w[i + 1]);
        if (Array.isArray(b)) { b.forEach((x, k) => W.set(num(a) + k, num(doc.deref(x)))); i += 2; } else { const e = num(b), v = num(doc.deref(w[i + 2])); for (let c = num(a); c <= e && c - num(a) < 70000; c++) W.set(c, v); i += 3; }
      }
    }
    const pair = (s, i) => (i + 1 < s.length ? s.charCodeAt(i) * 256 + s.charCodeAt(i + 1) : s.charCodeAt(i));          // two bytes make a code; a last byte on its own is one
    const within = (r, len, v) => r.n === len && v >= r.lo && v <= r.hi;                                                  // a code of len bytes and value v, in the code-space range r
    font.decode = (s) => {
      const glyphs = [];
      let unmapped = 0;
      for (let i = 0; i < s.length;) {
        let n = 2, c = pair(s, i);
        if (spaces.length) {
          n = 0;
          for (let len = 1; len <= 4 && i + len <= s.length; len++) {
            const v = code(s.slice(i, i + len));
            if (spaces.some((r) => within(r, len, v))) { n = len; c = v; break; }
          }
          if (!n) { n = 1; c = s.charCodeAt(i); }
        }
        i += n;
        if (!memo.has(c)) memo.set(c, cmap ? lookup(cmap, c) : undefined);
        const u = memo.get(c);
        if (u === undefined) unmapped++;
        glyphs.push({ u: u === undefined ? '' : u, w: W.has(c) ? W.get(c) : dw, space: false });
      }
      return { glyphs, unmapped };
    };
    return font;
  }
  // a simple font: one byte is one code
  const enc = get('Encoding');
  let baseEnc = kind === 'TrueType' ? 'WinAnsiEncoding' : 'StandardEncoding';
  const diff = new Map();
  if (enc instanceof Name) baseEnc = enc.v;
  else if (enc instanceof Map) {
    const be = doc.deref(enc.get('BaseEncoding'));
    if (be instanceof Name) baseEnc = be.v;
    const df = doc.deref(enc.get('Differences'));
    if (Array.isArray(df)) { let at = 0; for (const x of df) { const v = doc.deref(x); if (typeof v === 'number') at = v; else if (v instanceof Name) { const u = named(v.v); if (u !== undefined) diff.set(at, u); at++; } } }
  }
  const first = num(get('FirstChar')), widths = get('Widths'), fd = get('FontDescriptor');
  const missing = fd instanceof Map ? num(doc.deref(fd.get('MissingWidth'))) : 0;
  const fm = Array.isArray(get('FontMatrix')) ? num(doc.deref(get('FontMatrix')[0])) : 0.001;
  const std = stdWidths(base);
  const width = (c) => {
    if (Array.isArray(widths)) { const x = doc.deref(widths[c - first]); if (typeof x === 'number') return kind === 'Type3' ? x * fm * 1000 : x; return missing; }
    return std(c);
  };
  font.decode = (s) => {
    const glyphs = [];
    let unmapped = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (!memo.has(c)) {
        let u = cmap ? lookup(cmap, c) : undefined;
        if (u === undefined && diff.has(c)) u = diff.get(c);
        if (u === undefined && !(cmap && kind === 'Type3')) u = baseChar(baseEnc, c);
        memo.set(c, u);
      }
      const u = memo.get(c);
      if (u === undefined) unmapped++;
      glyphs.push({ u: u === undefined ? '' : u, w: width(c), space: c === 32 });
    }
    return { glyphs, unmapped };
  };
  return font;
}

export default { parseCMap, loadFont };
