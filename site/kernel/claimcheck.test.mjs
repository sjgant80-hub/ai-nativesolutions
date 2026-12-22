// site/kernel/claimcheck.test.mjs — the front door's checker, held to what it says it is: an adapter over Sovereign
// Law's own engine. Every expectation here is run through the real vendored engine, never a stand-in.
//   node --test site/kernel/claimcheck.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import C from './claimcheck.mjs';
import { normalize, LIMITS } from '../../vendor/sovereign-law/kernels/defensible/src/protocol.mjs';
import { readDoc, buildBundle } from '../../vendor/sovereign-law/kernels/defensible/src/read.mjs';
import { reviewBundle } from '../../vendor/sovereign-law/kernels/defensible/src/review.mjs';
import { makeReceipt, verifyReceipt, verifyAgainst } from '../../vendor/sovereign-law/kernels/defensible/src/receipt.mjs';

const te = new TextEncoder();
const KERNEL = new URL('../../vendor/sovereign-law/kernels/defensible/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('VENDOR-HASHES.json', KERNEL), 'utf8'));
const ENGINE = C.engineOf(manifest);
const run = (source, claims, more = []) => C.check({ claims: claims.join('\n'), docs: [...C.sourceDocs(source), ...more], engine: ENGINE });
const one = (r, n) => r.claims.find((c) => c.n === n);
const at = (x) => `${x.name} p${x.page}:${x.from}-${x.to}${x.neg ? ' after-not' : ''}`;

// the example the front door opens with
const LEASE = 'Example lease, clause 4.\nThe tenant must give two months\' notice in writing.\nThe landlord is not liable for damage caused by the tenant.\nRent is due on the first day of each month.';
const LEASE_CLAIMS = ['the tenant must give two months\' notice', 'the landlord is liable for damage', 'liable for damage caused by the tenant'];

test('the engine under the adapter is the one its manifest names: every file, byte for byte', () => {
  assert.equal(manifest.count, 25);
  assert.equal(Object.keys(manifest.files).length, 25);
  for (const [f, want] of Object.entries(manifest.files)) assert.equal(createHash('sha256').update(readFileSync(new URL(f, KERNEL))).digest('hex'), want, f + ' is not the file the manifest names');
});

test('engineOf names the engine as Sovereign Law\'s console does: the first 32 hex of the SHA-256 of its file hashes', () => {
  const want = createHash('sha256').update(JSON.stringify(manifest.files), 'utf8').digest('hex').slice(0, 32);
  assert.deepEqual(ENGINE, { kernels: want });
  assert.match(ENGINE.kernels, /^[0-9a-f]{32}$/);
  // a manifest that is only the hashes names the same engine; anything else still gives a name, and never throws
  assert.deepEqual(C.engineOf(manifest.files), ENGINE);
  assert.notDeepEqual(C.engineOf({ files: { ...manifest.files, extra: 'x' } }), ENGINE);
  for (const junk of [null, undefined, 5, 'x', [], {}]) assert.match(C.engineOf(junk).kernels, /^[0-9a-f]{32}$/);
  assert.deepEqual(C.engineOf(null), C.engineOf({}));
});

test('claimsOf: one claim for each line that holds anything, cleaned as the engine cleans a term', () => {
  assert.deepEqual(C.claimsOf(' one   two \r\n\r\n\tthree\rfour\n'), [{ n: 1, text: 'one two', state: 'ready' }, { n: 2, text: 'three', state: 'ready' }, { n: 3, text: 'four', state: 'ready' }]);
  assert.deepEqual(C.claimsOf('a\u0000b\u001fc'), [{ n: 1, text: 'a b c', state: 'ready' }]);
  assert.deepEqual(C.claimsOf(''), []); assert.deepEqual(C.claimsOf('\n \n\t\n'), []);
  for (const junk of [null, undefined, 5, {}, ['a']]) assert.deepEqual(C.claimsOf(junk), []);
});

test('claimsOf: a claim over the engine\'s limit is refused whole, never cut; one with no letter or digit has nothing to look for', () => {
  assert.equal(C.MAX_LETTERS, LIMITS.text); assert.equal(C.MAX_LETTERS, 160);
  assert.equal(C.claimsOf('z'.repeat(160))[0].state, 'ready');
  assert.equal(C.claimsOf('z'.repeat(161))[0].state, 'long');
  assert.equal(C.claimsOf('z'.repeat(161))[0].text.length, 161);
  for (const t of ['???', '— … —', '条項', 'Привет', '£ % $']) assert.equal(C.claimsOf(t)[0].state, 'empty', t);
  for (const t of ['a', '7', 'café', 'don\'t', '£500']) assert.equal(C.claimsOf(t)[0].state, 'ready', t);
});

test('claimsOf: the engine takes forty issues in one brief; the forty-first claim waits, and a claim that is not ready uses up no place', () => {
  assert.equal(C.MAX_CLAIMS, LIMITS.issues); assert.equal(C.MAX_CLAIMS, 40);
  const forty = Array.from({ length: 40 }, (_, i) => 'claim ' + (i + 1));
  assert.ok(C.claimsOf(forty.join('\n')).every((c) => c.state === 'ready'));
  const more = C.claimsOf(['???', 'z'.repeat(161), ...forty, 'one more', 'and another'].join('\n'));
  assert.deepEqual(more.map((c) => c.state), ['empty', 'long', ...forty.map(() => 'ready'), 'over', 'over']);
  assert.deepEqual(more.map((c) => c.n), more.map((_, i) => i + 1));
});

test('briefOf: each ready claim is one issue whose only term is the claim; the engine keeps every one as sent and adds no term of its own', () => {
  const claims = C.claimsOf(['The Tenant  must give notice', '???', 'z'.repeat(161), 'RENT is due'].join('\n'));
  const brief = C.briefOf(claims);
  assert.deepEqual(brief, {
    matter: 'Claim check', entities: ['The Tenant must give notice', 'RENT is due'],
    issues: [{ id: 'C1', name: 'Claim 1', anchors: ['The Tenant must give notice'] }, { id: 'C4', name: 'Claim 4', anchors: ['RENT is due'] }],
    noDefaultCues: true, privilege: { replaceDefaults: true },
  });
  const n = normalize(brief);
  assert.equal(n.ok, true); assert.deepEqual(n.problems, []);
  assert.deepEqual(n.protocol.issues.map((x) => [x.id, x.anchors]), [['C1', ['The Tenant must give notice']], ['C4', ['RENT is due']]]);
  assert.deepEqual(n.protocol.entities, brief.entities);
  // no default term rides along: the engine looks for the visitor's words and nothing else
  assert.deepEqual(n.protocol.cues, []); assert.deepEqual(n.protocol.privilege.labels, []); assert.deepEqual(n.protocol.privilege.advice, []);
  assert.deepEqual(n.protocol.key, []); assert.deepEqual(n.protocol.counsel, { firms: [], domains: [], people: [] });
  // a claim at the limit goes through whole, and nasty ones come out of the engine exactly as they went in
  const nasty = C.claimsOf(['z'.repeat(160), 'tab\there', '  padded  ', 'ünïcödé and “quotes”'].join('\n'));
  assert.deepEqual(normalize(C.briefOf(nasty)).protocol.issues.map((x) => x.anchors[0]), nasty.map((c) => c.text));
  assert.deepEqual(C.briefOf([]).issues, []);
});

test('check: the example the front door opens with: a line cited, a claim refused, and a half-quote the source denies', () => {
  const r = run(LEASE, LEASE_CLAIMS);
  assert.equal(r.ok, true);
  assert.deepEqual(r.claims.map((c) => c.verdict), ['supported', 'refused', 'negated']);
  assert.deepEqual(one(r, 1).cites, [{ name: 'pasted-source.txt', page: 1, from: 2, to: 2, text: 'The tenant must give two months\' notice in writing.', neg: false }]);
  assert.deepEqual(one(r, 2).cites, []);
  assert.deepEqual(one(r, 3).cites, [{ name: 'pasted-source.txt', page: 1, from: 3, to: 3, text: 'The landlord is not liable for damage caused by the tenant.', neg: true }]);
  assert.deepEqual(r.tally, { supported: 1, negated: 1, refused: 1, unread: 0, long: 0, empty: 0, over: 0 });
  assert.deepEqual(r.unread, []);
  assert.equal(r.source.docs, 1); assert.equal(r.source.pages, 1); assert.equal(r.source.lines, 4); assert.match(r.source.hash, /^[0-9a-f]{64}$/);
  assert.equal(C.faceOf(r.tally), 3);
  // every line it shows is the source's own words, at the address it gives
  const lines = LEASE.split('\n');
  for (const c of r.claims) for (const x of c.cites) assert.equal(x.text, lines.slice(x.from - 1, x.to).join(' '));
});

test('check: the receipt is the engine\'s own, names the engine, holds each claim, and re-runs to the same bytes', () => {
  const r = run(LEASE, LEASE_CLAIMS), rec = r.receipt;
  assert.equal(rec.format, 'defensible-receipt/1');
  assert.deepEqual(rec.engine, { name: 'defensible', version: 1, kernels: ENGINE.kernels });
  assert.deepEqual(verifyReceipt(rec), { ok: true, entries: 2 });
  const bundle = buildBundle([readDoc('pasted-source.txt', te.encode(LEASE))]);
  assert.equal(rec.bundle.hash, bundle.hash); assert.equal(rec.bundle.hash, r.source.hash);
  assert.deepEqual(verifyAgainst(rec, bundle), { ok: true, checked: 3, bad: [] });
  assert.deepEqual(rec.protocol.brief.issues.map((x) => [x.id, x.anchors[0]]), LEASE_CLAIMS.map((c, i) => ['C' + (i + 1), c]));
  assert.deepEqual(rec.entries[0].issues, ['C1', 'C3']);                 // the two it could cite; the refused claim is in the brief and in no citation
  assert.equal(JSON.stringify(run(LEASE, LEASE_CLAIMS).receipt), JSON.stringify(rec));
  // the same review, asked of the engine directly, is the review in the receipt
  const direct = reviewBundle(bundle, C.briefOf(C.claimsOf(LEASE_CLAIMS.join('\n'))));
  assert.equal(JSON.stringify(makeReceipt({ bundle, protocol: C.briefOf(C.claimsOf(LEASE_CLAIMS.join('\n'))), findings: direct.findings, engine: ENGINE })), JSON.stringify(rec));
});

test('check: with no source, or no claim it can look for, it says which and checks nothing', () => {
  assert.deepEqual(C.check({ claims: 'a claim', docs: C.sourceDocs('') }), { ok: false, why: 'no-source', claims: [{ n: 1, text: 'a claim', state: 'ready' }] });
  assert.equal(C.check({ claims: 'a claim', docs: C.sourceDocs('  \n\t\n ') }).why, 'no-source');
  assert.equal(C.check({ claims: 'a claim', docs: [] }).why, 'no-source');
  assert.equal(C.check({ claims: 'a claim' }).why, 'no-source');
  assert.equal(C.check({ claims: 'a claim', docs: 'not a list' }).why, 'no-source');
  assert.deepEqual(C.check({ claims: '', docs: C.sourceDocs('some text') }), { ok: false, why: 'no-claim', claims: [] });
  const none = C.check({ claims: '???\n' + 'z'.repeat(161), docs: C.sourceDocs('some text') });
  assert.equal(none.ok, false); assert.equal(none.why, 'no-claim'); assert.deepEqual(none.claims.map((c) => c.state), ['empty', 'long']);
  for (const junk of [null, undefined, 5, 'x', []]) assert.deepEqual(C.check(junk), { ok: false, why: 'no-source', claims: [] });
});

test('check: what is not a file is not read; a real file beside it still is', () => {
  assert.equal(C.check({ claims: 'a', docs: [null, 'x', 5, undefined] }).why, 'no-source');
  const r = C.check({ claims: 'the cat sat', docs: [null, 'x', { name: 'note.txt', bytes: te.encode('the cat sat') }, 7], engine: ENGINE });
  assert.equal(r.ok, true); assert.equal(r.source.docs, 1);
  assert.deepEqual(one(r, 1).cites.map(at), ['note.txt p1:1-1']);
});

test('check: a claim that is not ready is listed with its reason, cited nowhere, and left out of the brief', () => {
  const r = run('the cat sat on the mat', ['???', 'the cat sat', 'z'.repeat(161)]);
  assert.deepEqual(r.claims.map((c) => [c.n, c.state, c.verdict, c.cites.length]), [[1, 'empty', 'empty', 0], [2, 'ready', 'supported', 1], [3, 'long', 'long', 0]]);
  assert.deepEqual(r.tally, { supported: 1, negated: 0, refused: 0, unread: 0, long: 1, empty: 1, over: 0 });
  assert.deepEqual(r.receipt.protocol.brief.issues.map((x) => x.id), ['C2']);
  const many = run('claim 41 is here', [...Array.from({ length: 40 }, (_, i) => 'nothing ' + i), 'claim 41 is here']);
  assert.equal(one(many, 41).verdict, 'over'); assert.equal(many.tally.over, 1); assert.equal(many.tally.refused, 40);
});

test('check: found twice, both lines are shown; found in a second file, the line names that file', () => {
  const twice = run('red kite\nblue sky\nred kite again', ['red kite']);
  assert.deepEqual(one(twice, 1).cites.map(at), ['pasted-source.txt p1:1-1', 'pasted-source.txt p1:3-3']);
  assert.equal(one(twice, 1).verdict, 'supported');
  const two = run('first file says apples', ['says pears', 'says apples', 'says plums'], [{ name: 'b.txt', bytes: te.encode('second file says pears') }]);
  assert.deepEqual(two.claims.map((c) => [c.verdict, c.cites.map(at)]), [['supported', ['b.txt p1:1-1']], ['supported', ['pasted-source.txt p1:1-1']], ['refused', []]]);
  assert.equal(two.source.docs, 2); assert.equal(C.faceOf(two.tally), 3);
});

test('check: the engine\'s negation mark is read for the cited line itself, by claim, page and both ends of the line span', () => {
  // by claim: two claims on one line, one after a "not" and one not
  const a = run('It is not alpha beta; gamma delta is fine.', ['alpha beta', 'gamma delta']);
  assert.deepEqual(a.claims.map((c) => [c.verdict, c.cites.map(at)]), [['negated', ['pasted-source.txt p1:1-1 after-not']], ['supported', ['pasted-source.txt p1:1-1']]]);
  assert.equal(C.faceOf(a.tally), 2);
  // by page: the same line number on two pages
  const b = run('It is not alpha beta.\fIt is alpha beta.', ['alpha beta']);
  assert.deepEqual(one(b, 1).cites.map(at), ['pasted-source.txt p1:1-1 after-not', 'pasted-source.txt p2:1-1']);
  assert.equal(one(b, 1).verdict, 'supported'); assert.equal(b.source.pages, 2);
  // by where the span starts: two spans that end on the same line
  const c = run('we say not alpha\nbeta here and alpha beta again', ['alpha beta']);
  assert.deepEqual(one(c, 1).cites.map(at), ['pasted-source.txt p1:1-2 after-not', 'pasted-source.txt p1:2-2']);
  assert.equal(one(c, 1).cites[0].text, 'we say not alpha beta here and alpha beta again');
  // by where the span ends: two spans that start on the same line
  const d = run('alpha beta gamma is good but not alpha beta\ngamma here', ['alpha beta gamma']);
  assert.deepEqual(one(d, 1).cites.map(at), ['pasted-source.txt p1:1-1', 'pasted-source.txt p1:1-2 after-not']);
  // a claim is negated only when every line shown for it is; one plain line supports it
  for (const r of [b, c, d]) { assert.equal(one(r, 1).verdict, 'supported'); assert.equal(C.faceOf(r.tally), 1); }
  const all = run('It is not alpha beta.\nNobody said never alpha beta.', ['alpha beta']);
  assert.deepEqual(one(all, 1).cites.map((x) => x.neg), [true, true]); assert.equal(one(all, 1).verdict, 'negated');
});

test('check: where part of the source could not be read, a claim it did not find is "cannot tell", never "the source does not say it"', () => {
  const scan = { name: 'scan.docx', bytes: te.encode('whatever is in here') };
  const r = run('the cat sat', ['the cat sat', 'the dog ran'], [scan]);
  assert.deepEqual(r.claims.map((c) => c.verdict), ['supported', 'unread']);
  assert.deepEqual(r.unread, [{ name: 'scan.docx', page: 0 }]);
  assert.equal(r.tally.unread, 1); assert.equal(r.tally.refused, 0); assert.equal(C.faceOf(r.tally), 2);
  // nothing but a file it cannot read: it is still a source, and every claim is "cannot tell"
  const only = C.check({ claims: 'the dog ran', docs: [scan], engine: ENGINE });
  assert.equal(only.ok, true); assert.equal(only.source.lines, 0);
  assert.deepEqual(only.claims.map((c) => c.verdict), ['unread']);
  // the same claim against a source read whole is refused
  assert.deepEqual(run('the cat sat', ['the dog ran']).claims.map((c) => c.verdict), ['refused']);
});

test('check: the engine reads letters and digits, folds case and word endings, and asks for the words in order', () => {
  const src = 'Payment is DUE within 30 days of the invoice.\nThe supplier delayed the works.';
  const r = run(src, ['payment is due within 30 days', 'payment is due within thirty days', 'the supplier delays the work', 'due payment is', 'within 30 days, of the invoice']);
  assert.deepEqual(r.claims.map((c) => c.verdict), ['supported', 'refused', 'supported', 'refused', 'supported']);
});

test('faceOf: red for a claim refused, gold for a line to read, green only when every claim is supported, dark for nothing checked', () => {
  const t = (o) => ({ supported: 0, negated: 0, refused: 0, unread: 0, long: 0, empty: 0, over: 0, ...o });
  assert.equal(C.faceOf(t({})), 0);
  assert.equal(C.faceOf(t({ long: 3, empty: 2, over: 1 })), 0);
  assert.equal(C.faceOf(t({ supported: 1 })), 1);
  assert.equal(C.faceOf(t({ supported: 5, negated: 1 })), 2);
  assert.equal(C.faceOf(t({ negated: 1 })), 2);
  assert.equal(C.faceOf(t({ supported: 5, unread: 1 })), 2);
  assert.equal(C.faceOf(t({ unread: 1 })), 2);
  assert.equal(C.faceOf(t({ supported: 5, negated: 1, unread: 1, refused: 1 })), 3);
  assert.equal(C.faceOf(t({ refused: 1 })), 3);
});

test('wrap and unwrap: the file a visitor takes away carries the receipt, and the pasted source when there was one', () => {
  const rec = run(LEASE, LEASE_CLAIMS).receipt;
  assert.deepEqual(C.wrap(rec, LEASE), { format: 'claim-check/1', receipt: rec, text: LEASE });
  assert.deepEqual(C.wrap(rec, ''), { format: 'claim-check/1', receipt: rec, text: '' });
  assert.deepEqual(C.wrap(rec), { format: 'claim-check/1', receipt: rec });
  assert.deepEqual(C.wrap(rec, null), { format: 'claim-check/1', receipt: rec });
  assert.deepEqual(C.unwrap(C.wrap(rec, LEASE)), { receipt: rec, text: LEASE });
  assert.deepEqual(C.unwrap(C.wrap(rec)), { receipt: rec, text: null });
  assert.deepEqual(C.unwrap({ format: 'claim-check/1', receipt: rec, text: 5 }), { receipt: rec, text: null });
  assert.deepEqual(C.unwrap(rec), { receipt: rec, text: null });                      // the engine's bare receipt is taken as it is
  assert.deepEqual(C.unwrap({ format: 'something-else/1', receipt: rec, text: LEASE }), { receipt: { format: 'something-else/1', receipt: rec, text: LEASE }, text: null });
  for (const junk of [null, undefined, 5, 'abc']) assert.deepEqual(C.unwrap(junk), { receipt: {}, text: null });
  // a round trip through a file: the JSON a visitor downloads checks again
  const file = JSON.parse(JSON.stringify(C.wrap(rec, LEASE))), back = C.unwrap(file);
  assert.deepEqual(C.recheck(back.receipt, C.sourceDocs(back.text), ENGINE), { ok: true, entries: 2, cites: 3, here: true });
});

test('recheck: a receipt holds when its chain is whole, every cited line reads back, and a fresh run gives the same record', () => {
  const rec = run(LEASE, LEASE_CLAIMS).receipt;
  assert.deepEqual(C.recheck(rec, C.sourceDocs(LEASE), ENGINE), { ok: true, entries: 2, cites: 3, here: true });
  // with no engine named, or another one, the receipt still holds, and is said not to be this engine's
  assert.deepEqual(C.recheck(rec, C.sourceDocs(LEASE)), { ok: true, entries: 2, cites: 3, here: false });
  assert.equal(C.recheck(rec, C.sourceDocs(LEASE), { kernels: 'another' }).here, false);
  assert.equal(C.recheck(rec, C.sourceDocs(LEASE), null).here, false);
  // one word of one cited line changed: the chain breaks at that entry
  const edited = JSON.parse(JSON.stringify(rec)); edited.entries[0].basis[0].text = edited.entries[0].basis[0].text.replace('two', 'six');
  assert.deepEqual(C.recheck(edited, C.sourceDocs(LEASE)), { ok: false, step: 'chain', why: 'an entry has been changed' });
  // a verdict flipped by hand
  const flipped = JSON.parse(JSON.stringify(rec)); flipped.entries[0].issues = ['C1', 'C2', 'C3'];
  assert.equal(C.recheck(flipped, C.sourceDocs(LEASE)).step, 'chain');
  // the right receipt, held up against another source
  assert.deepEqual(C.recheck(rec, C.sourceDocs(LEASE.replace('two months', 'six months'))), { ok: false, step: 'source', why: 'this is not the bundle the receipt was made from' });
  assert.equal(C.recheck(rec, []).step, 'source'); assert.equal(C.recheck(rec, null).step, 'source');
  // what is not a receipt
  for (const junk of [null, undefined, 5, 'x', {}, [], { format: 'defensible-receipt/1' }]) assert.deepEqual(C.recheck(junk, C.sourceDocs(LEASE)), { ok: false, step: 'chain', why: 'not a receipt' });
});

test('recheck: a forged receipt with a whole chain is caught by running it again', () => {
  const bundle = buildBundle([readDoc('pasted-source.txt', te.encode(LEASE))]);
  const brief = C.briefOf(C.claimsOf(LEASE_CLAIMS.join('\n')));
  // a liar's findings: the review of a claim the source does not hold, chained up under the full brief, so the
  // receipt says nothing was found. Every hash in it is right, and no cited line is wrong, for it cites none
  const lie = reviewBundle(bundle, C.briefOf(C.claimsOf('the landlord is liable for damage'))).findings;
  assert.equal(lie[0].call, 'not-relevant');
  const forged = makeReceipt({ bundle, protocol: brief, findings: lie, engine: ENGINE });
  assert.equal(verifyReceipt(forged).ok, true); assert.equal(verifyAgainst(forged, bundle).ok, true);
  assert.deepEqual(C.recheck(forged, C.sourceDocs(LEASE)), { ok: false, step: 'rerun', why: 'a fresh run of the same engine on the same source gives a different record' });
  // a whole chain around a brief the engine will not run at all
  const empty = makeReceipt({ bundle, protocol: { matter: 'nothing to look for' }, findings: lie, engine: ENGINE });
  assert.equal(verifyReceipt(empty).ok, true); assert.equal(verifyAgainst(empty, bundle).ok, true);
  const out = C.recheck(empty, C.sourceDocs(LEASE));
  assert.equal(out.ok, false); assert.equal(out.step, 'rerun'); assert.match(out.why, /the brief holds no issue with a term to look for/);
  // a receipt made by another engine, honest in every line, does not re-run as this one
  const other = makeReceipt({ bundle, protocol: brief, findings: reviewBundle(bundle, brief).findings, engine: { kernels: 'some-other-engine' } });
  assert.deepEqual(C.recheck(other, C.sourceDocs(LEASE), ENGINE), { ok: true, entries: 2, cites: 3, here: false });   // the record is the same; it is said not to name this engine
  assert.notEqual(other.head, run(LEASE, LEASE_CLAIMS).receipt.head);                              // and so its chain is not this engine's chain
});

test('sourceDocs: a pasted source is one file with a fixed name, so the same words give the same receipt anywhere', () => {
  const d = C.sourceDocs('héllo\nworld');
  assert.equal(d.length, 1); assert.equal(d[0].name, 'pasted-source.txt'); assert.equal(C.SOURCE_NAME, 'pasted-source.txt');
  assert.deepEqual([...d[0].bytes], [...te.encode('héllo\nworld')]);
  for (const junk of [null, undefined, 5, {}]) assert.deepEqual([...C.sourceDocs(junk)[0].bytes], []);
});

test('nothing here throws, whatever it is handed', () => {
  let seed = 20261222;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const pool = [null, undefined, 0, -1, 1e21, NaN, '', 'x', '???', '\u0000\f\r\n', 'not alpha beta', [], {}, [null], { name: 5, bytes: 'x' }, { name: 'a.pdf', bytes: te.encode('%PDF-1.4 broken') }, { name: 'a.txt', bytes: te.encode('alpha beta') }, { format: 'claim-check/1' }, { format: 'defensible-receipt/1', entries: [], signoffs: [] }, () => 1, Symbol.iterator];
  const pick = () => pool[Math.floor(rnd() * pool.length)];
  for (let k = 0; k < 600; k++) {
    const a = pick(), b = pick(), c = pick();
    assert.doesNotThrow(() => { C.claimsOf(a); C.sourceDocs(a); C.engineOf(a); C.unwrap(a); C.wrap(a, b); });
    assert.doesNotThrow(() => C.check({ claims: a, docs: [b, c], engine: a }));
    assert.doesNotThrow(() => C.check(a));
    assert.doesNotThrow(() => C.recheck(a, [b, c]));
    assert.doesNotThrow(() => C.recheck(a, b));
  }
  // long input: forty claims against a long source
  const big = Array.from({ length: 4000 }, (_, i) => 'line ' + i + ' of the long source says item ' + (i * 7)).join('\n');
  const r = run(big, Array.from({ length: 60 }, (_, i) => 'says item ' + (i * 7)));
  assert.equal(r.ok, true); assert.equal(r.tally.supported, 40); assert.equal(r.tally.over, 20); assert.equal(r.source.pages, 80);
});
