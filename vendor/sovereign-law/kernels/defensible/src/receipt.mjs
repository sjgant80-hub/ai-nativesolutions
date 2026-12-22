// receipt.mjs — the defensibility receipt: a record of how a review was done that a court, a regulator or the other side can check without trusting anyone. Every decision about
// every document is an entry; each entry carries the hash of the one before it, so no entry can be changed, removed or reordered without breaking every hash after it. The
// receipt names the bundle it was run on (a hash of every file), the brief it was run under (a hash of the instructions), and the engine that ran it (a hash of the code). It
// holds no clock and no machine name, so the same bundle, brief and engine give the BYTE-IDENTICAL receipt: anyone holding the files can run the review again and compare. A
// reviewer's decisions are added afterwards as sign-offs on the same chain, each with the reviewer's name, so the record shows what the machine called and what a person decided.
//   makeReceipt({ bundle, protocol, findings, engine })   → the receipt
//   verifyReceipt(receipt)                                → { ok, entries } | { ok:false, why, seq }       the chain is whole
//   verifyAgainst(receipt, bundle)                        → { ok, checked, bad }                           every citation reads back from the bundle, every document is accounted for
//   sameMachine(a, b)                                     → true when the two machine records are byte for byte the same
//   sign(receipt, { doc, action, call, reviewer, note, at }) → { ok, receipt } | { ok:false, why }         one sign-off, chained on
//   status(receipt)                                       → { signed, open, byDoc }
//   summaryOf(receipt)                                    → { docs, pages, by, toRead, unreadPages, unreadFiles }   read from the close entry, which the chain holds
// Pure and total: hostile input never throws.
import { sha256, hex } from '../vendor/light/sha256.mjs';
import { canonical, normalize, hashNormalized } from './protocol.mjs';
import { verifyCitation } from './read.mjs';
import { basisHolds, summarize } from './review.mjs';

export const FORMAT = 'defensible-receipt/1', ACTIONS = ['agree', 'overturn', 'defer'], CALLS = ['privileged', 'key', 'responsive', 'not-relevant', 'abstain'];
const te = new TextEncoder();
const h = (s) => hex(sha256(te.encode(s)));
const str = (x) => { try { return typeof x === 'string' ? x : x == null ? '' : String(x); } catch { return ''; } };

/** genesis(bundleHash, protocolHash, engine) → the hash the first entry chains from: the bundle, the brief and the engine are in every hash after it */
export const genesis = (bundleHash, protocolHash, engine) => h(`${FORMAT}\n${bundleHash}\n${protocolHash}\n${canonical(engine)}`);
/** link(prev, entry) → the hash of an entry: its content, in canonical form, after the hash before it */
export const link = (prev, entry) => h(`${prev}\n${canonical(entry)}`);

const chain = (prev, items) => items.map((it) => { const e = { ...it, prev }; const hash = link(prev, e); prev = hash; return { ...e, hash }; });

const TOP = ['bundle', 'engine', 'entries', 'format', 'genesis', 'head', 'machine', 'protocol', 'signoffs'];
/** makeReceipt({ bundle, protocol, findings, engine }) → { format, engine, bundle, protocol, genesis, entries, machine: { head, count }, signoffs: [], head }: nothing in it stands outside the chain or is not checked against it */
export function makeReceipt({ bundle, protocol, findings, engine }) {
  const p = normalize(protocol).protocol, ph = hashNormalized(p);
  const eng = { name: 'defensible', version: 1, kernels: str(engine && engine.kernels) };
  const docs = (bundle && bundle.docs) || [];
  const unreadList = [];
  for (const f of findings) for (const pg of f.unread) unreadList.push({ doc: f.doc, page: pg });
  const items = findings.map((f, i) => {
    const d = docs.find((x) => x.id === f.doc);
    return {
      seq: i + 1, type: 'decision', doc: f.doc, name: f.name, sha256: d ? d.sha256 : '', call: f.call, lean: f.lean, why: f.why, issues: f.issues, flags: f.flags, state: f.state,
      basis: f.basis.map((c) => ({ ...c, qh: h(c.text).slice(0, 16) })),
      doubt: f.doubt.map((x) => ({ reason: x.reason, cites: x.cites.map((c) => ({ ...c, qh: h(c.text).slice(0, 16) })) })),
      unread: f.unread, ...(f.coverage ? { coverage: f.coverage } : {}),
    };
  });
  const summary = summarize(findings, bundle);
  items.push({ seq: items.length + 1, type: 'close', docs: findings.length, pages: summary.pages, by: summary.by, toRead: summary.toRead, unread: unreadList });
  const g = genesis(bundle.hash, ph, eng);
  const entries = chain(g, items);
  const head = entries.length ? entries[entries.length - 1].hash : g;
  const st = { docs: docs.length, pages: summary.pages, unreadPages: summary.unreadPages, unreadFiles: summary.unreadFiles };
  return { format: FORMAT, engine: eng, bundle: { hash: bundle.hash, ...st }, protocol: { hash: ph, matter: p.matter, brief: p }, genesis: g, entries, machine: { head, count: entries.length }, signoffs: [], head };
}

