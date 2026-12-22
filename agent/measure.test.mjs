// ai-nativesolutions · agent/measure.test.mjs — the figures both faces print: read from the records, refused when they
// do not add up, and never thrown on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { measure, CHECKER, ENGINE_AT } from './measure.mjs';
import { records, numbers } from '../scripts/records.mjs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const ID = 'ab'.repeat(16), COMMIT = 'c0'.repeat(20);
const copy = (x) => JSON.parse(JSON.stringify(x));
// one small set of records in which everything is published and adds up
const good = () => ({
  engine: { files: { 'a.mjs': 'h1', 'b.mjs': 'h2' }, count: 2, pinned: { [ENGINE_AT + 'a.mjs']: 'h1', [ENGINE_AT + 'b.mjs']: 'h2' }, rules: { 'a.mjs': 'h1', 'b.mjs': 'h2' }, id: ID, commit: COMMIT },
  law: { pub: { run: true }, run: { at: '2026-12-22', sample: { docs: 54, citations: 70, invented: 0, by: { 'For a person': 7 } }, s3: { reds: [{ text: 'first red' }, { text: 'second red' }, { text: '' }, { id: 'x' }, 'junk', null] } } },
  rules: { live: true, pub: { run: true }, regimes: { sets: ['a', 'b', 'c'] }, run: { at: '2026-12-21', sample: { by: { total: 20, evidenced: 12, refused: 5, toAPerson: 3 } }, s4: { standards: 3 }, s5: { hard: { planted: 4, found: 1 } } } },
  box: { pub: { run: true }, run: { summary: { b2: { tampers: 1720, caught: 1719 }, b5: { approved: 3, generated: 30, harmlessBlamed: 5, harmlessTested: 21 } } } },
  revert: { pub: { parts: ['c1', 'e1'] }, run: { people: [{ erased: true, proved: true }, { erased: true, proved: false }, { erased: false, proved: true }, { erased: true, proved: true }] } },
  receipt: { probes: 16, vsBase: { node: 9, base: 4 }, vsBigger: { node: 9, other: 11 } },
  gate: { kernels: [{ file: 'site/kernel/other.mjs', killed: 10, total: 12 }, { file: CHECKER, killed: 41, total: 41 }, 'junk'] },
  small: { builds: [
    { repo: 'the-climb', name: 'The Climb', live: 'https://x.example/climb/', headline: { was: '36.5%', now: '70.8%', of: 1096, label: 'right' }, claims: { n: 8, pass: 7, failed: [{ id: 'C8', name: 'Squares' }, 'junk'] }, extra: [] },
    { repo: 'the-seed', name: 'The Seed', live: 'https://x.example/seed/', headline: null, claims: { n: 6, pass: 6, failed: [] }, extra: [{ value: '22', after: '0', of: 24, label: 'made up' }, { value: '3', of: 'five', label: 'cells' }, 7] },
    { repo: 'bare', name: 'Bare' }, 'junk',
  ] },
  estate: { builds: 1615, publicRepos: 1784, counted: '2026-11-22', how: 'counted' },
  pins: { files: 80 },
  live: { 'the-climb': true, 'the-seed': false, 'bare': 'yes', 'x': 1 },
});
const m = (change) => { const r = good(); if (change) change(r); return measure(r); };
const only = (change) => m(change).problems;

test('the real records add up, and give the figures the front door prints', () => {
  const real = numbers(ROOT);
  assert.deepEqual(real.problems, []);
  const n = real.n, r = records(ROOT);
  assert.equal(n.engine.files, 25); assert.equal(n.engine.count, 25);
  assert.match(n.engine.id, /^[0-9a-f]{32}$/); assert.equal(n.engine.short, n.engine.id.slice(0, 12));
  assert.equal(n.engine.commit, r.engine.commit);
  assert.equal(n.law.quotes, r.law.run.sample.citations); assert.equal(n.law.docs, r.law.run.sample.docs);
  assert.equal(n.rules.duties, r.rules.run.sample.by.total);
  assert.equal(n.box.tampers, r.box.run.summary.b2.tampers);
  assert.equal(n.revert.people, r.revert.run.people.length);
  assert.equal(n.gate.total, r.gate.kernels.reduce((a, k) => a + k.total, 0));
  assert.equal(n.small.length, r.small.builds.length);
  assert.equal(n.pins.files, 80);
  assert.ok(n.estate.builds > 1000 && n.estate.publicRepos >= n.estate.builds);
});

