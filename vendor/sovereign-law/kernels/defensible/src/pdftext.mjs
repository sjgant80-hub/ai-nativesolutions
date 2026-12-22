// pdftext.mjs — the words on every page of a PDF, as the lines a person sees. A PDF page is a program that draws letters at positions; this runs that program (the text
// operators, the matrices that move and scale it, the forms it calls) without drawing anything, keeps where each run of letters lands, and joins the runs into lines: runs
// on one baseline are one line, left to right, with a space where the gap between them is as wide as a space. Nothing is guessed: a page that holds a picture and next to no
// text is a SCAN (it needs reading by eye or by OCR), a page whose letters it cannot decode is GARBLED, a page it cannot run is an ERROR, and each is named, so no page is
// ever silently read as empty. A file that is encrypted is said to be encrypted.
//   extract(bytes) → { ok, pageCount, pages: [{ n, state, lines, chars, images, unmapped, why? }] } | { ok:false, encrypted?, why }
//     state: text | scan | empty | garbled | error
//   buildLines(runs) → [string]     runs: [{ x, y, xEnd, size, text }]
//   mult(a, b)       → the matrix a then b (six numbers each)
// Pure and total: hostile input never throws.
import { load, parseValue, Name, Op, Str } from './pdfsyntax.mjs';
import { loadFont } from './pdffont.mjs';

const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
export const SCAN_CHARS = 25, GARBLED_SHARE = 0.2, MAX_PAGES = 100000, MAX_OPS = 3000000, MAX_FORM_DEPTH = 6, SPACE_EM = 0.15, KERN_SPACE = 140, DOUBLE_EM = 0.1;
const LIGATURES = { '\ufb00': 'ff', '\ufb01': 'fi', '\ufb02': 'fl', '\ufb03': 'ffi', '\ufb04': 'ffl', '\ufb05': 'st', '\ufb06': 'st' };

/** mult(a, b) → a then b, as PDF composes them: [x y 1] a b */
export const mult = (a, b) => [
  a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5],
];

const clean = (s) => s.replace(/[\ufb00-\ufb06]/g, (c) => LIGATURES[c]).replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\ufeff]/g, '').replace(/[\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000\t]/g, ' ').replace(/ {2,}/g, ' ').trim();

/** buildLines(runs) → the page's lines, top to bottom: runs on one baseline are one line, left to right, a space where the gap is as wide as a space */
export function buildLines(runs) {
  const rs = runs.filter((r) => r && typeof r.text === 'string' && r.text.trim() !== '' && Number.isFinite(r.x) && Number.isFinite(r.y)).slice();
  rs.sort((a, b) => (b.y - a.y) || (a.x - b.x));
  const groups = [];
  for (const r of rs) {
    const cur = groups[groups.length - 1];
    if (cur && Math.abs(r.y - cur.y) <= Math.max(0.5, 0.4 * Math.min(r.size || 10, cur.size))) cur.runs.push(r);
    else groups.push({ y: r.y, size: r.size || 10, runs: [r] });
  }
  const lines = [];
  for (const g of groups) {
    g.runs.sort((a, b) => a.x - b.x);
    let text = '', prev = null;
    for (const r of g.runs) {
      if (prev && r.text === prev.text && Math.abs(r.x - prev.x) < DOUBLE_EM * (r.size || 10)) continue;          // the same word drawn twice, almost on itself, to look bold
      if (prev) {
        const gap = r.x - prev.xEnd, size = r.size || 10;
        if (gap > SPACE_EM * size && !text.endsWith(' ') && !r.text.startsWith(' ')) text += ' ';
      }
      text += r.text;
      prev = r;
    }
    const line = clean(text);
    if (line !== '') lines.push(line);
  }
  return lines;
}

// the pages in reading order, each with the resources it inherits
function pageList(doc) {
  const out = [], seen = new Set();
  const root = doc.trailer ? doc.deref(doc.trailer.get('Root')) : null;
  const walk = (node, res, depth) => {
    const d = doc.deref(node);
    if (!(d instanceof Map) || depth > 64 || seen.has(d)) return;
    seen.add(d);
    const resources = d.has('Resources') ? d.get('Resources') : res;
    const kids = doc.deref(d.get('Kids'));
    const type = doc.deref(d.get('Type'));
    if (Array.isArray(kids) && !(type instanceof Name && type.v === 'Page')) for (const k of kids) walk(k, resources, depth + 1);
    else out.push({ dict: d, resources });
  };
  if (root instanceof Map) walk(root.get('Pages'), undefined, 0);
  if (!out.length) {                                               // a page tree that cannot be walked: every page object, in object order
    for (const n of doc.numbers) { const d = doc.get(n); if (d instanceof Map && d.get('Type') instanceof Name && d.get('Type').v === 'Page') out.push({ dict: d, resources: d.get('Resources') }); }
  }
  return out.slice(0, MAX_PAGES);
}

