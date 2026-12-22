// site/kernel/claimcheck.mjs — the front door's checker. It is an adapter and nothing more: the engine is Sovereign
// Law's own, vendored whole and byte for byte (vendor/sovereign-law/kernels/defensible, pinned in vendor/SOURCES.json),
// and every call here is that engine's call. A visitor's claims become the engine's brief (each claim one issue, with
// the claim itself as the words to look for); the visitor's source becomes the engine's bundle; the engine reviews it
// and cites the lines it stands on, word for word, or cites nothing; and its receipt is the receipt. What this file
// adds is only the reading of that result back, one claim at a time:
//
//   supported   the engine cited a line of the source for the claim, and the line says it plainly
//   negated     every line the engine cited says the words after a "not" (the engine's own negation mark): read it
//   refused     the engine read the whole source and cited nothing for the claim
//   unread      it cited nothing, and part of the source could not be read at all (a scan): it cannot tell
//   long        over the engine's limit for one term, which the engine would cut: refused here, never cut
//   empty       no letter or digit in it, so the engine has nothing to look for
//   over        past the engine's limit of issues in one brief
//
//   claimsOf(text)            → [{ n, text, state }]   the claims as the engine will see them, one per line
//   briefOf(claims)           → the engine's brief for the ready ones
//   sourceDocs(text)          → [{ name, bytes }]      a pasted source, as one named file
//   check({ claims, docs, engine }) → { ok, claims: [{ n, text, state, verdict, cites }], unread, source, tally, receipt }
//                               | { ok: false, why: 'no-source' | 'no-claim', claims }
//   faceOf(tally)             → 0 dark · 1 every claim supported · 2 a line to read · 3 a claim refused
//   wrap(receipt, text)       → the file a visitor takes away      unwrap(file) → { receipt, text }
//   recheck(receipt, docs, engine) → { ok, entries, cites, here } | { ok: false, step: 'chain' | 'source' | 'rerun', why }
//   engineOf(manifest)        → { kernels }            the engine's name, as Sovereign Law's own console works it out
// Pure and total: hostile input never throws.
import { readDoc, buildBundle, docById, stats, unread } from '../../vendor/sovereign-law/kernels/defensible/src/read.mjs';
import { reviewBundle, compile, evidenceOf, fold } from '../../vendor/sovereign-law/kernels/defensible/src/review.mjs';
import { makeReceipt, verifyReceipt, verifyAgainst, sameMachine } from '../../vendor/sovereign-law/kernels/defensible/src/receipt.mjs';
import { LIMITS } from '../../vendor/sovereign-law/kernels/defensible/src/protocol.mjs';
import { sha256, hex } from '../../vendor/sovereign-law/kernels/defensible/vendor/light/sha256.mjs';

export const FORMAT = 'claim-check/1', MATTER = 'Claim check', SOURCE_NAME = 'pasted-source.txt';
export const MAX_CLAIMS = LIMITS.issues, MAX_LETTERS = LIMITS.text;
const te = new TextEncoder();
const str = (x) => (typeof x === 'string' ? x : '');
const obj = (x) => (x !== null && typeof x === 'object' ? x : {});
// a term as the engine cleans it (protocol.mjs), without the engine's cut at its limit
const tidy = (s) => s.replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();

/** claimsOf(text) → one claim for each line that holds anything, numbered from 1 in the order given */
export function claimsOf(text) {
  const out = [];
  let ready = 0;
  for (const line of str(text).split(/\r\n?|\n/)) {
    const t = tidy(line);
    if (t === '') continue;
    let state = 'ready';
    if (t.length > MAX_LETTERS) state = 'long';
    else if (fold(t) === '') state = 'empty';
    else if (ready >= MAX_CLAIMS) state = 'over';
    else ready++;
    out.push({ n: out.length + 1, text: t, state });
  }
  return out;
}

/** briefOf(claims) → the engine's brief: each ready claim is one issue whose only term is the claim, and each is an identifier of the matter */
export function briefOf(claims) {
  const ready = claims.filter((c) => c.state === 'ready');
  return {
    matter: MATTER, entities: ready.map((c) => c.text),
    issues: ready.map((c) => ({ id: `C${c.n}`, name: `Claim ${c.n}`, anchors: [c.text] })),
    noDefaultCues: true, privilege: { replaceDefaults: true },
  };
}

/** sourceDocs(text) → a pasted source as the one file the engine reads */
export function sourceDocs(text) { return [{ name: SOURCE_NAME, bytes: te.encode(str(text)) }]; }

const bundleOf = (docs) => buildBundle((Array.isArray(docs) ? docs : []).filter((d) => d !== null && typeof d === 'object').map((d) => readDoc(str(d.name), d.bytes)));

