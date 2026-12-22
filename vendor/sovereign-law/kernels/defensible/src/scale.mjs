// scale.mjs — a big bundle across many hands. A review of one document needs nothing from any other, so a bundle can be dealt out to as many nodes as the machine has (threads
// of one computer, or the tabs and workers of a browser), each node reading and reviewing only its own share, and the shares merged back in document order. The merge is the
// whole of the coordination, and it is exact: the review from eight nodes is the review from one, byte for byte, so the receipt does not depend on how many hands made it. The
// deal is the estate's mesh deal (konomi-mesh: a note goes to the node a hash of its name picks); `balance` deals by size instead, so no node is left with the big files.
//   hash32(s, seed)                    the 32-bit FNV-1a hash the mesh deals by
//   shardOf(name, nodes, seed)         the node a name goes to
//   deal(items, nodes, seed)           N lists, each item in exactly one, by the mesh's hash
//   balance(items, nodes)              N lists, each item in exactly one, the biggest first to the node with the least so far: { shares, loads }
//   mergeFindings(parts)               every part's findings in document order, or null when two parts reviewed the same document
//   reviewSharded(bundle, protocol, nodes) → { ok, findings, summary, loads }: the review run share by share and merged: equal to reviewBundle's, whatever the node count
// Pure and total: hostile input never throws.
import { reviewBundle, summarize } from './review.mjs';
import { normalize } from './protocol.mjs';

const str = (x) => { try { return typeof x === 'string' ? x : x == null ? '' : String(x); } catch { return ''; } };
const ok = (n) => Number.isInteger(n) && n >= 1 && n <= 4096;

/** hash32(s, seed) → the FNV-1a hash of the string's UTF-16 code units, an unsigned 32-bit whole number */
export function hash32(s, seed = 0x811c9dc5) {
  const t = str(s);
  let h = seed >>> 0;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

/** shardOf(name, nodes, seed) → the node (0..nodes-1) the name goes to */
export const shardOf = (name, nodes, seed = 0) => hash32(str(name), (0x811c9dc5 ^ seed) >>> 0) % nodes;

/** deal(items, nodes, seed) → nodes lists; an item is { name, … }; null when the node count is not a whole number from 1 to 4096 */
export function deal(items, nodes, seed = 0) {
  if (!ok(nodes) || !Array.isArray(items)) return null;
  const out = Array.from({ length: nodes }, () => []);
  for (const it of items) out[shardOf(it && it.name, nodes, seed)].push(it);
  return out;
}

/** balance(items, nodes) → { shares, loads }: an item is { name, bytes }; the biggest go first, each to the node with the least bytes so far (the lowest number on a tie) */
export function balance(items, nodes) {
  if (!ok(nodes) || !Array.isArray(items)) return null;
  const shares = Array.from({ length: nodes }, () => []), loads = new Array(nodes).fill(0);
  const order = items.slice().sort((a, b) => (Number(b && b.bytes) || 0) - (Number(a && a.bytes) || 0) || (str(a && a.name) < str(b && b.name) ? -1 : str(a && a.name) > str(b && b.name) ? 1 : 0));
  for (const it of order) {
    let at = 0;
    for (let i = 1; i < nodes; i++) if (loads[i] < loads[at]) at = i;
    shares[at].push(it); loads[at] += Number(it && it.bytes) || 0;
  }
  return { shares, loads };
}

/** mergeFindings(parts) → the findings of every part, in document order; null when a document is in two parts */
export function mergeFindings(parts) {
  if (!Array.isArray(parts)) return null;
  const seen = new Set(), all = [];
  for (const p of parts) for (const f of Array.isArray(p) ? p : []) { if (!f || seen.has(f.doc)) return null; seen.add(f.doc); all.push(f); }
  return all.sort((a, b) => (a.doc < b.doc ? -1 : a.doc > b.doc ? 1 : 0));
}

/** reviewSharded(bundle, protocol, nodes) → { ok, findings, summary, loads }: each node reviews the documents it was dealt (by size), then the parts are merged */
export function reviewSharded(bundle, protocol, nodes) {
  const n = normalize(protocol);
  if (!n.ok) return { ok: false, why: n.problems.join('; ') };
  if (!bundle || !Array.isArray(bundle.docs)) return { ok: false, why: 'no bundle' };
  const b = balance(bundle.docs.map((d) => ({ name: d.id, bytes: d.bytes })), nodes);
  if (!b) return { ok: false, why: 'the node count is a whole number from 1 to 4096' };
  const parts = b.shares.map((sh) => { const r = reviewBundle(bundle, protocol, { docs: sh.map((x) => x.name) }); return r.ok ? r.findings : []; });
  const findings = mergeFindings(parts);
  if (!findings) return { ok: false, why: 'a document was reviewed twice' };
  return { ok: true, findings, summary: summarize(findings, bundle), loads: b.loads };
}

export default { hash32, shardOf, deal, balance, mergeFindings, reviewSharded };