const space = (b, i) => b[i] === 10 || b[i] === 13 || b[i] === 32 || b[i] === 9 || b[i] === 12 || b[i] === 0;
// where the data of an inline image ends: the "EI" that has white space on both sides (the data begins after the one white-space byte that follows ID)
const skipInlineImage = (b, i) => {
  for (let k = i; k < b.length; k++) if (b[k] === 69 && b[k + 1] === 73 && space(b, k + 2) && space(b, k - 1)) return k + 2;
  return b.length;
};

function interpret(doc, content, resources, start, out, depth, fonts, budget) {
  const gs = { ctm: start, font: null, size: 0, tc: 0, tw: 0, th: 1, tl: 0, rise: 0, tm: [1, 0, 0, 1, 0, 0], tlm: [1, 0, 0, 1, 0, 0] };
  const stack = [];
  const res = doc.deref(resources);
  const sub = (kind, name) => { const m = res instanceof Map ? doc.deref(res.get(kind)) : null; return m instanceof Map ? m.get(name) : undefined; };
  const trm = () => mult(mult([gs.size * gs.th, 0, 0, gs.size, 0, gs.rise], gs.tm), gs.ctm);
  const move = (tx, ty) => { gs.tlm = mult([1, 0, 0, 1, tx, ty], gs.tlm); gs.tm = gs.tlm.slice(); };
  const show = (pieces) => {
    if (!gs.font) return;
    const t0 = trm();
    let text = '';
    for (const p of pieces) {
      if (typeof p === 'number') {
        gs.tm = mult([1, 0, 0, 1, (-p / 1000) * gs.size * gs.th, 0], gs.tm);
        if (-p >= KERN_SPACE && text !== '' && !text.endsWith(' ')) text += ' ';
        continue;
      }
      const { glyphs, unmapped } = gs.font.decode(p);
      out.unmapped += unmapped;
      for (const g of glyphs) {
        text += g.u;
        out.mapped += g.u === '' ? 0 : 1;
        gs.tm = mult([1, 0, 0, 1, ((g.w / 1000) * gs.size + gs.tc + (g.space ? gs.tw : 0)) * gs.th, 0], gs.tm);
      }
    }
    const t1 = trm();
    if (text !== '') out.runs.push({ x: t0[4], y: t0[5], xEnd: t1[4], size: Math.hypot(t0[2], t0[3]) || 1, text });
  };
  let i = 0, args = [];
  while (i < content.length) {
    if (++budget.ops > budget.max) { out.why = 'the page runs more operations than a reader will'; return; }
    const r = parseValue(content, i, false);
    if (!r || r.i <= i) break;
    i = r.i;
    if (!(r.v instanceof Op)) { args.push(r.v); if (args.length > 64) args.shift(); continue; }
    const op = r.v.v, a = args, last = a[a.length - 1];
    args = [];
    switch (op) {
      case 'q': stack.push({ ...gs, ctm: gs.ctm.slice(), tm: gs.tm.slice(), tlm: gs.tlm.slice() }); break;
      case 'Q': if (stack.length) { const s = stack.pop(); Object.assign(gs, s); } break;
      case 'cm': if (a.length >= 6) gs.ctm = mult(a.slice(-6).map(num), gs.ctm); break;
      case 'BT': gs.tm = [1, 0, 0, 1, 0, 0]; gs.tlm = [1, 0, 0, 1, 0, 0]; break;
      case 'Tf': {
        const nm = a[a.length - 2], ref = nm instanceof Name ? sub('Font', nm.v) : undefined;
        gs.size = num(last);
        const key = doc.deref(ref);
        if (key instanceof Map) { if (!fonts.has(key)) fonts.set(key, loadFont(doc, key)); gs.font = fonts.get(key); } else gs.font = null;
        break;
      }
      case 'Tc': gs.tc = num(last); break;
      case 'Tw': gs.tw = num(last); break;
      case 'Tz': gs.th = num(last) / 100; break;
      case 'TL': gs.tl = num(last); break;
      case 'Ts': gs.rise = num(last); break;
      case 'Td': move(num(a[a.length - 2]), num(last)); break;
      case 'TD': gs.tl = -num(last); move(num(a[a.length - 2]), num(last)); break;
      case 'Tm': if (a.length >= 6) { gs.tm = a.slice(-6).map(num); gs.tlm = gs.tm.slice(); } break;
      case 'T*': move(0, -gs.tl); break;
      case 'Tj': if (last instanceof Str) show([last.b]); break;
      case "'": move(0, -gs.tl); if (last instanceof Str) show([last.b]); break;
      case '"': gs.tw = num(a[a.length - 3]); gs.tc = num(a[a.length - 2]); move(0, -gs.tl); if (last instanceof Str) show([last.b]); break;
      case 'TJ': if (Array.isArray(last)) show(last.filter((x) => x instanceof Str || typeof x === 'number').map((x) => (x instanceof Str ? x.b : x))); break;
      case 'BI': {
        for (;;) { const k = parseValue(content, i, false); if (!k) { i = content.length; break; } i = k.i; if (k.v instanceof Op && k.v.v === 'ID') break; }
        i = skipInlineImage(content, i);
        out.images++;
        break;
      }
      case 'Do': {
        const x = last instanceof Name ? doc.deref(sub('XObject', last.v)) : undefined;
        if (x && x.dict instanceof Map) {
          const st = doc.deref(x.dict.get('Subtype'));
          if (st instanceof Name && st.v === 'Image') out.images++;
          else if (st instanceof Name && st.v === 'Form' && depth < MAX_FORM_DEPTH) {
            const dec = doc.decode(x), m = doc.deref(x.dict.get('Matrix'));
            if (dec.ok) interpret(doc, dec.bytes, x.dict.has('Resources') ? x.dict.get('Resources') : resources, mult(Array.isArray(m) && m.length >= 6 ? m.slice(0, 6).map((v) => num(doc.deref(v))) : [1, 0, 0, 1, 0, 0], gs.ctm), out, depth + 1, fonts, budget);
          }
        }
        break;
      }
      default: break;
    }
  }
}