test('each figure is read from its own place in its record', () => {
  const { problems, n } = m();
  assert.deepEqual(problems, []);
  assert.deepEqual(n.engine, { files: 2, count: 2, id: ID, short: ID.slice(0, 12), commit: COMMIT });
  assert.deepEqual(n.law, { on: true, at: '2026-12-22', docs: 54, quotes: 70, invented: 0, toPerson: 7, redCount: 2, redList: ['first red', 'second red'], reds: '“first red”; and “second red”' });
  assert.deepEqual(n.rules, { on: true, at: '2026-12-21', duties: 20, standards: 3, evidenced: 12, refused: 5, toPerson: 3, hard: { planted: 4, found: 1 } });
  assert.deepEqual(n.box, { on: true, tampers: 1720, caught: 1719, b5: { approved: 3, generated: 30, harmlessBlamed: 5, harmlessTested: 21 } });
  assert.deepEqual(n.revert, { on: true, people: 4, gone: 2 });
  assert.deepEqual(n.mint, { probes: 16, node: 9, base: 4, bigger: 11 });
  assert.deepEqual(n.gate, { cores: 2, killed: 51, total: 53, checker: { killed: 41, total: 41 } });
  assert.deepEqual(n.estate, { builds: 1615, publicRepos: 1784, counted: '2026-11-22', how: 'counted' });
  assert.deepEqual(n.pins, { files: 80 });
  assert.deepEqual(n.live, { 'the-climb': true }, 'only a page that answered is open');
  assert.equal(CHECKER, 'site/kernel/claimcheck.mjs'); assert.equal(ENGINE_AT, 'kernels/defensible/');
});

test('the small-AI builds are told in the words of their own record', () => {
  const { n } = m();
  assert.deepEqual(n.small, [
    { id: 'the-climb', name: 'The Climb', url: 'https://x.example/climb/', says: '36.5% → 70.8% of 1,096 right. 7 of its 8 goals passed.', failed: 'C8 (Squares)' },
    { id: 'the-seed', name: 'The Seed', url: 'https://x.example/seed/', says: '22 → 0 of 24 made up. 3 of five cells. 6 of its 6 goals passed.', failed: '' },
    { id: 'bare', name: 'Bare', url: '', says: '', failed: '' },
  ]);
  assert.equal(n.smallReds, 'The Climb: C8 (Squares)');
  assert.equal(m((r) => { r.small.builds[1].claims.failed = [{ id: 'K1', name: 'Better' }, { id: 'K3', name: 'More' }]; }).n.smallReds, 'The Climb: C8 (Squares). The Seed: K1 (Better); K3 (More)');
  assert.equal(m((r) => { r.small.builds[0].claims.failed = []; }).n.smallReds, '', 'no failed goal, no line');
  assert.equal(m((r) => { r.small.builds[0].claims = { n: 8 }; }).n.small[0].says, '36.5% → 70.8% of 1,096 right.', 'goals are told only when both counts are there');
  assert.equal(m((r) => { r.small.builds[0].claims = { n: 8, pass: -1 }; }).n.small[0].says, '36.5% → 70.8% of 1,096 right.');
  assert.deepEqual(m((r) => { r.small = 7; }).n.small, []);
});

test('a product whose newest run is not published gives no figure', () => {
  const law = m((r) => { r.law.pub.run = false; });
  assert.deepEqual(law.problems, []);
  assert.deepEqual(law.n.law, { on: false, at: '2026-12-22', docs: null, quotes: null, invented: null, toPerson: null, redCount: 2, redList: ['first red', 'second red'], reds: '“first red”; and “second red”' }, 'its reds are still its reds');
  assert.equal(m((r) => { r.law.pub.run = 'true'; }).n.law.on, false, 'published means exactly true');
  // Sovereign Compliance is shown only when its page answers AND its run is published
  for (const change of [(r) => { r.rules.live = false; }, (r) => { r.rules.pub.run = false; }, (r) => { r.rules.live = 'true'; }]) {
    const x = m(change);
    assert.deepEqual(x.problems, []);
    assert.deepEqual(x.n.rules, { on: false, at: '2026-12-21', duties: null, standards: null, evidenced: null, refused: null, toPerson: null, hard: null });
  }
  assert.deepEqual(m((r) => { r.box.pub.run = false; }).n.box, { on: false, tampers: null, caught: null, b5: null });
  assert.deepEqual(m((r) => { r.revert.pub.parts = ['c1']; }).n.revert, { on: false, people: null, gone: null });
  assert.deepEqual(m((r) => { r.revert.pub = { parts: 'e1' }; }).n.revert, { on: false, people: null, gone: null }, 'the parts must be a list');
  // a run that is not published may hold anything: it is not read, so it is not a problem
  assert.deepEqual(only((r) => { r.law.pub.run = false; r.law.run.sample = {}; }), []);
  assert.deepEqual(only((r) => { r.rules.pub.run = false; r.rules.run = {}; }), []);
  assert.deepEqual(only((r) => { r.box.pub.run = false; r.box.run = {}; }), []);
  assert.deepEqual(only((r) => { r.revert.pub.parts = []; r.revert.run = {}; }), []);
});