/** verifyReceipt(r) → { ok:true, entries } | { ok:false, why, seq }: every hash is the hash of its entry after the one before it, from the genesis to the head */
export function verifyReceipt(r) {
  try {
    if (!r || r.format !== FORMAT || !Array.isArray(r.entries) || !Array.isArray(r.signoffs)) return { ok: false, why: 'not a receipt', seq: 0 };
    const g = genesis(r.bundle.hash, r.protocol.hash, r.engine);
    if (r.genesis !== g) return { ok: false, why: 'the genesis does not match the bundle, the brief and the engine named', seq: 0 };
    if (hashNormalized(r.protocol.brief) !== r.protocol.hash) return { ok: false, why: 'the brief does not match its hash', seq: 0 };
    let prev = g, n = 0;
    for (const e of [...r.entries, ...r.signoffs]) {
      n++;
      if (!e || e.prev !== prev || e.seq !== n) return { ok: false, why: 'an entry is not chained to the one before it', seq: n };
      const { hash, ...rest } = e;
      if (link(prev, rest) !== hash) return { ok: false, why: 'an entry has been changed', seq: n };
      prev = hash;
      if (n === r.entries.length && r.machine.head !== hash) return { ok: false, why: 'the machine record does not end where it says', seq: n };
    }
    if (r.head !== prev) return { ok: false, why: 'the head is not the last hash', seq: n };
    const keys = (o) => Object.keys(o).sort().join(',');
    if (keys(r) !== TOP.join(',') || keys(r.bundle) !== 'docs,hash,pages,unreadFiles,unreadPages' || keys(r.machine) !== 'count,head' || keys(r.protocol) !== 'brief,hash,matter') return { ok: false, why: 'the receipt holds something it should not, or lacks something it should', seq: 0 };
    if (r.machine.count !== r.entries.length || r.protocol.matter !== r.protocol.brief.matter) return { ok: false, why: 'a count or a name does not match what it counts', seq: 0 };
    const close = r.entries[r.entries.length - 1], unreadFiles = close.unread.filter((u) => u.page === 0).length;
    if (close.type !== 'close' || r.bundle.docs !== close.docs || r.bundle.pages !== close.pages || r.bundle.unreadFiles !== unreadFiles || r.bundle.unreadPages !== close.unread.length - unreadFiles || r.entries.slice(0, -1).some((e) => e.type !== 'decision')) return { ok: false, why: 'the bundle\'s counts do not match the close entry', seq: r.entries.length };
    return { ok: true, entries: n };
  } catch { return { ok: false, why: 'not a receipt', seq: 0 }; }
}

