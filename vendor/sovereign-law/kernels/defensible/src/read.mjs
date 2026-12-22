// read.mjs — the bundle, read on this computer and indexed by page and line. A disclosure bundle goes in as files (PDF, text, email, HTML, CSV); what comes out is an index
// in which every line of every page has an address — document, page, line — so that anything the review says can point at the exact line it stands on, and anyone can check
// that the line says it. Nothing is uploaded and nothing is skipped quietly: a file this reader cannot read, a page that is a scan, a page whose letters will not decode, is
// recorded as UNREAD, with the reason, so a person is sent to it. Lines are the non-empty lines of a page, numbered from 1.
//   readDoc(name, bytes)              → a document: { name, kind, bytes, sha256, state, pageCount, pages: [{ n, state, lines, h }], why? }
//   buildBundle(docs)                 → the bundle: documents in name order with their ids, and the hash of the whole
//   quote(bundle, doc, page, from, to), verifyCitation(bundle, c), stats(bundle), unread(bundle)
//   packBundle(bundle), unpackBundle(bytes)     the index in LIGHT, the estate's own lossless codec
// Pure and total: hostile input never throws.
import { extract } from './pdftext.mjs';
import { sha256, hex } from '../vendor/light/sha256.mjs';
import { pack, unpack } from '../vendor/light/vault.mjs';

export const FORMAT = 'defensible-bundle/1', PAGE_LINES = 50, MAX_LINE = 2000;
const te = new TextEncoder(), td = new TextDecoder();
const str = (x) => { try { return typeof x === 'string' ? x : x == null ? '' : String(x); } catch { return ''; } };
const lower = (s) => str(s).toLowerCase();
const READ_STATES = new Set(['text', 'empty']);

/** kindOf(name, bytes) → pdf | html | text | unsupported: what the bytes are, by their first bytes and then by the name's ending */
export function kindOf(name, bytes) {
  const n = lower(name);
  if (bytes instanceof Uint8Array && bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d) return 'pdf';
  if (/\.pdf$/.test(n)) return 'pdf';
  if (/\.(html?|xhtml)$/.test(n)) return 'html';
  if (/\.(txt|text|md|markdown|csv|tsv|log|eml|msg\.txt|json|xml|rtf\.txt)$/.test(n)) return 'text';
  return 'unsupported';
}

/** decodeText(bytes) → the text: a byte-order mark names UTF-8 or UTF-16; otherwise UTF-8, and if that is not valid, Windows-1252 */
export function decodeText(bytes) {
  if (!(bytes instanceof Uint8Array)) return '';
  try {
    if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes.subarray(2));
    if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes.subarray(2));
    const start = bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 3 : 0;
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(start)); } catch { return new TextDecoder('windows-1252').decode(bytes.subarray(start)); }
  } catch { return ''; }
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '\u2013', mdash: '\u2014', lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201c', rdquo: '\u201d', hellip: '\u2026', pound: '\u00a3', euro: '\u20ac', copy: '\u00a9' };
/** htmlToText(html) → the text a person sees: scripts and styles dropped, blocks broken into lines, tags removed, entities decoded */
export function htmlToText(html) {
  return str(html)
    .replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|head)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<\s*br\s*\/?>|<\/(p|div|tr|li|h[1-6]|table|section|article|blockquote|pre)>/gi, '\n').replace(/<\/t[dh]>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
      if (e[0] === '#') { const c = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(c) && c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ' '; }
      return ENTITIES[e.toLowerCase()] !== undefined ? ENTITIES[e.toLowerCase()] : m;
    });
}

const tidy = (l) => l.replace(/[\u0000-\u0008\u000b\u000e-\u001f\u007f]/g, '').replace(/[\t\u00a0]/g, ' ').replace(/ {2,}/g, ' ').trim().slice(0, MAX_LINE);

/** textPages(text) → pages from text: a form feed ends a page; a page with no form feed in it is cut every PAGE_LINES lines */
export function textPages(text) {
  const out = [];
  const sheets = str(text).replace(/\r\n?/g, '\n').split('\f');
  for (const sheet of sheets) {
    const lines = sheet.split('\n').map(tidy).filter((l) => l !== '');
    if (sheets.length > 1 && lines.length === 0) { out.push([]); continue; }
    if (sheets.length > 1) { out.push(lines); continue; }
    for (let i = 0; i < lines.length; i += PAGE_LINES) out.push(lines.slice(i, i + PAGE_LINES));
  }
  return out.map((lines, k) => ({ n: k + 1, state: lines.length ? 'text' : 'empty', lines }));
}

const withHash = (p) => ({ ...p, h: hex(sha256(te.encode(p.lines.join('\n')))).slice(0, 32) });