test('a kept red is told only while it is there', () => {
  assert.equal(m((r) => { r.rules.run.s5.hard = { planted: 4, found: 4 }; }).n.rules.hard, null, 'every proof found: no red');
  assert.deepEqual(m((r) => { r.rules.run.s5.hard = { planted: 4, found: 3 }; }).n.rules.hard, { planted: 4, found: 3 });
  assert.equal(m((r) => { r.rules.run.s5.hard = { planted: 4, found: 5 }; }).n.rules.hard, null);
  assert.equal(m((r) => { r.rules.run.s5.hard = { planted: 4, found: -1 }; }).n.rules.hard, null, 'a count is a whole number, not below nought');
  assert.equal(m((r) => { r.rules.run.s5 = {}; }).n.rules.hard, null);
  assert.equal(m((r) => { r.box.run.summary.b5 = { approved: 3, generated: 30, harmlessBlamed: 5 }; }).n.box.b5, null, 'all four counts or none');
  assert.equal(m((r) => { r.box.run.summary.b5.approved = 2.5; }).n.box.b5, null);
  const none = m((r) => { r.law.run.s3 = {}; }).n.law;
  assert.equal(none.redCount, 0); assert.deepEqual(none.redList, []); assert.equal(none.reds, '');
  assert.equal(m((r) => { r.law.run.s3.reds = [{ text: 'one' }]; }).n.law.reds, '“one”');
});

test('the engine must be, file for file, the one Sovereign Law names, here and in Sovereign Compliance', () => {
  const HERE = 'the engine vendored from Sovereign Law is not, file for file, the one its own list names';
  const THERE = 'Sovereign Compliance does not carry, file for file, the engine Sovereign Law carries: both faces say it is the same checker in three places, and that must be rewritten';
  assert.deepEqual(only((r) => { r.engine.files = {}; r.engine.rules = {}; r.engine.count = 0; }), [HERE], 'an engine of no files is no engine');
  assert.deepEqual(only((r) => { r.engine.count = 3; }), [HERE], 'the list must hold as many files as it says');
  assert.deepEqual(only((r) => { r.engine.pinned[ENGINE_AT + 'b.mjs'] = 'other'; }), [HERE], 'a file pinned here with another hash');
  assert.deepEqual(only((r) => { delete r.engine.pinned[ENGINE_AT + 'a.mjs']; }), [HERE], 'a file not pinned here');
  assert.deepEqual(only((r) => { r.engine.pinned = { 'a.mjs': 'h1', 'b.mjs': 'h2' }; }), [HERE], 'pinned under the engine\'s own folder');
  assert.deepEqual(only((r) => { r.engine.rules['b.mjs'] = 'other'; }), [THERE]);
  assert.deepEqual(only((r) => { r.engine.rules['c.mjs'] = 'h3'; }), [THERE], 'one file more is not the same engine');
  assert.deepEqual(only((r) => { delete r.engine.rules['a.mjs']; }), [THERE]);
  assert.deepEqual(only((r) => { r.engine.id = ID.slice(1); }), ['the engine has no name']);
  assert.deepEqual(only((r) => { r.engine.id = ID.toUpperCase(); }), ['the engine has no name']);
  assert.deepEqual(only((r) => { r.engine.id = ID + 'a'; }), ['the engine has no name']);
  assert.deepEqual(only((r) => { r.engine.commit = COMMIT.slice(2); }), ['vendor/SOURCES.json holds no pinned Sovereign Law: run node scripts/vendor-site.mjs --only sovereign-law']);
  assert.deepEqual(only((r) => { r.engine.commit = COMMIT + '0'; }), ['vendor/SOURCES.json holds no pinned Sovereign Law: run node scripts/vendor-site.mjs --only sovereign-law']);
});

