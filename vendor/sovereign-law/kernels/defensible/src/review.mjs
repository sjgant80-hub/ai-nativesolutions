// review.mjs — the call on each document, and the line it stands on. For every document the review finds the evidence the brief asks for (a matter identifier, an issue's
// words, the language of a key document, a lawyer in the address lines, the privilege library's labels and advice), each hit at a page and line, and sets it out as a
// small whole-number vector: 12 places for evidence that stands, 4 for doubt (privilege that a third party may have waived, a label with no lawyer behind it, a weak echo of
// an issue, a key phrase that is denied, pages nobody could read). Whether the review may call anything is then plain arithmetic, the estate's exact seam (vendor/fifth-number):
// the evidence is multiplied by one fixed number in a 16-part number system where some products vanish, and when the product is exactly nothing there is nothing to read,
// so the review ABSTAINS and the document goes to a person. No score, no cut-off, nothing tuned: the same evidence gives the same answer on any machine.
// A call that is made carries the exact lines it stands on, as citations that read back word for word from the bundle; a call that cannot be made says so.
//   calls: privileged · key · responsive · not-relevant · abstain
//   stem(w), fold(s)                      the matching: letters folded, ends of words removed
//   compile(protocol) → matcher           scanPage(matcher, lines) → hits
//   evidenceOf(matcher, doc) → ev         stateOf(ev) → the 16 whole numbers      decide(state) → { call, lean, why }
//   reviewDoc(matcher, doc) → finding     reviewBundle(bundle, protocol, opts) → { findings, summary }
//   basisHolds(cite) → whether the cited words contain the term the cite claims
// Pure and total: hostile input never throws.
import { sparse } from '../vendor/fifth-number/src/cd.mjs';
import { shadowProjector, gateVerdict } from '../vendor/fifth-number/src/seam.mjs';
import { normalize } from './protocol.mjs';
import { quoteIn } from './read.mjs';

export const WINDOW = 3, MAX_CITES = 3, CAP = 9, LIT_PLACES = 12;
const str = (x) => { try { return typeof x === 'string' ? x : x == null ? '' : String(x); } catch { return ''; } };
const READABLE = new Set(['text', 'empty']);