/** check({ claims, docs, engine }) → every claim's verdict, read from the engine's own review of the source, and the engine's receipt */
export function check(input) {
  const i = obj(input), claims = claimsOf(i.claims), bundle = bundleOf(i.docs), s = stats(bundle);
  const gaps = unread(bundle).map((u) => ({ name: u.name, page: u.page }));
  if (s.lines === 0 && gaps.length === 0) return { ok: false, why: 'no-source', claims };
  const brief = briefOf(claims);
  if (brief.issues.length === 0) return { ok: false, why: 'no-claim', claims };
  const r = reviewBundle(bundle, brief), m = compile(brief), found = new Map();
  for (const f of r.findings) {
    const hits = evidenceOf(m, docById(bundle, f.doc)).anchor;
    for (const c of f.basis) {
      if (c.rule !== 'issue-term') continue;
      // the engine marks a hit that follows a "not"; a cited line is plain when one of its own hits is not so marked
      const plain = hits.some((h) => h.id === c.issue && h.page === c.page && h.from === c.from && h.to === c.to && !h.neg);
      const list = found.get(c.issue) || [];
      list.push({ name: f.name, page: c.page, from: c.from, to: c.to, text: c.text, neg: !plain });
      found.set(c.issue, list);
    }
  }
  const tally = { supported: 0, negated: 0, refused: 0, unread: 0, long: 0, empty: 0, over: 0 };
  const verdicts = claims.map((c) => {
    const cites = found.get(`C${c.n}`) || [];
    const verdict = c.state !== 'ready' ? c.state : cites.length === 0 ? (gaps.length === 0 ? 'refused' : 'unread') : cites.every((x) => x.neg) ? 'negated' : 'supported';
    tally[verdict]++;
    return { ...c, verdict, cites };
  });
  const receipt = makeReceipt({ bundle, protocol: brief, findings: r.findings, engine: i.engine });
  return { ok: true, claims: verdicts, unread: gaps, source: { docs: s.docs, pages: s.pages, lines: s.lines, hash: bundle.hash }, tally, receipt };
}

/** faceOf(tally) → the state of the crystal's face for a visitor's own check */
export const faceOf = (t) => (t.refused > 0 ? 3 : t.negated > 0 || t.unread > 0 ? 2 : t.supported > 0 ? 1 : 0);

/** wrap(receipt, text) → the file a visitor takes away: the engine's receipt, and the pasted source when there was one, so one file can be checked again */
export function wrap(receipt, text) { return typeof text === 'string' ? { format: FORMAT, receipt, text } : { format: FORMAT, receipt }; }

/** unwrap(file) → { receipt, text }: a file made by wrap, or the engine's bare receipt; text is null when the file carries no source */
export function unwrap(file) {
  const o = obj(file);
  return o.format === FORMAT ? { receipt: o.receipt, text: typeof o.text === 'string' ? o.text : null } : { receipt: o, text: null };
}

/** recheck(receipt, docs, engine) → the three checks an auditor makes: the chain is whole; every cited line reads back from this source; a fresh run gives the same record, byte for byte. `here` says whether the receipt names the engine given (the one running now) */
export function recheck(receipt, docs, engine) {
  const whole = verifyReceipt(receipt);
  if (!whole.ok) return { ok: false, step: 'chain', why: whole.why };
  const bundle = bundleOf(docs), against = verifyAgainst(receipt, bundle);
  if (!against.ok) return { ok: false, step: 'source', why: against.bad[0].why };
  const brief = receipt.protocol.brief, again = reviewBundle(bundle, brief);
  if (!again.ok) return { ok: false, step: 'rerun', why: again.why };          // a whole chain around a brief the engine will not run
  const fresh = makeReceipt({ bundle, protocol: brief, findings: again.findings, engine: receipt.engine });
  if (!sameMachine(receipt, fresh)) return { ok: false, step: 'rerun', why: 'a fresh run of the same engine on the same source gives a different record' };
  return { ok: true, entries: whole.entries, cites: against.checked, here: receipt.engine.kernels === obj(engine).kernels };
}

/** engineOf(manifest) → { kernels }: the first 32 hex of the SHA-256 of the engine's file hashes, exactly as Sovereign Law's console names the engine in its receipts */
export function engineOf(manifest) {
  const m = obj(manifest);
  return { kernels: hex(sha256(te.encode(JSON.stringify(m.files || m)))).slice(0, 32) };
}

export default { FORMAT, MATTER, SOURCE_NAME, MAX_CLAIMS, MAX_LETTERS, claimsOf, briefOf, sourceDocs, check, faceOf, wrap, unwrap, recheck, engineOf };