test('a published run that does not add up is refused, by name', () => {
  const LAW = 'Sovereign Law\'s published run does not hold the figures the two faces print';
  for (const change of [(r) => { delete r.law.run.sample.docs; }, (r) => { r.law.run.sample.citations = '70'; }, (r) => { r.law.run.sample.invented = -1; }, (r) => { r.law.run.sample.by = {}; }, (r) => { r.law.run.sample.by['For a person'] = 55; }, (r) => { r.law.run.sample.invented = 0.5; }]) assert.deepEqual(only(change), [LAW]);
  assert.deepEqual(only((r) => { r.law.run.sample.by['For a person'] = 54; }), [], 'every paper may go to a person');
  const RULES = 'Sovereign Compliance\'s published run does not hold the figures the two faces print, or they do not add up';
  for (const change of [(r) => { r.rules.run.sample.by.total = 21; }, (r) => { delete r.rules.run.sample.by.refused; }, (r) => { r.rules.run.s4.standards = 4; }, (r) => { r.rules.regimes.sets = ['a', 'b']; }, (r) => { r.rules.run.sample.by.toAPerson = '3'; }, (r) => { r.rules.run.s4 = {}; }]) assert.deepEqual(only(change), [RULES]);
  const BOX = 'the AI Black Box\'s published run does not hold the figures the two faces print';
  for (const change of [(r) => { r.box.run.summary.b2.tampers = 0; r.box.run.summary.b2.caught = 0; }, (r) => { delete r.box.run.summary.b2.caught; }, (r) => { r.box.run.summary.b2.tampers = '720'; }]) assert.deepEqual(only(change), [BOX]);
  assert.deepEqual(only((r) => { r.box.run.summary.b2 = { tampers: 1, caught: 0 }; }), [], 'one change, not caught, is still a count');
  const REVERT = 'Git Revert for AI\'s published erasure run does not hold the figures the two faces print';
  for (const change of [(r) => { r.revert.run.people = []; }, (r) => { r.revert.run.people[1] = null; }, (r) => { r.revert.run.people[0].erased = 'true'; }, (r) => { delete r.revert.run.people[2].proved; }]) assert.deepEqual(only(change), [REVERT]);
  const MINT = 'the mint receipt in facts.json changed: the sentence both faces print about it must be rewritten';
  for (const change of [(r) => { r.receipt.vsBase.base = 9; }, (r) => { r.receipt.vsBigger.other = 9; }, (r) => { delete r.receipt.probes; }, (r) => { r.receipt.vsBigger.node = '9'; }, (r) => { r.receipt.vsBase.base = 10; }, (r) => { r.receipt.vsBigger.other = 8; }, (r) => { r.receipt = null; }]) assert.deepEqual(only(change), [MINT]);
  const SUM = 'site/data/witness.json holds no gate record that adds up: run node scripts/gate-site.mjs <witness.mjs>', OWN = 'site/data/witness.json has no record for the checker: run node scripts/gate-site.mjs <witness.mjs>';
  assert.deepEqual(only((r) => { r.gate.kernels[0].killed = '10'; }), [SUM]);
  assert.deepEqual(only((r) => { delete r.gate.kernels[0].total; }), [SUM]);
  assert.deepEqual(only((r) => { r.gate.kernels.pop(); r.gate.kernels.pop(); }), [OWN]);
  assert.deepEqual(only((r) => { r.gate = {}; }), [SUM, OWN]);
  assert.equal(m((r) => { r.gate.kernels.pop(); r.gate.kernels.pop(); }).n.gate.checker, null);
  const COUNT = 'site/data/estate.json holds no count with its date';
  for (const change of [(r) => { r.estate.builds = '1615'; }, (r) => { delete r.estate.publicRepos; }, (r) => { r.estate.counted = '22 Nov 2026'; }, (r) => { r.estate.counted = 'x2026-11-22'; }, (r) => { r.estate.counted = '2026-11-221'; }]) assert.deepEqual(only(change), [COUNT]);
  assert.deepEqual(only((r) => { r.pins = {}; }), ['vendor/SOURCES.json holds no count of pinned files']);
  // every reason is named, in order, not only the first
  assert.deepEqual(only((r) => { r.engine.id = ''; r.law.run.sample = {}; r.pins = null; }), ['the engine has no name', LAW, 'vendor/SOURCES.json holds no count of pinned files']);
});

test('garbage never throws: it is named, or it is nothing', () => {
  for (const junk of [undefined, null, 7, 'x', [], {}, { law: 7, rules: 'x', box: [], revert: null, receipt: 1, gate: 'g', small: {}, estate: [], pins: 7, live: 'x', engine: 9 }]) {
    const x = measure(junk);
    assert.ok(Array.isArray(x.problems) && x.problems.length > 0);
    assert.ok(x.n !== null && typeof x.n === 'object');
  }
  const toxic = good(); Object.defineProperty(toxic, 'law', { get() { throw new Error('toxic'); } });
  assert.deepEqual(measure(toxic), { problems: ['the records could not be read'], n: {} });
  const deep = good(); deep.small.builds = [{ repo: 7, name: null, live: {}, headline: 'x', claims: 'y', extra: 'z' }];
  assert.deepEqual(measure(deep).n.small, [{ id: '', name: '', url: '', says: '', failed: '' }]);
  const frozen = copy(good());
  assert.deepEqual(measure(frozen).problems, [], 'a copy of the records reads the same');
});