/** extract(bytes, maxOps) → { ok, pageCount, pages } | { ok:false, why, encrypted? }; maxOps is the most operations ONE page may run (it keeps a hostile page from running for ever; a long file of ordinary pages is never short of it) */
export function extract(bytes, maxOps = MAX_OPS) {
  try {
    const r = load(bytes);
    if (!r.ok) return { ok: false, why: r.why };
    const doc = r.doc;
    if (doc.encrypted) return { ok: false, encrypted: true, why: 'the file is encrypted' };
    const list = pageList(doc);
    if (!list.length) return { ok: false, why: 'the file holds no pages' };
    const fonts = new Map(), pages = [];
    list.forEach(({ dict, resources }, k) => {
      const page = { n: k + 1, state: 'error', lines: [], chars: 0, images: 0, unmapped: 0 };
      try {
        const c = doc.deref(dict.get('Contents'));
        const parts = (Array.isArray(c) ? c : c ? [c] : []).map((x) => doc.deref(x));
        const chunks = [];
        let bad = '';
        for (const p of parts) { const d = doc.decode(p); if (d.ok) { chunks.push(d.bytes, Uint8Array.of(10)); } else bad = d.why; }
        const total = chunks.reduce((s, x) => s + x.length, 0), content = new Uint8Array(total);
        let at = 0;
        for (const x of chunks) { content.set(x, at); at += x.length; }
        const out = { runs: [], images: 0, unmapped: 0, mapped: 0, why: '' }, budget = { ops: 0, max: maxOps };           // one budget for each page, shared by the forms it draws
        if (parts.length && !chunks.length) { page.why = bad || 'the page content cannot be decoded'; pages.push(page); return; }
        interpret(doc, content, resources, [1, 0, 0, 1, 0, 0], out, 0, fonts, budget);
        // images that sit in the page's own resources but are drawn through a form already counted above; a page with only an image drawn by Do is counted there
        page.lines = buildLines(out.runs);
        page.chars = page.lines.reduce((s, l) => s + l.replace(/\s/g, '').length, 0);
        page.images = out.images;
        page.unmapped = out.unmapped;
        if (out.why) { page.state = 'error'; page.why = out.why; }
        else if (out.unmapped >= 5 && out.unmapped / (out.unmapped + out.mapped) > GARBLED_SHARE) { page.state = 'garbled'; page.why = 'the letters of this page cannot be decoded'; }
        else if (out.images > 0 && page.chars < SCAN_CHARS) page.state = 'scan';
        else if (page.chars === 0) page.state = 'empty';
        else page.state = 'text';
      } catch (e) { page.state = 'error'; page.why = 'the page could not be read'; }
      pages.push(page);
    });
    return { ok: true, pageCount: pages.length, pages };
  } catch (e) {
    return { ok: false, why: 'the file could not be read' };
  }
}

export default { SCAN_CHARS, GARBLED_SHARE, MAX_PAGES, MAX_OPS, mult, buildLines, extract };