/** verifyAgainst(r, bundle) → { ok, checked, bad }: the bundle is the one the receipt names; every decision's document is in it, whole; every citation reads back from it word for word and holds the term it stands on; every document has exactly one decision */
export function verifyAgainst(r, bundle) {
  const bad = [];
  let checked = 0;
  try {
    if (!r || !bundle || r.bundle.hash !== bundle.hash) return { ok: false, checked, bad: [{ why: 'this is not the bundle the receipt was made from' }] };
    const byId = new Map(bundle.docs.map((d) => [d.id, d])), seen = new Set();
    for (const e of r.entries) {
      if (e.type !== 'decision') continue;
      const d = byId.get(e.doc);
      if (!d || d.sha256 !== e.sha256 || d.name !== e.name) { bad.push({ seq: e.seq, why: 'the document is not in the bundle as the receipt says' }); continue; }
      if (seen.has(e.doc)) bad.push({ seq: e.seq, why: 'a document has two decisions' });
      seen.add(e.doc);
      for (const c of [...e.basis, ...e.doubt.flatMap((x) => x.cites)]) {
        checked++;
        if (!verifyCitation(bundle, c)) bad.push({ seq: e.seq, why: 'a citation does not read back from the bundle', cite: { doc: c.doc, page: c.page, from: c.from, to: c.to } });
        else if (!basisHolds(c)) bad.push({ seq: e.seq, why: 'a citation does not hold the term it stands on', cite: { doc: c.doc, page: c.page, from: c.from, to: c.to } });
        else if (h(c.text).slice(0, 16) !== c.qh) bad.push({ seq: e.seq, why: 'a citation does not match its hash' });
      }
      if (!CALLS.includes(e.call)) bad.push({ seq: e.seq, why: 'a call is not one of the five' });
      if (e.call !== 'not-relevant' && e.call !== 'abstain' && e.basis.length === 0) bad.push({ seq: e.seq, why: 'a call was made with nothing cited' });
    }
    for (const d of bundle.docs) if (!seen.has(d.id)) bad.push({ why: 'a document has no decision', doc: d.id });
    return { ok: bad.length === 0, checked, bad: bad.slice(0, 50) };
  } catch { return { ok: false, checked, bad: [{ why: 'the receipt could not be read' }] }; }
}

/** sameMachine(a, b) → true when the machine records (everything the engine decided, in order) are byte for byte the same */
export function sameMachine(a, b) {
  try { return canonical({ ...a, signoffs: [], head: a.machine.head }) === canonical({ ...b, signoffs: [], head: b.machine.head }); } catch { return false; }
}

/** sign(r, { doc, action, call, reviewer, note, at }) → { ok, receipt }: one reviewer's decision on one document, chained on after everything before it */
export function sign(r, s) {
  const v = verifyReceipt(r);
  if (!v.ok) return { ok: false, why: `the receipt is not whole: ${v.why}` };
  const x = s && typeof s === 'object' ? s : {};
  if (!r.entries.some((e) => e.type === 'decision' && e.doc === x.doc)) return { ok: false, why: 'no such document in this review' };
  if (!ACTIONS.includes(x.action)) return { ok: false, why: `an action is one of ${ACTIONS.join(', ')}` };
  const reviewer = str(x.reviewer).replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!reviewer) return { ok: false, why: 'a sign-off carries the reviewer\'s name' };
  if (x.action === 'overturn' && !CALLS.includes(x.call)) return { ok: false, why: 'an overturn names the call the reviewer makes' };
  const prev = r.signoffs.length ? r.signoffs[r.signoffs.length - 1].hash : r.machine.head;
  const entry = { seq: r.entries.length + r.signoffs.length + 1, type: 'signoff', doc: x.doc, action: x.action, call: x.action === 'overturn' ? x.call : null, reviewer, note: str(x.note).replace(/\s+/g, ' ').trim().slice(0, 500), at: str(x.at).slice(0, 40), prev };
  const hash = link(prev, entry);
  return { ok: true, receipt: { ...r, signoffs: [...r.signoffs, { ...entry, hash }], head: hash } };
}

/** summaryOf(r) → { docs, pages, by, toRead, unreadPages, unreadFiles }: what the close entry says, which the chain holds */
export function summaryOf(r) {
  const close = r && Array.isArray(r.entries) ? r.entries[r.entries.length - 1] : null;
  if (!close || close.type !== 'close') return { docs: 0, pages: 0, by: {}, toRead: 0, unreadPages: 0, unreadFiles: 0 };
  const files = close.unread.filter((u) => u.page === 0).length;
  return { docs: close.docs, pages: close.pages, by: close.by, toRead: close.toRead, unreadPages: close.unread.length - files, unreadFiles: files };
}

/** status(r) → { signed, open, byDoc }: for each document the latest sign-off on it, and how many decisions still wait for a person */
export function status(r) {
  const byDoc = {};
  for (const s of (r && r.signoffs) || []) byDoc[s.doc] = s;
  const decisions = ((r && r.entries) || []).filter((e) => e.type === 'decision');
  const needs = decisions.filter((e) => e.call !== 'not-relevant');
  return { signed: needs.filter((e) => byDoc[e.doc]).length, open: needs.filter((e) => !byDoc[e.doc]).length, byDoc };
}

export default { FORMAT, ACTIONS, CALLS, genesis, link, makeReceipt, verifyReceipt, verifyAgainst, sameMachine, sign, status, summaryOf };