/** readDoc(name, bytes) → a document. state: read (every page read), partial (some pages unread), unread (nothing could be read); `why` names what stopped it */
export function readDoc(name, bytes) {
  const nm = str(name);
  const doc = { name: nm, kind: 'unsupported', bytes: bytes instanceof Uint8Array ? bytes.length : 0, sha256: hex(sha256(bytes)), state: 'unread', pageCount: 0, pages: [] };
  if (!(bytes instanceof Uint8Array)) return { ...doc, why: 'not bytes' };
  doc.kind = kindOf(nm, bytes);
  let pages;
  if (doc.kind === 'pdf') {
    const r = extract(bytes);
    if (!r.ok) return { ...doc, why: r.encrypted ? 'the PDF is encrypted: it cannot be read without its password' : r.why };
    pages = r.pages.map((p) => ({ n: p.n, state: p.state, lines: p.lines, ...(p.why ? { why: p.why } : {}) }));
  } else if (doc.kind === 'html' || doc.kind === 'text') {
    const text = decodeText(bytes);
    pages = textPages(doc.kind === 'html' ? htmlToText(text) : text);
  } else return { ...doc, why: 'this kind of file is not read in this round: save it as PDF or text (Word, spreadsheets and pictures need a conversion or OCR)' };
  const pages2 = pages.map(withHash);
  const bad = pages2.filter((p) => !READ_STATES.has(p.state));
  return { ...doc, state: bad.length === 0 ? 'read' : bad.length === pages2.length ? 'unread' : 'partial', pageCount: pages2.length, pages: pages2, ...(bad.length === pages2.length && pages2.length ? { why: 'no page of this file could be read' } : {}) };
}

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** buildBundle(docs) → { format, hash, docs } with ids D0001…, documents in name order (then by content), and the hash of every file's name and bytes together */
export function buildBundle(docs) {
  const list = (Array.isArray(docs) ? docs : []).filter((d) => d && typeof d.name === 'string').slice().sort((a, b) => cmp(a.name, b.name) || cmp(a.sha256, b.sha256));
  const width = Math.max(4, String(list.length).length);
  const out = list.map((d, i) => ({ ...d, id: `D${String(i + 1).padStart(width, '0')}` }));
  const manifest = out.map((d) => `${d.id}\t${d.name}\t${d.bytes}\t${d.sha256}`).join('\n');
  return { format: FORMAT, hash: hex(sha256(te.encode(`${FORMAT}\n${manifest}`))), docs: out };
}

const lookups = new WeakMap();
const docOf = (bundle, id) => {
  if (!bundle || !Array.isArray(bundle.docs)) return null;
  let m = lookups.get(bundle);
  if (!m) { m = new Map(bundle.docs.map((d) => [d.id, d])); lookups.set(bundle, m); }
  return m.get(id) || null;
};
export const docById = docOf;

/** quoteIn(doc, page, from, to) → the lines from..to of that page of the document, joined by one space; null when the address is not in the document or the page was not read */
export function quoteIn(d, page, from, to) {
  if (!d || !Array.isArray(d.pages) || !Number.isInteger(page) || !Number.isInteger(from) || !Number.isInteger(to)) return null;
  const p = d.pages[page - 1];
  if (!p || !READ_STATES.has(p.state) || from < 1 || to < from || to > p.lines.length) return null;
  return p.lines.slice(from - 1, to).join(' ');
}

/** quote(bundle, doc, page, from, to) → quoteIn for the document of that id; null when the address is not in the bundle */
export function quote(bundle, doc, page, from, to) { return quoteIn(docOf(bundle, doc), page, from, to); }

/** verifyCitation(bundle, c) → true only when c = { doc, page, from, to, text } names lines of the bundle whose words are exactly c.text */
export function verifyCitation(bundle, c) {
  if (!c || typeof c.text !== 'string' || c.text === '') return false;
  const q = quote(bundle, c.doc, c.page, c.from, c.to);
  return q !== null && q === c.text;
}

/** unread(bundle) → [{ doc, name, page, state, why }]: every page, and every whole file, a person must still look at */
export function unread(bundle) {
  const out = [];
  for (const d of (bundle && bundle.docs) || []) {
    if (d.state === 'unread' && d.pageCount === 0) out.push({ doc: d.id, name: d.name, page: 0, state: 'file', why: d.why || 'not read' });
    for (const p of d.pages) if (!READ_STATES.has(p.state)) out.push({ doc: d.id, name: d.name, page: p.n, state: p.state, why: p.why || (p.state === 'scan' ? 'a scanned page: it has no text layer' : 'not read') });
  }
  return out;
}

/** stats(bundle) → { docs, pages, lines, unreadPages, unreadFiles, bytes } */
export function stats(bundle) {
  const s = { docs: 0, pages: 0, lines: 0, unreadPages: 0, unreadFiles: 0, bytes: 0 };
  for (const d of (bundle && bundle.docs) || []) {
    s.docs++; s.bytes += d.bytes; s.pages += d.pageCount;
    if (d.state === 'unread' && d.pageCount === 0) s.unreadFiles++;
    for (const p of d.pages) { s.lines += p.lines.length; if (!READ_STATES.has(p.state)) s.unreadPages++; }
  }
  return s;
}

/** packBundle(bundle) → { ok, bytes }: the index as a LIGHT vault; unpackBundle(bytes) → { ok, bundle } reads it back and holds it to its own hash */
export function packBundle(bundle) {
  try { return pack([{ path: 'bundle.json', bytes: te.encode(JSON.stringify(bundle)) }], {}); } catch { return { ok: false, why: 'the bundle cannot be packed' }; }
}
export function unpackBundle(bytes) {
  try {
    const u = unpack(bytes, null);
    if (!u.ok) return { ok: false, why: u.why };
    const e = u.entries.find((x) => x.path === 'bundle.json');
    if (!e) return { ok: false, why: 'a LIGHT vault, but not a bundle' };
    const bundle = JSON.parse(td.decode(e.bytes));
    if (!bundle || bundle.format !== FORMAT || !Array.isArray(bundle.docs)) return { ok: false, why: 'not a bundle index' };
    const again = buildBundle(bundle.docs.map(({ id, ...rest }) => rest));
    if (again.hash !== bundle.hash) return { ok: false, why: 'the index does not match its own hash' };
    return { ok: true, bundle };
  } catch { return { ok: false, why: 'not a bundle index' }; }
}

export default { FORMAT, PAGE_LINES, kindOf, decodeText, htmlToText, textPages, readDoc, buildBundle, docById, quoteIn, quote, verifyCitation, unread, stats, packBundle, unpackBundle };