/** fold(s) → lower case, accents and apostrophes gone, everything that is not a letter or digit a space */
export const fold = (s) => str(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['\u2019`\u00b4]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** stem(w) → the word with its plural, -ed, -ing and final e taken off, so "delayed", "delays" and "delaying" meet */
export function stem(w) {
  let s = str(w);
  if (s.length > 3 && s.endsWith('ies')) s = `${s.slice(0, -3)}y`;
  else if (s.length > 4 && /(ss|x|z|ch|sh)es$/.test(s)) s = s.slice(0, -2);
  else if (s.length > 3 && s.endsWith('s') && !s.endsWith('ss') && !s.endsWith('us') && !s.endsWith('is')) s = s.slice(0, -1);
  if (s.length > 5 && s.endsWith('ing')) s = s.slice(0, -3);
  else if (s.length > 4 && s.endsWith('ed')) s = s.slice(0, -2);
  if (s.length > 3 && /([^aeiouyls])\1$/.test(s)) s = s.slice(0, -1);
  if (s.length > 3 && s.endsWith('e')) s = s.slice(0, -1);
  return s;
}
const stems = (t) => fold(t).split(' ').filter(Boolean).map(stem);
const NEG = new Set(['no', 'not', 'never', 'none', 'nobody', 'without', 'cant', 'cannot', 'dont', 'didnt', 'wasnt', 'isnt', 'wont', 'wouldnt', 'couldnt', 'hadnt', 'havent', 'hasnt', 'neither', 'nor', 'deny', 'denies', 'denied', 'untrue', 'false'].map(stem));
const ADDR = /^\s*(from|to|cc|bcc|sent to|attendees?|present|author|prepared by|recipients?|circulation|distribution)\s*[:\-]\s*\S/i;
// the disclaimer every firm's email carries: it says "confidential" and "privileged" of every message and of none in particular, so its words are not read as evidence
const BOILER = [/\b(this|the) (e-?mail|message|communication|transmission)\b.*\b(confidential|privileged|intended|legally)\b/i, /\bif you (are not|have received|received|think you have received)\b/i, /\b(notify|inform) the sender\b/i, /\bdisclaimer\b/i, /\bplease consider the environment\b/i, /\bintended (solely )?for (the )?(addressee|recipient)/i, /\b(unauthori[sz]ed|any) (use|disclosure|copying)\b/i];

/** compile(protocol) → the matcher: every phrase of the brief by its first stem, and the domains that tell our side and our lawyers from outsiders */
export function compile(protocol) {
  const p = normalize(protocol).protocol, index = new Map();
  const add = (kind, id, term) => { const s = stems(term); if (!s.length) return; const e = index.get(s[0]) || []; e.push({ kind, id, term, stems: s }); index.set(s[0], e); };
  p.entities.forEach((t) => add('entity', '', t));
  for (const it of p.issues) { it.anchors.forEach((t) => add('anchor', it.id, t)); it.support.forEach((t) => add('support', it.id, t)); }
  p.cues.forEach((t) => add('cue', 'K0', t));
  for (const k of p.key) { k.cues.forEach((t) => add('cue', k.id, t)); k.near.forEach((t) => add('near', k.id, t)); }
  p.privilege.labels.forEach((t) => add('label', '', t));
  p.privilege.advice.forEach((t) => add('advice', '', t));
  [...p.counsel.firms, ...p.counsel.people].forEach((t) => add('counsel', '', t));
  const ours = new Set(p.ourSide.domains), counsel = new Set(p.counsel.domains);
  return { protocol: p, index, ours, counsel, checkThird: ours.size + counsel.size > 0 };
}

/** scanPage(m, lines) → { hits, addr }: hits are { kind, id, term, from, to, neg } at 1-based lines; addr are the address lines { line, domains } */
export function scanPage(m, lines) {
  const st = [], at = [], seg = [], hits = [], addr = [];
  const boiler = new Set();
  let sg = 0;
  lines.forEach((l, i) => {
    if (BOILER.some((re) => re.test(l))) boiler.add(i + 1);
    for (const piece of l.split(/[.;:!?]+/)) { sg++; for (const w of fold(piece).split(' ')) if (w) { st.push(stem(w)); at.push(i + 1); seg.push(sg); } }
    if (ADDR.test(l)) addr.push({ line: i + 1, domains: [...l.toLowerCase().matchAll(/@([a-z0-9][a-z0-9.-]*[a-z0-9])/g)].map((x) => x[1]) });
  });
  for (let k = 0; k < st.length; k++) {
    const cands = m.index.get(st[k]);
    if (!cands) continue;
    for (const e of cands) {
      const n = e.stems.length;
      let ok = k + n <= st.length;
      for (let j = 1; ok && j < n; j++) if (st[k + j] !== e.stems[j]) ok = false;
      if (!ok) continue;
      let neg = false;
      for (let j = k - 1; j >= 0 && j >= k - 4 && seg[j] === seg[k]; j--) if (NEG.has(st[j])) neg = true;
      if (boiler.has(at[k]) && (e.kind === 'label' || e.kind === 'advice' || e.kind === 'cue')) continue;
      hits.push({ kind: e.kind, id: e.id, term: e.term, from: at[k], to: at[k + n - 1], neg });
    }
  }
  return { hits, addr };
}

/** evidenceOf(m, doc) → every hit of the brief in the document, by page and line, and the pages nobody could read */
export function evidenceOf(m, doc) {
  const ev = { entity: [], anchor: [], support: [], cue: [], near: [], label: [], advice: [], counsel: [], third: [], unread: [], pages: 0, lines: 0 };
  if (!doc || !Array.isArray(doc.pages)) return ev;
  if (doc.state === 'unread' && doc.pageCount === 0) ev.unread.push(0);
  for (const p of doc.pages) {
    if (!READABLE.has(p.state)) { ev.unread.push(p.n); continue; }
    ev.pages++; ev.lines += p.lines.length;
    const { hits, addr } = scanPage(m, p.lines), addrLines = new Set(addr.map((a) => a.line));
    for (const h of hits) {
      const x = { ...h, page: p.n };
      if (h.kind === 'counsel') { if (addrLines.has(h.from)) ev.counsel.push(x); } else ev[h.kind].push(x);
    }
    for (const a of addr) {
      for (const d of a.domains) {
        if (m.counsel.has(d)) ev.counsel.push({ kind: 'counsel', id: '', term: d, from: a.line, to: a.line, neg: false, page: p.n });
        else if (m.checkThird && !m.ours.has(d)) ev.third.push({ kind: 'third', id: '', term: d, from: a.line, to: a.line, neg: false, page: p.n });
      }
    }
  }
  return ev;
}

const near = (a, b) => a.page === b.page && Math.abs(a.from - b.from) <= WINDOW;
const dedupe = (hits) => { const seen = new Set(), out = []; for (const h of hits) { const k = `${h.page}:${h.from}:${h.to}`; if (!seen.has(k)) { seen.add(k); out.push(h); } } return out; };
const cap = (n) => Math.min(CAP, n);

/** facts(ev) → what the evidence adds up to: the hits that stand, and the hits that are only doubt, each list ready to cite */
export function factsOf(ev) {
  const f = { entity: ev.entity, resp: [], issues: [], key: [], keyDoubt: [], weak: [], priv: [], privDoubt: [], unread: ev.unread };
  const counsel = ev.counsel.length > 0, words = ev.label.length + ev.advice.length > 0, third = ev.third.length > 0;
  // privileged advice is withheld whatever it is about, so a lawyer's advice needs no identifier of the matter: only a lawyer, advice or a label, and nobody outside
  if (counsel && words && !third) f.priv = [...ev.counsel, ...ev.label, ...ev.advice];
  if (counsel && words && third) f.privDoubt.push({ reason: 'a lawyer is on this, and so is someone outside our side: privilege may be waived', hits: [...ev.third, ...ev.counsel] });
  if (ev.entity.length === 0) return f;
  f.resp = ev.anchor;
  f.issues = [...new Set(ev.anchor.map((h) => h.id))];
  const hooks = [...ev.anchor, ...ev.near];
  for (const c of ev.cue) if (hooks.some((h) => near(h, c))) (c.neg ? f.keyDoubt : f.key).push(c);
  const supportTerms = new Set(ev.support.map((h) => h.term));
  if (ev.anchor.length === 0 && supportTerms.size >= 2) f.weak = ev.support;
  if (ev.label.length > 0 && !counsel && ev.advice.length === 0) f.privDoubt.push({ reason: 'it is marked privileged, but no lawyer is named in its address lines', hits: ev.label });
  if (ev.advice.length > 0 && !counsel) f.privDoubt.push({ reason: 'it reads like legal advice, but no lawyer is named in its address lines', hits: ev.advice });
  // a lawyer on an internal message about an issue, with neither label nor advice, may still be asking for or giving advice: a person decides. A message that also goes to the other side is open correspondence
  if (counsel && !words && !third && ev.anchor.length > 0) f.privDoubt.push({ reason: 'a lawyer is on this and it is about an issue, but it carries no label and no advice: a person decides', hits: ev.counsel });
  return f;
}

/** stateOf(facts) → the 16 whole numbers: 12 places of evidence that stands (0 issues met, 1 issue lines, 2 key phrases, 3 privileged lines; 4-11 held back) and 4 of doubt (12 privilege, 13 weak issue, 14 unread pages, 15 denied key phrase) */
export function stateOf(f) {
  const s = new Array(16).fill(0);
  s[0] = cap(f.issues.length);
  s[1] = cap(dedupe(f.resp).length);
  s[2] = cap(dedupe(f.key).length);
  s[3] = cap(dedupe(f.priv).length);
  s[12] = cap(f.privDoubt.length);
  s[13] = f.weak.length > 0 ? 1 : 0;
  s[14] = Math.min(99, f.unread.length);
  s[15] = cap(dedupe(f.keyDoubt).length);
  return s;
}

// the 16 places as one whole-number of the number system: the first 12 along the directions A can read, the last 4 along the ones A sends to nothing
const A = sparse(16, [[1, 1], [10, 1]]);
const SHADOW = [[[7, 1], [12, 1]], [[13, 1], [6, -1]], [[5, 1], [14, 1]], [[15, 1], [4, -1]]].map((t) => sparse(16, t));
const LIT = [[[0, 1]], [[1, 1]], [[2, 1]], [[3, 1]], [[8, 1]], [[9, 1]], [[10, 1]], [[11, 1]], [[7, 1], [12, -1]], [[13, 1], [6, 1]], [[5, 1], [14, -1]], [[15, 1], [4, 1]]].map((t) => sparse(16, t));
const BASIS = [...LIT, ...SHADOW], P = shadowProjector(A);
export const numberOf = (s) => Array.from({ length: 16 }, (_, r) => BASIS.reduce((t, b, i) => t + s[i] * b[r], 0) + 0);

const CALLS = ['privileged', 'key', 'responsive', 'not-relevant'];
/** decide(state) → { call, lean, why }. none: no evidence and no doubt; the seam: only doubt means ABSTAIN; privilege doubt on a document that would otherwise be produced means ABSTAIN. lean is the call the evidence would make if it had to */
export function decide(s) {
  if (!Array.isArray(s) || s.length !== 16 || !s.every((v) => Number.isInteger(v) && v >= 0)) return { call: 'abstain', lean: 'not-relevant', why: 'the evidence is not 16 whole numbers' };
  const lean = s[3] + s[12] > 0 ? 'privileged' : s[2] + s[15] > 0 ? 'key' : s[0] + s[1] + s[13] > 0 ? 'responsive' : 'not-relevant';
  if (s.every((v) => v === 0)) return { call: 'not-relevant', lean, why: 'a whole read found nothing of the brief' };
  if (gateVerdict(P, numberOf(s)) === 'ABSTAIN') return { call: 'abstain', lean, why: 'nothing but doubt: there is nothing to read' };
  if (s[12] > 0 && (s[0] > 0 || s[2] > 0)) return { call: 'abstain', lean, why: 'it would be produced, but privilege is in doubt' };
  return { call: s[3] > 0 ? 'privileged' : s[2] > 0 ? 'key' : 'responsive', lean, why: 'the evidence stands' };
}

const cite = (doc, h, rule) => {
  const text = quoteIn(doc, h.page, h.from, h.to);
  return text === null ? null : { doc: doc.id, page: h.page, from: h.from, to: h.to, text, rule, term: h.term, ...(h.id ? { issue: h.id } : {}) };
};
const cites = (doc, hits, rule, n = MAX_CITES) => dedupe(hits).slice(0, n).map((h) => cite(doc, h, rule)).filter(Boolean);

/** basisHolds(c) → whether the words of the citation contain the term it says it stands on */
export function basisHolds(c) {
  if (!c || typeof c.text !== 'string' || typeof c.term !== 'string') return false;
  const t = stems(c.term), x = stems(c.text);
  if (t.length === 0) return false;
  if (/^[a-z0-9.-]+\.[a-z]{2,}$/.test(c.term)) return c.text.toLowerCase().includes(`@${c.term}`);
  for (let i = 0; i + t.length <= x.length; i++) if (t.every((w, j) => x[i + j] === w)) return true;
  return false;
}

/** reviewDoc(m, doc) → the finding for one document: { doc, name, pages, call, lean, why, issues, flags, state, basis, doubt, unread } */
export function reviewDoc(m, doc) {
  const ev = evidenceOf(m, doc), f = factsOf(ev), state = stateOf(f), d = decide(state);
  const issues = f.issues.slice().sort();
  const basis = [];
  if (d.call === 'privileged') { basis.push(...cites(doc, ev.counsel, 'lawyer-in-address'), ...cites(doc, ev.label, 'privilege-label'), ...cites(doc, ev.advice, 'advice-language'), ...cites(doc, f.entity, 'matter-identifier', 1)); }
  else if (d.call === 'key') { basis.push(...cites(doc, f.key, 'key-phrase'), ...cites(doc, [...ev.anchor, ...ev.near], 'issue-near-it', 1), ...cites(doc, f.entity, 'matter-identifier', 1)); }
  else if (d.call === 'responsive') {
    for (const id of issues) basis.push(...cites(doc, f.resp.filter((h) => h.id === id), 'issue-term', 2));
    basis.push(...cites(doc, f.entity, 'matter-identifier', 1));
  } else if (d.call === 'abstain') basis.push(...cites(doc, f.resp, 'issue-term', 2), ...cites(doc, f.key, 'key-phrase', 2), ...cites(doc, f.entity, 'matter-identifier', 1));
  const doubt = [];
  for (const x of f.privDoubt) doubt.push({ reason: x.reason, cites: cites(doc, x.hits, 'doubt', 2) });
  if (f.weak.length) doubt.push({ reason: 'it echoes an issue in its supporting words, with none of the issue\'s own terms', cites: cites(doc, f.weak, 'doubt', 2) });
  if (f.keyDoubt.length) doubt.push({ reason: 'a key phrase is there, but it is denied or negated in the same line', cites: cites(doc, f.keyDoubt, 'doubt', 2) });
  const unreadList = f.unread.slice();
  if (unreadList.length) doubt.push({ reason: unreadList[0] === 0 ? 'the file could not be read at all' : `${unreadList.length} page${unreadList.length === 1 ? '' : 's'} could not be read (a scan or an undecodable page): ${unreadList.slice(0, 12).join(', ')}${unreadList.length > 12 ? ', …' : ''}`, cites: [] });
  return {
    doc: doc.id, name: doc.name, pages: doc.pageCount || 0, call: d.call, lean: d.lean, why: d.why, issues,
    flags: { responsive: f.resp.length > 0, key: f.key.length > 0, privileged: f.priv.length > 0, privilegeInDoubt: f.privDoubt.length > 0 },
    state, basis, doubt, unread: unreadList,
    ...(d.call === 'not-relevant' ? { coverage: { pages: ev.pages, lines: ev.lines } } : {}),
  };
}

/** reviewBundle(bundle, protocol, { docs }) → { ok, findings, summary }: every document of the bundle (or of `docs`, ids) in order */
export function reviewBundle(bundle, protocol, opts = {}) {
  const n = normalize(protocol);
  if (!n.ok) return { ok: false, why: n.problems.join('; '), problems: n.problems };
  if (!bundle || !Array.isArray(bundle.docs)) return { ok: false, why: 'no bundle' };
  const m = compile(n.protocol), only = opts && Array.isArray(opts.docs) ? new Set(opts.docs) : null;
  const findings = bundle.docs.filter((d) => !only || only.has(d.id)).map((d) => reviewDoc(m, d));
  return { ok: true, findings, summary: summarize(findings, bundle) };
}

/** summarize(findings, bundle) → counts by call, by issue, the pages a person must still read, and the unread */
export function summarize(findings, bundle) {
  const by = { privileged: 0, key: 0, responsive: 0, 'not-relevant': 0, abstain: 0 }, issues = {};
  let toRead = 0, pages = 0, unreadPages = 0, unreadFiles = 0;
  const docs = new Map(((bundle && bundle.docs) || []).map((d) => [d.id, d]));
  for (const x of findings) {
    by[x.call] = (by[x.call] || 0) + 1;
    for (const i of x.issues) issues[i] = (issues[i] || 0) + 1;
    pages += x.pages;
    if (x.call !== 'not-relevant') toRead += x.pages;
    if (x.unread.length && x.unread[0] === 0) unreadFiles++; else unreadPages += x.unread.length;
  }
  return { docs: findings.length, pages, by, issues, toRead, unreadPages, unreadFiles, shareToRead: pages > 0 ? Math.round((1e4 * toRead) / pages) / 1e4 : 0, bundleDocs: docs.size };
}

export { CALLS };
export default { WINDOW, MAX_CITES, CAP, fold, stem, compile, scanPage, evidenceOf, factsOf, stateOf, numberOf, decide, basisHolds, reviewDoc, reviewBundle, summarize };
