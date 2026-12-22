// protocol.mjs — the review brief: what the matter is about and what the reviewing team is looking for, written down once, hashed, and carried in every receipt so a court can
// see the exact instructions a review was run under. It names the matter's identifiers (the vessel, the contract number, the parties: a document is about the matter only if
// one appears), the issues and the words that mark each, the language of the key documents, our side and our lawyers (to tell privileged advice from an ordinary email),
// and the privilege library. The libraries ship with sensible defaults a team extends; nothing here is learned or tuned from a bundle.
//   normalize(p)  → { ok, protocol, problems }   the brief with its defaults filled in, its lists cleaned and capped; problems are listed, never thrown
//   hashOf(p)     → the SHA-256 of the normalized brief in canonical form
//   canonical(x)  → the JSON of x with every object's keys in order: the same value is the same bytes anywhere
//   DEFAULT_PRIVILEGE, DEFAULT_CUES
// Pure and total: hostile input never throws.
import { sha256, hex } from '../vendor/light/sha256.mjs';

export const FORMAT = 'defensible-protocol/1';
export const LIMITS = { issues: 40, keys: 40, terms: 400, text: 160 };
const te = new TextEncoder();

export const DEFAULT_PRIVILEGE = {
  labels: ['privileged and confidential', 'legally privileged', 'legal professional privilege', 'litigation privilege', 'legal advice privilege', 'subject to legal privilege', 'attorney client', 'prepared for the purpose of litigation', 'in contemplation of litigation'],
  advice: ['legal advice', 'we advise', 'i advise', 'our advice', 'my advice', 'in our opinion', 'in my opinion', 'prospects of success', 'merits of the claim', 'strength of the claim', 'legal position', 'advice on liability', 'counsel advises', 'counsel has advised', 'counsels opinion', 'opinion of counsel', 'we recommend that you', 'duty of disclosure', 'disclosure obligations'],
};
export const DEFAULT_CUES = ['we knew', 'i knew', 'we were aware', 'i was aware', 'was already aware', 'aware of the problem', 'known defect', 'known issue', 'knew about', 'did not tell', 'didnt tell', 'do not tell', 'dont tell', 'tell nobody', 'dont mention', 'not to mention', 'keep this between us', 'between ourselves', 'off the record', 'do not put this in writing', 'do not forward', 'dont forward', 'not to be shared',
  'delete this', 'delete the email', 'wipe', 'wiped', 'purge', 'scrub', 'get rid of', 'dispose of', 'shred', 'tamper', 'backdate', 'back date', 'cover up', 'cover-up', 'conceal', 'concealed', 'hide the', 'leave it out', 'leave out of', 'omit from the report', 'paper over', 'play down', 'downplay', 'misrepresent', 'falsify', 'falsified', 'fabricate', 'fabricated', 'fudge',
  'mislead', 'misled', 'not disclosed', 'withhold', 'ignore the warning', 'ignored the warning', 'signed off despite', 'should never have', 'no one needs to know', 'before they find out', 'before they notice', 'quietly', 'we cannot admit', 'invoiced twice', 'duplicate invoice', 'double invoiced', 'my fault', 'my mistake', 'our mistake', 'we were wrong', 'indefensible'];

const clean = (x) => { try { return String(x == null ? '' : x).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, LIMITS.text); } catch { return ''; } };
const list = (x, cap = LIMITS.terms) => {
  if (!Array.isArray(x)) return [];
  const seen = new Set(), out = [];
  for (const v of x) { const s = clean(v); const k = s.toLowerCase(); if (s !== '' && !seen.has(k)) { seen.add(k); out.push(s); if (out.length >= cap) break; } }
  return out;
};
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});

/** canonical(x) → JSON with every object's keys in sorted order */
export function canonical(x) {
  if (Array.isArray(x)) return `[${x.map(canonical).join(',')}]`;
  if (x && typeof x === 'object') return `{${Object.keys(x).sort().filter((k) => x[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonical(x[k])}`).join(',')}}`;
  return JSON.stringify(x === undefined ? null : x);
}

/** normalize(p) → { ok, protocol, problems }: ok is false when the brief cannot find the matter at all (no identifiers) or holds no issue */
export function normalize(p) {
  const r = obj(p), problems = [];
  const us = obj(r.ourSide), co = obj(r.counsel), en = obj(r.entities), pv = obj(r.privilege);
  const issues = (Array.isArray(r.issues) ? r.issues : []).slice(0, LIMITS.issues).map((it, i) => {
    const o = obj(it);
    return { id: clean(o.id) || `I${i + 1}`, name: clean(o.name) || `Issue ${i + 1}`, anchors: list(o.anchors), support: list(o.support) };
  }).filter((it) => it.anchors.length > 0);
  const ids = new Set();
  for (const it of issues) { if (ids.has(it.id)) { problems.push(`two issues share the id ${it.id}`); it.id = `${it.id}-${ids.size + 1}`; } ids.add(it.id); }
  const keys = (Array.isArray(r.key) ? r.key : []).slice(0, LIMITS.keys).map((k, i) => { const o = obj(k); return { id: clean(o.id) || `K${i + 1}`, name: clean(o.name) || `Key ${i + 1}`, cues: list(o.cues), near: list(o.near) }; });
  const protocol = {
    format: FORMAT,
    matter: clean(r.matter) || 'Untitled matter',
    ourSide: { name: clean(us.name), domains: list(us.domains).map((d) => d.toLowerCase()), people: list(us.people) },
    counsel: { firms: list(co.firms), domains: list(co.domains).map((d) => d.toLowerCase()), people: list(co.people) },
    entities: list(en.strong || r.entities),
    issues,
    key: keys,
    noDefaultCues: r.noDefaultCues === true,
    cues: list([...(r.noDefaultCues === true ? [] : DEFAULT_CUES), ...list(r.cues)]),
    privilege: { replaceDefaults: pv.replaceDefaults === true, labels: list([...(pv.replaceDefaults === true ? [] : DEFAULT_PRIVILEGE.labels), ...list(pv.labels)]), advice: list([...(pv.replaceDefaults === true ? [] : DEFAULT_PRIVILEGE.advice), ...list(pv.advice)]) },
  };
  if (protocol.entities.length === 0) problems.push('the brief names no identifier of the matter (a vessel, a contract number, a party): nothing can be about the matter');
  if (issues.length === 0) problems.push('the brief holds no issue with a term to look for');
  return { ok: protocol.entities.length > 0 && issues.length > 0, protocol, problems };
}

/** hashNormalized(np) → the SHA-256 (hex) of a brief that has been through normalize, in canonical form; hashOf(p) → the same for any brief, normalized first */
export const hashNormalized = (np) => hex(sha256(te.encode(canonical(np))));
export function hashOf(p) { return hashNormalized(normalize(p).protocol); }

export default { FORMAT, LIMITS, DEFAULT_PRIVILEGE, DEFAULT_CUES, canonical, normalize, hashNormalized, hashOf };
