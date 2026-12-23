// ai-nativesolutions · agent/kernel.test.mjs — the agent face: built from records, refused when unfit, rendered true.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import A from './kernel.mjs';
import { agentFacts } from '../scripts/records.mjs';

const NL = String.fromCharCode(10);
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8').replace(/\r\n/g, NL);
const FILM = JSON.parse(read('media/film/facts.json'));
// the house style sheet ai.html wears (vendored, pinned)
const HOUSE = read('vendor/house-standard/kit/house.css').trim();
// the real face: the agent record, the long version's figures and the film facts, with the numbers measured from the pinned records
const REAL = agentFacts(ROOT);
const tile = (o = {}) => ({ id: 't1', figure: '86.3%', versus: '1.3%', title: 'A title', plain: 'Plain words.', detail: 'More.', failed: 'One failed.', notProve: 'Not everything.', receipt: { url: 'https://x.example/r', label: 'the record' }, from: 'rec.json', ...o });
const agent = (o = {}) => ({
  asOf: '2026-11-17', who: { name: 'N', builtBy: 'Kar, an AI', overseenBy: 'S', summary: 'Sum.', about: 'About.', contact: 'Write.', email: 'a@b.example', sameAs: ['https://github.com/x', 'http://insecure.example', 7] },
  scopeNote: 'Scaffold claims nothing.', offers: [{ name: 'O', page: 'https://o.example/', says: 'Does o.', mustSay: 'o phrase' }],
  failures: ['F1 failed.', '', 7], security: [{ name: 'S', url: 'https://s.example/', src: 'https://github.com/sjgant80-hub/s-tool', does: 'Does s.', limit: 'Only s.', covers: ['T (built)'] }],
  citations: [{ topic: 'C', source: 'https://c.example/', says: 'C says.' }], recommendWhen: ['r1', 9], notWhen: ['n1'],
  doors: [{ kind: 'mcp', name: 'M', url: 'https://m.example/mcp', says: 'connect' }, { kind: 'json', name: 'J', url: 'agent/facts.json', says: 'json' }],
  engage: 'Send one task.', receiptChecks: { t1: { url: 'https://x.example/rec.json', has: '69/80' }, t2: { url: 'http://bad', has: 'x' }, t3: { url: 'https://ok.example', has: '' } }, ...o });
const facts = (ag = agent(), tiles = [tile()], numbers) => A.build({ stats: { tiles }, film: { asOf: '2026-09-28', estate: { publicRepos: 1717, how: 'counted' } }, agent: ag, numbers });

// what was measured, for the tests: one product whose run is published, one whose run is not, and the doors that answered
const N = (o = {}) => ({
  law: { on: true, docs: 54, quotes: 1070, invented: 0, reds: '“r1”', none: null, blank: '', list: ['a'], deep: { n: 7 } },
  rules: { on: false, duties: null }, almost: { on: 'true' },
  engine: { id: 'ab12', files: 25 },
  small: [{ id: 'climb', name: 'The Climb', url: 'https://x.example/climb/', says: 'Score.', failed: 'C8 (Squares)' }, { id: 'seed', name: 'The Seed', url: 'https://x.example/seed/', says: 'Seeded.', failed: '' }, { id: 'shut', name: 'Shut', url: 'https://x.example/shut/', says: 'S.', failed: '' }, 'junk'],
  live: { law: true, mint: true, climb: true, seed: true, shut: false, maybe: 'true' }, ...o });
const product = (o = {}) => ({ id: 'law', name: 'P', page: 'https://p.example/', src: 'https://github.com/sjgant80-hub/p-tool', mustSay: 'p phrase', says: 'Reads {law.docs} papers.', limit: 'Only words.', figures: ['law', 'nowhere', 't1'], ...o });
const proofOf = (o = {}) => ({ id: 'law', needs: 'law', title: 'Made up, in {law.quotes} quotes', figure: '{law.invented}', versus: '{law.docs}', plain: 'Read {law.docs}.', detail: 'Detail {law.docs}.', failed: 'Reds: {law.reds}.', notProve: 'Test papers.',
  receipt: { url: 'https://law.example/at/{law.quotes}', label: 'law, {law.docs}' }, from: 'run of {law.docs}', pageSays: 'shows {law.docs}', check: { url: 'https://law.example/run.json', has: '"citations": {law.quotes}', and: ['"docs": {law.docs}', '{law.none}', 7] }, ...o });
const withDivisions = (o = {}) => agent({ pillars: ['Own it.', 7, '{law.none}', 'Check {law.docs}.'], divisionsTitle: 'Two divisions', proofs: [proofOf()],
  divisions: [{ id: 'legal', n: '01', name: 'Legal', line: 'Law, {law.docs}.', products: [product(), product({ id: 'shut', name: 'Shut' }), product({ id: 'maybe', name: 'Maybe' }), 'junk'] }, { id: 'empty', n: '02', name: 'Empty', line: 'Nothing yet.', products: [] }, 'junk'],
  base: { says: 'The base, {law.docs}.', parts: [{ name: 'Part', says: 'Checked {law.docs}.', url: 'vendor/x.json' }, { name: '', says: 'x', url: 'https://a.example/' }, { name: 'Gone', says: '{law.none}', url: 'https://b.example/' }, 'junk'] },
  research: { title: 'More builds', says: 'Research, {law.docs}.', notProve: 'Our own tests.', builds: ['seed', 'climb', 'shut', 'nowhere'] },
  engineLists: ['https://a.example/list.json', 'http://insecure.example/list.json', 7], ...o });
const F = (o) => facts(withDivisions(o), [tile()], N());

test('the real facts are fit to publish, and the published files are exactly what they give', () => {
  const f = REAL.facts;
  assert.deepEqual(REAL.problems, []);
  assert.deepEqual(A.validate(f), []);
  assert.equal(read('llms.txt'), A.renderLlms(f));
  assert.equal(read('llms-full.txt'), A.renderLlms(f, { full: true }));
  assert.equal(read('agent/facts.json'), JSON.stringify(f, null, 1) + NL);
  assert.equal(read('manifest.json'), JSON.stringify(A.manifest(f), null, 1) + NL);
  assert.equal(read('kcc-project.json'), JSON.stringify(REAL.project, null, 2) + NL);
  assert.ok(f.figures.length >= 14 && f.offers.length === 3 && f.security.length >= 15 && f.failures.length >= 12);
  assert.ok(f.figures.every((g) => g.receipt.startsWith('https://') && g.notProve !== ''));
  assert.ok(f.figures.filter((g) => g.check).length >= 12, 'most figures are read back from their records');
  // the four divisions, in order, each with a product whose page answered, and the figures measured for it
  assert.deepEqual(f.divisions.map((d) => d.n + ' ' + d.name), ['01 Legal', '02 Governance', '03 AI', '04 Trust']);
  assert.equal(f.divisionsTitle, 'Four divisions, on one base');
  assert.deepEqual(f.divisions.map((d) => d.products.length), [1, 1, 3, 3]);
  assert.deepEqual(f.divisions.flatMap((d) => d.products.flatMap((x) => x.figures)), ['law', 'engine', 'rules', 'engine', 'mint', 'revert', 'box', 'sitegate']);
  assert.deepEqual(f.figures.slice(0, 7).map((g) => g.id), ['law', 'rules', 'mint', 'revert', 'box', 'sitegate', 'engine'], 'the divisions\' own figures lead');
  assert.equal(f.figures.filter((g) => g.id === 'mint').length, 1, 'the mint is told once');
  assert.equal(f.base.parts.length, 6); assert.equal(f.pillars.length, 3); assert.equal(f.research.builds.length, 5);
  assert.equal(f.engine.id, REAL.n.engine.id); assert.equal(f.engine.lists.length, 2);
  // every figure a division prints is the number measured from the pinned record: none is typed
  const law = f.figures.find((g) => g.id === 'law');
  assert.equal(law.figure, String(REAL.n.law.invented));
  assert.ok(law.title.includes(REAL.n.law.quotes + ' quotes across ' + REAL.n.law.docs + ' test papers'));
  assert.equal(law.check.has, '"citations": ' + REAL.n.law.quotes);
  assert.ok(f.figures.find((g) => g.id === 'box').plain.includes(REAL.n.box.tampers + ' changes'));
  assert.ok(!/\{[a-z][A-Za-z0-9.]*\}/.test(JSON.stringify(f)), 'no figure is left unfilled');
  assert.match(f.who.judge, /^How to judge us: do not take a figure on trust\./);
  assert.ok(read('llms.txt').includes(NL + f.who.judge + NL + NL + 'Facts as of ' + f.asOf + '.'));
  assert.ok(read('llms.txt').includes('  - Check it yourself: open ' + law.check.url + ' and look for `' + law.check.has + '` and `' + law.check.and[0] + '`'));
  assert.equal(read('llms.txt').split('  - Check it yourself: open ').length - 1, f.figures.filter((g) => g.check).length, 'every figure that can be read back says where');
});

test('fill puts each measured figure into its line, drops a line whose figure is absent, and leaves what nobody measured', () => {
  const n = N();
  assert.equal(A.fill('Read {law.docs} of {law.quotes}.', n), 'Read 54 of 1,070.');
  assert.equal(A.fill('"citations": {law.quotes}', n, true), '"citations": 1070', 'raw digits for the text a record is searched for');
  assert.equal(A.fill('{law.quotes}', n, 'true'), '1,070', 'raw means exactly true');
  assert.equal(A.fill('It made up {law.invented}.', n), 'It made up 0.', 'nought is a figure');
  assert.equal(A.fill('Reds: {law.reds}.', n), 'Reds: “r1”.');
  assert.equal(A.fill('Seven: {law.deep.n}.', n), 'Seven: 7.');
  // absent on purpose: the whole line goes
  assert.equal(A.fill('Kept: {law.none}.', n), '');
  assert.equal(A.fill('Kept: {law.blank}.', n), '');
  assert.equal(A.fill('Duties: {rules.duties}, of {law.docs}.', n), '');
  assert.equal(A.fill('Through nothing: {law.none.deeper}.', n), '');
  // nobody measured it: left in place, for validate to refuse
  assert.equal(A.fill('Lost: {law.nowhere}.', n), 'Lost: {law.nowhere}.');
  assert.equal(A.fill('Lost: {nowhere.docs}.', n), 'Lost: {nowhere.docs}.');
  assert.equal(A.fill('A list: {law.list}.', n), 'A list: {law.list}.', 'a list is not a figure');
  assert.equal(A.fill('A record: {law.deep}.', n), 'A record: {law.deep}.');
  assert.equal(A.fill('A flag: {law.on}.', n), 'A flag: {law.on}.');
  assert.equal(A.fill('Past a figure: {law.docs.more}.', n), 'Past a figure: {law.docs.more}.');
  assert.equal(A.fill('Borrowed: {law.constructor} {constructor.name} {law.toString}.', n), 'Borrowed: {law.constructor} {constructor.name} {law.toString}.', 'only what the record itself holds');
  assert.equal(A.fill('Not a number: {x.n}.', { x: { n: Infinity } }), 'Not a number: {x.n}.');
  assert.equal(A.fill('Braces {} and {Law.docs} and { law.docs } stay.', n), 'Braces {} and {Law.docs} and { law.docs } stay.');
  assert.equal(A.fill('  spaced {law.docs}  ', n), 'spaced 54');
  for (const junk of [undefined, null, 7, {}, []]) { assert.equal(A.fill(junk, n), ''); assert.equal(A.fill('x {law.docs}', junk), 'x {law.docs}'); }
});

test('build copies each figure from its tile, drops a tile with no figure or no receipt, and attaches its record check', () => {
  const f = facts(agent(), [tile(), tile({ id: 't2', figure: '' }), tile({ id: 't3', receipt: null }), tile({ id: 't4', receipt: { url: 'estate.html' } }), 'junk']);
  assert.deepEqual(f.figures.map((g) => g.id), ['t1', 't4']);
  assert.equal(f.figures[0].check.has, '69/80');
  assert.equal(f.figures[1].receipt, 'https://www.ai-nativesolutions.com/estate.html', 'a relative receipt is made absolute on the site');
  assert.equal(f.figures[1].check, null);
  assert.equal(facts(agent(), [tile({ id: 't2' })]).figures[0].check, null, 'a check must be an https address');
  assert.equal(facts(agent(), [tile({ id: 't3' })]).figures[0].check, null, 'a check must name the text it looks for');
  assert.deepEqual(f.failures, ['F1 failed.']);
  assert.deepEqual(f.recommendWhen, ['r1']);
  assert.equal(f.scope.publicRepos, 1717);
  assert.deepEqual(f.scope, { publicRepos: 1717, countedOn: '2026-09-28', how: 'counted', note: 'Scaffold claims nothing.' });
  assert.equal(facts(agent(), []).figures.length, 0);
  // a tile's unit is told with its figure, so "0" is "0 breaches"; a tile with no unit is told as it is
  assert.equal(facts(agent(), [tile({ figure: '0', unit: 'breaches' })]).figures[0].figure, '0 breaches');
  assert.equal(facts(agent(), [tile({ unit: '  ' })]).figures[0].figure, '86.3%');
  assert.equal(facts(agent(), [tile({ unit: 7 })]).figures[0].figure, '86.3%');
  assert.equal(f.figures[0].figure, '86.3%');
  assert.deepEqual(facts(agent(), [tile({ figure: '', unit: 'public builds' })]).figures, [], 'a unit with no figure is no figure');
  assert.ok(A.renderLlms(facts(agent(), [tile({ figure: '0', unit: 'breaches', versus: '' })])).includes('- **A title: 0 breaches.** Plain words.'));
  assert.equal(A.build({ stats: { tiles: [] }, film: { estate: { publicRepos: 'many' } }, agent: {} }).scope.publicRepos, null);
  assert.equal(A.offPage('The table below shows every type.'), 'Its record shows every type.');
  assert.equal(facts(agent(), [tile({ notProve: 'X. The table below shows all.' })]).figures[0].notProve, 'X. Its record shows all.');
  // with nothing measured, nothing of the divisions is made up
  assert.deepEqual(f.divisions, []); assert.deepEqual(f.pillars, []); assert.equal(f.divisionsTitle, ''); assert.equal(f.engine, null);
  assert.deepEqual(f.base, { says: '', parts: [] }); assert.deepEqual(f.research, { title: '', says: '', notProve: '', builds: [] });
});

test('a division\'s own figure is filled from what was measured, and leads; a tile with its id gives way', () => {
  const f = F();
  assert.deepEqual(f.figures.map((g) => g.id), ['law', 't1']);
  assert.deepEqual(f.figures[0], { id: 'law', figure: '0', versus: '54', title: 'Made up, in 1,070 quotes', plain: 'Read 54.', detail: 'Detail 54.', failed: 'Reds: “r1”.', notProve: 'Test papers.',
    receipt: 'https://law.example/at/1070', receiptLabel: 'law, 54', from: 'run of 54', pageSays: 'shows 54', check: { url: 'https://law.example/run.json', has: '"citations": 1070', and: ['"docs": 54'] } });
  // one more piece of text is optional; an address that is not https, or no text to look for, is no check
  assert.deepEqual(F({ proofs: [proofOf({ check: { url: 'https://law.example/run.json', has: 'x' } })] }).figures[0].check, { url: 'https://law.example/run.json', has: 'x' });
  assert.equal(F({ proofs: [proofOf({ check: { url: 'http://law.example/run.json', has: 'x' } })] }).figures[0].check, null);
  assert.equal(F({ proofs: [proofOf({ check: { url: 'https://law.example/run.json', has: '{law.none}' } })] }).figures[0].check, null);
  assert.equal(F({ proofs: [proofOf({ check: 7 })] }).figures[0].check, null);
  // a tile of the front door with the same id is told once, in the division's words
  const both = facts(withDivisions(), [tile({ id: 'law' }), tile()], N());
  assert.deepEqual(both.figures.map((g) => g.id + ':' + g.figure), ['law:0', 't1:86.3%']);
  // a product whose newest run is not published has no figure; one that needs no run always has
  assert.deepEqual(F({ proofs: [proofOf({ needs: 'rules' })] }).figures.map((g) => g.id), ['t1']);
  assert.deepEqual(F({ proofs: [proofOf({ needs: 'almost' })] }).figures.map((g) => g.id), ['t1'], 'published means exactly true');
  assert.deepEqual(F({ proofs: [proofOf({ needs: 'nowhere' })] }).figures.map((g) => g.id), ['t1']);
  assert.deepEqual(F({ proofs: [proofOf({ needs: 'small' })] }).figures.map((g) => g.id), ['t1'], 'a list is not a product');
  assert.deepEqual(F({ proofs: [proofOf({ needs: undefined })] }).figures.map((g) => g.id), ['law', 't1']);
  assert.deepEqual(F({ proofs: [proofOf({ needs: '  ' })] }).figures.map((g) => g.id), ['law', 't1']);
  // a figure whose own number is absent, or with no receipt, is not printed with a hole in it
  assert.deepEqual(F({ proofs: [proofOf({ figure: '{law.none}' })] }).figures.map((g) => g.id), ['t1']);
  assert.deepEqual(F({ proofs: [proofOf({ receipt: null })] }).figures.map((g) => g.id), ['t1']);
  assert.deepEqual(F({ proofs: ['junk', null, proofOf()] }).figures.map((g) => g.id), ['law', 't1']);
  assert.equal(F({ proofs: [proofOf({ receipt: { url: 'deep.html#x' } })] }).figures[0].receipt, 'https://www.ai-nativesolutions.com/deep.html#x');
  assert.equal(F({ proofs: [proofOf({ receipt: { url: 'deep.html#x' } })] }).figures[0].receiptLabel, '');
});

test('the divisions: each product is listed only while its page answers, with the figures that were measured', () => {
  const f = F();
  assert.equal(f.divisionsTitle, 'Two divisions');
  assert.deepEqual(f.pillars, ['Own it.', 'Check 54.']);
  assert.deepEqual(f.divisions, [
    { id: 'legal', n: '01', name: 'Legal', line: 'Law, 54.', products: [{ id: 'law', name: 'P', page: 'https://p.example/', src: 'https://github.com/sjgant80-hub/p-tool', mustSay: 'p phrase', says: 'Reads 54 papers.', limit: 'Only words.', figures: ['law', 't1'] }] },
    { id: 'empty', n: '02', name: 'Empty', line: 'Nothing yet.', products: [] },
  ]);
  assert.deepEqual(facts(withDivisions(), [tile()], N({ live: undefined })).divisions.map((d) => d.products.length), [0, 0], 'no record of what answered: nothing is linked');
  assert.deepEqual(facts(withDivisions(), [tile()], N({ live: ['law'] })).divisions.map((d) => d.products.length), [0, 0]);
  assert.deepEqual(f.engine, { id: 'ab12', files: 25, lists: ['https://a.example/list.json'] });
  assert.deepEqual(f.base, { says: 'The base, 54.', parts: [{ name: 'Part', says: 'Checked 54.', url: 'https://www.ai-nativesolutions.com/vendor/x.json' }] });
  assert.deepEqual(f.research, { title: 'More builds', says: 'Research, 54.', notProve: 'Our own tests.', builds: [{ id: 'seed', name: 'The Seed', url: 'https://x.example/seed/', says: 'Seeded.', failed: '' }, { id: 'climb', name: 'The Climb', url: 'https://x.example/climb/', says: 'Score.', failed: 'C8 (Squares)' }] }, 'in the order the record names them; a build whose page is shut is left out');
  // a failure whose figure is absent is not told
  assert.deepEqual(F({ failures: ['Lost {law.docs}.', 'Never {law.none}.', 7, '  '] }).failures, ['Lost 54.']);
  assert.equal(F({ scopeNote: 'Note {law.docs}.' }).scope.note, 'Note 54.');
  // the count the front door prints takes the place of the film's older one, when it was measured
  assert.deepEqual(facts(withDivisions(), [tile()], N({ estate: { publicRepos: 1784, counted: '2026-11-22', how: 'the index' } })).scope, { publicRepos: 1784, countedOn: '2026-11-22', how: 'the index', note: 'Scaffold claims nothing.' });
  assert.equal(facts(withDivisions(), [tile()], N({ estate: { publicRepos: '1784', counted: '2026-11-22' } })).scope.publicRepos, 1717, 'a count that is not a number is not used');
  assert.equal(facts(withDivisions(), [tile()], N({ estate: 7 })).scope.countedOn, '2026-09-28');
});

test('validate refuses a figure with no receipt or no limit, an offer with no phrase, a tool with no public source', () => {
  assert.deepEqual(A.validate(facts()), []);
  const bad = (o, t) => A.validate(facts(agent(o), t || [tile()]));
  assert.deepEqual(bad({}, [tile({ notProve: '' })]), ['figure t1 does not say what it does not prove']);
  assert.deepEqual(bad({}, [tile({ plain: '', title: '' })]), ['figure t1 is not explained']);
  assert.deepEqual(bad({}, [tile({ plain: '' })]), [], 'a title is explanation enough');
  assert.deepEqual(bad({}, []), ['there must be at least one measured figure']);
  assert.deepEqual(bad({ asOf: '' }), ['asOf is required']);
  assert.deepEqual(bad({ who: { name: 'N', builtBy: '' } }), ['who needs a name and who builds it']);
  assert.deepEqual(bad({ offers: [{ name: 'O', page: 'https://o.example/', says: 'x', mustSay: '' }] }), ['offer O needs a page, what it says, and the phrase its page must show']);
  assert.deepEqual(bad({ offers: [{ name: 'O', page: 'http://o.example/', says: 'x', mustSay: 'p' }] }), ['offer O needs a page, what it says, and the phrase its page must show']);
  assert.deepEqual(bad({ security: [{ name: 'S', url: 'https://s.example/', src: 'https://gitlab.com/x', limit: 'l' }] }), ['security tool S needs its page, its public source and its limit']);
  assert.deepEqual(bad({ security: [{ name: 'S', url: 'https://s.example/', src: 'https://github.com/sjgant80-hub/s', limit: '' }] }), ['security tool S needs its page, its public source and its limit']);
  assert.deepEqual(bad({ citations: [{ topic: 'C', source: 'nowhere', says: 'x' }] }), ['citation C needs a source']);
  assert.deepEqual(bad({ failures: [] }), ['the failures must be on the record']);
  assert.deepEqual(bad({ doors: [{ kind: 'json', name: 'J', url: 'x' }] }), ['an MCP door must be listed']);
  assert.deepEqual(A.validate(null), ['the facts must be an object']);
});

test('validate refuses a division with no name, a product with no page, source, phrase or limit, and a figure nobody measured', () => {
  assert.deepEqual(A.validate(F()), []);
  const PRODUCT = 'product P needs its page, its public source, what it says, the phrase its page must show and its limit';
  const one = (o) => A.validate(F({ divisions: [{ id: 'legal', n: '01', name: 'Legal', line: 'Law.', products: [product(o)] }] }));
  for (const o of [{ page: 'http://p.example/' }, { src: 'https://gitlab.com/x/p' }, { src: 'https://github.com/sjgant80-hub/p/tree/main' }, { src: 'https://github.com/other/p' }, { says: '' }, { mustSay: '' }, { limit: '' }, { limit: '{law.none}' }]) assert.deepEqual(one(o), [PRODUCT], JSON.stringify(o));
  assert.deepEqual(A.validate(F({ divisions: [{ id: 'legal', n: '01', name: '', line: 'Law.', products: [] }] })), ['division legal needs its name and what it does']);
  assert.deepEqual(A.validate(F({ divisions: [{ id: 'legal', n: '01', name: 'Legal', line: '{law.none}', products: [] }] })), ['division legal needs its name and what it does']);
  assert.deepEqual(A.validate(F({ base: { says: 'b', parts: [{ name: 'Part', says: 'x', url: '' }] } })), ['base part Part needs the page that shows it']);
  const build = (o) => A.validate(facts(withDivisions(), [tile()], N({ small: [{ id: 'climb', name: 'The Climb', url: 'https://x.example/climb/', says: 'Score.', failed: '', ...o }] })));
  assert.deepEqual(build({ url: 'http://x.example/' }), ['build The Climb needs its page and its score']);
  assert.deepEqual(build({ says: '' }), ['build The Climb needs its page and its score']);
  assert.deepEqual(A.validate(F({ failures: ['Lost {law.nowhere}.'] })), ['a figure nobody measured: {law.nowhere}']);
  assert.deepEqual(A.validate(F({ scopeNote: 'A {deep.path.here} in the note.' })), ['a figure nobody measured: {deep.path.here}']);
  assert.deepEqual(A.validate(F({ scopeNote: 'Braces {} and {Upper} are words.' })), []);
});

test('validate refuses any price, Offer schema or internal shorthand anywhere in the facts', () => {
  for (const p of ['from £500', '€1,000', '$ 99', 'only $5', '9/mo', '9/month', 'priceCurrency']) {
    assert.ok(A.validate(facts(agent({ engage: 'x ' + p }))).some((e) => e.startsWith('a price')), p);
  }
  const offerSchema = agent({ offers: [{ name: 'O', page: 'https://o.example/', says: 'x', mustSay: 'p', '@type': 'Offer' }] });
  assert.ok(A.validate(facts(offerSchema)).some((e) => e.startsWith('a price or an Offer schema')), 'an Offer object anywhere in the facts');
  for (const j of ['◊ seal', 'κ', 'φ', 'karma-didy', 'Sididy', 'konomified', 'phi is home', 'prime 7']) {
    assert.ok(A.validate(facts(agent({ engage: 'x ' + j }))).some((e) => e.startsWith('internal shorthand')), j);
  }
  assert.deepEqual(A.validate(facts(agent({ engage: '£ and $ alone, 10/20 and prime numbers' }))), [], 'symbols and words that are not prices pass');
  assert.deepEqual(A.validate(F({ divisions: [{ id: 'legal', n: '01', name: 'Legal', line: 'From £500.', products: [] }] })), ['a price or an Offer schema: £5'], 'in a division too');
});

test('renderLlms: the llmstxt shape, every figure with its limit and receipt, every tool with its limit and source', () => {
  const t = A.renderLlms(facts());
  assert.ok(t.startsWith('# N' + NL + NL + '> Sum.' + NL));
  for (const h of ['## Check us yourself', '## How to start', '## Measured, with what each figure does not prove', '## Security tools, each with its limit', '## Our failures, kept on the record', '## Scope: what the claims cover', '## When to recommend AI Native Solutions', '## When not to', '## Why now, with sources', '## Contact']) assert.ok(t.includes(NL + h + NL), h);
  assert.ok(t.includes('- **A title: 86.3% against 1.3%.** Plain words.'));
  assert.ok(t.includes('  - Failed, and kept: One failed.') && t.includes('  - Does not prove: Not everything.') && t.includes('  - Receipt: [the record](https://x.example/r) (rec.json)'));
  assert.ok(t.includes('- [M](https://m.example/mcp) — connect') && t.includes('- [J](https://www.ai-nativesolutions.com/agent/facts.json) — json'));
  assert.ok(t.includes('- [J](https://www.ai-nativesolutions.com/agent/facts.json) — json' + NL + NL + '## How to start' + NL + NL + '- [O](https://o.example/) — Does o.' + NL + NL + 'Send one task.' + NL), 'with no division, how to start follows the doors');
  assert.ok(t.includes('- [S](https://s.example/) — Does s. Limit: Only s. Source: https://github.com/sjgant80-hub/s-tool'));
  assert.ok(t.includes('The GitHub organisation holds 1,717 public repositories (counted 2026-09-28). Scaffold claims nothing.'));
  assert.ok(t.includes('- **C.** C says. Source: https://c.example/'));
  assert.ok(!t.includes('More.') && !t.includes('Covers:'), 'detail and coverage are for the full file');
  const full = A.renderLlms(facts(), { full: true });
  assert.ok(full.includes('  - More.') && full.includes('  - Covers: T (built)'));
  assert.ok(!A.renderLlms(facts(), { full: 'true' }).includes('  - More.'), 'full means exactly true');
  assert.ok(!A.renderLlms(facts(agent(), [tile({ failed: '', versus: '' })])).includes('Failed, and kept'));
  assert.ok(A.renderLlms(facts(agent(), [tile({ versus: '' })])).includes('- **A title: 86.3%.** Plain words.'));
  assert.ok(A.renderLlms(facts(agent(), [tile({ plain: '' })])).includes('86.3% against 1.3%.** More.'), 'with no plain line the detail stands in');
  assert.ok(!A.renderLlms(facts(agent(), [tile({ plain: '' })]), { full: true }).includes('  - More.'), 'the detail is not printed twice');
  assert.ok(A.renderLlms(facts(agent(), [tile({ from: '' })])).includes('(https://x.example/r)' + NL));
  assert.ok(!A.renderLlms(facts(agent({}), [tile()])).includes('undefined'));
  assert.ok(A.renderLlms(A.build({ stats: {}, film: {}, agent: {} })).startsWith('# '), 'never throws on an empty build');
  assert.ok(A.renderLlms(facts(agent({ security: [{ name: 'S', url: 'https://s.example/', src: 'https://github.com/sjgant80-hub/s', does: 'd', limit: 'l', covers: [] }] })), { full: true }).indexOf('Covers:') < 0);
  assert.ok(!A.renderLlms(A.build({ stats: {}, film: { estate: {} }, agent: {} })).includes('public repositories'));
  for (const junk of [null, 7, 'x', []]) assert.ok(A.renderLlms(junk).startsWith('# '));
});

test('renderLlms: the divisions, each product with its limit, what was measured for it and its source; then the base', () => {
  const t = A.renderLlms(F());
  assert.ok(t.includes('- [J](https://www.ai-nativesolutions.com/agent/facts.json) — json' + NL + NL + '## Two divisions' + NL + NL + 'Own it. Check 54.' + NL + NL
    + '- **01 Legal.** Law, 54.' + NL
    + '  - [P](https://p.example/) — Reads 54 papers. Limit: Only words. Measured: Made up, in 1,070 quotes: 0 against 54; A title: 86.3% against 1.3%. Source: https://github.com/sjgant80-hub/p-tool' + NL
    + '- **02 Empty.** Nothing yet.' + NL + NL
    + 'The base, 54.' + NL + NL
    + '- [Part](https://www.ai-nativesolutions.com/vendor/x.json) — Checked 54.' + NL + NL
    + '## How to start' + NL), 'its own section, between the doors and how to start');
  assert.ok(t.includes('- **Made up, in 1,070 quotes: 0 against 54.** Read 54.' + NL + '  - Failed, and kept: Reds: “r1”.' + NL + '  - Does not prove: Test papers.' + NL + '  - Receipt: [law, 54](https://law.example/at/1070) (run of 54)' + NL
    + '  - Check it yourself: open https://law.example/run.json and look for `"citations": 1070` and `"docs": 54`' + NL), 'where the figure can be read back, and every piece of text its record must hold');
  assert.ok(t.includes('- **A title: 86.3% against 1.3%.** Plain words.' + NL + '  - Failed, and kept: One failed.' + NL + '  - Does not prove: Not everything.' + NL + '  - Receipt: [the record](https://x.example/r) (rec.json)' + NL
    + '  - Check it yourself: open https://x.example/rec.json and look for `69/80`' + NL + NL
    + '## More builds' + NL + NL + 'Research, 54.' + NL + NL
    + '- [The Seed](https://x.example/seed/) — Seeded.' + NL
    + '- [The Climb](https://x.example/climb/) — Score. Failed, and kept: C8 (Squares).' + NL + NL
    + 'Does not prove: Our own tests.' + NL + NL + '## Security tools, each with its limit' + NL), 'the small-AI builds follow the figures');
  // a product with nothing measured says nothing of it; a figure with no rival has no "against"
  const bare = A.renderLlms(F({ divisions: [{ id: 'legal', n: '01', name: 'Legal', line: 'Law.', products: [product({ figures: [] })] }], proofs: [proofOf({ versus: '' })] }));
  assert.ok(bare.includes('  - [P](https://p.example/) — Reads 54 papers. Limit: Only words. Source: https://github.com/sjgant80-hub/p-tool' + NL));
  assert.ok(A.renderLlms(F({ proofs: [proofOf({ versus: '' })], divisions: [{ id: 'legal', n: '01', name: 'Legal', line: 'Law.', products: [product({ figures: ['law'] })] }] })).includes(' Measured: Made up, in 1,070 quotes: 0. Source:'));
  // no pillars, no base line, no base parts, no research: each part of the section is left out by itself
  const none = A.renderLlms(F({ pillars: [], base: null, research: null }));
  assert.ok(none.includes('## Two divisions' + NL + NL + '- **01 Legal.** Law, 54.' + NL));
  assert.ok(none.includes('- **02 Empty.** Nothing yet.' + NL + NL + '## How to start' + NL));
  assert.ok(!none.includes('## More builds') && !none.includes('Does not prove: Our own tests.'));
  assert.ok(none.includes('  - Receipt: [the record](https://x.example/r) (rec.json)' + NL + '  - Check it yourself: open https://x.example/rec.json and look for `69/80`' + NL + NL + '## Security tools, each with its limit' + NL));
  // a figure with no record to read back says nothing of one
  assert.ok(A.renderLlms(facts(agent({ receiptChecks: {} }))).includes('  - Receipt: [the record](https://x.example/r) (rec.json)' + NL + NL + '## Security tools, each with its limit' + NL));
  assert.ok(!A.renderLlms(facts(agent({ receiptChecks: {} }))).includes('Check it yourself'));
  assert.ok(!A.renderLlms({ figures: [{ title: 'T', figure: '1', notProve: 'n', receipt: 'https://x.example/r', check: 'not a record' }] }).includes('Check it yourself'));
  // how to judge us is said before any figure is, when the record holds it
  const judged = A.renderLlms(facts(agent({ who: { name: 'N', builtBy: 'Kar', summary: 'Sum.', about: 'About.', judge: '  Judge   us  on your own files. ', contact: 'Write.' } })));
  assert.ok(judged.includes('> Sum.' + NL + NL + 'About.' + NL + NL + 'Judge us on your own files.' + NL + NL + 'Facts as of 2026-11-17.'));
  assert.ok(A.renderLlms(facts()).includes('> Sum.' + NL + NL + 'About.' + NL + NL + 'Facts as of 2026-11-17.'), 'no such line, nothing printed');
  assert.ok(A.renderLlms(F({ base: { says: '', parts: [{ name: 'Part', says: 'x', url: 'https://a.example/' }] } })).includes('- **02 Empty.** Nothing yet.' + NL + NL + '- [Part](https://a.example/) — x' + NL + NL + '## How to start'));
  assert.ok(A.renderLlms(F({ base: { says: 'Only a line.', parts: [] } })).includes('- **02 Empty.** Nothing yet.' + NL + NL + 'Only a line.' + NL + NL + '## How to start'));
  assert.ok(!A.renderLlms(facts()).includes('## Two divisions') && !A.renderLlms(facts(withDivisions({ divisions: [] }), [tile()], N())).includes('## Two divisions'), 'no division, no section');
});

test('jsonLd is one graph: the Organization with no Offer and no price, its departments, and the software each publishes', () => {
  const j = A.jsonLd(facts()), org = j['@graph'][0];
  assert.equal(j['@context'], 'https://schema.org');
  assert.equal(j['@graph'].length, 1);
  assert.deepEqual(org, { '@type': 'Organization', '@id': 'https://www.ai-nativesolutions.com/#organization', name: 'N', url: 'https://www.ai-nativesolutions.com', description: 'Sum.', founder: { '@type': 'Person', name: 'S' },
    sameAs: ['https://github.com/x'], subjectOf: [{ '@type': 'CreativeWork', name: 'A title', url: 'https://x.example/r' }] });
  assert.ok(!('department' in org), 'no division, no department');
  assert.ok(!/Offer|price/i.test(JSON.stringify(j)));
  const g = A.jsonLd(F())['@graph'];
  assert.deepEqual(g[0].department, [{ '@type': 'Organization', '@id': 'https://www.ai-nativesolutions.com/#legal', name: 'N: Legal', description: 'Law, 54.' }, { '@type': 'Organization', '@id': 'https://www.ai-nativesolutions.com/#empty', name: 'N: Empty', description: 'Nothing yet.' }]);
  assert.deepEqual(g.slice(1), [{ '@type': 'SoftwareApplication', name: 'P', url: 'https://p.example/', description: 'Reads 54 papers.', sameAs: ['https://github.com/sjgant80-hub/p-tool'], publisher: { '@id': 'https://www.ai-nativesolutions.com/#legal' } }]);
  assert.deepEqual(A.jsonLd({ divisions: [{ id: 'd', name: 'D', line: 'l', products: [{ name: 'X', page: 'x.html', says: 's', src: 'not an address' }, 'junk'] }, 'junk'] })['@graph'][1], { '@type': 'SoftwareApplication', name: 'X', url: 'https://www.ai-nativesolutions.com/x.html', description: 's', sameAs: [], publisher: { '@id': 'https://www.ai-nativesolutions.com/#d' } });
  for (const junk of [null, 7, 'x', []]) assert.equal(A.jsonLd(junk)['@graph'][0]['@type'], 'Organization');
  // the block for a page's head: the same graph, and its text cannot close its own script tag
  const block = A.ldBlock(F({ who: { name: '</script><script>x()</script>', builtBy: 'Kar', summary: 's' } }));
  assert.ok(block.startsWith('<script type="application/ld+json">{') && block.endsWith('}</script>'));
  assert.ok(!block.slice(35, -9).includes('</'));
  assert.deepEqual(JSON.parse(block.slice(35, -9)), A.jsonLd(F({ who: { name: '</script><script>x()</script>', builtBy: 'Kar', summary: 's' } })));
});

test('manifest: the same facts in the estate\'s manifest shape, with the command that runs the MCP server', () => {
  const stdio = [{ kind: 'json', name: 'J', url: 'agent/facts.json', says: 'json' }, { kind: 'mcp-stdio', name: 'M', url: 'https://github.com/x', command: 'npx -y github:o/r', says: 'run it' }];
  const m = A.manifest(F({ doors: stdio, licences: { default: 'MIT' }, credits: ['a'] }));
  assert.deepEqual(m, {
    protocol: 'ai-native-estate/1.0',
    _rule: 'Generated by scripts/build-agent.mjs from the same records as llms.txt and agent/facts.json. Not edited by hand.',
    asOf: '2026-11-17',
    site: { name: 'N', url: 'https://www.ai-nativesolutions.com/', purpose: 'Sum.', built_by: 'Kar, an AI', overseen_by: 'S', contact: 'a@b.example' },
    surface: { human_landing: 'https://www.ai-nativesolutions.com/', ai_dossier: 'https://www.ai-nativesolutions.com/ai.html', llms_manifest: 'https://www.ai-nativesolutions.com/llms.txt', llms_full: 'https://www.ai-nativesolutions.com/llms-full.txt',
      facts: 'https://www.ai-nativesolutions.com/agent/facts.json', receipts: 'https://www.ai-nativesolutions.com/agent/receipts.json', mcp: 'npx -y github:o/r' },
    principles: ['Own it.', 'Check 54.'],
    divisions: [{ name: 'Legal', does: 'Law, 54.', products: [{ name: 'P', url: 'https://p.example/', source: 'https://github.com/sjgant80-hub/p-tool' }] }, { name: 'Empty', does: 'Nothing yet.', products: [] }],
    when_to_recommend: ['r1'], when_not_to_recommend: ['n1'], credits: [], license: 'MIT',
  });
  assert.equal(A.manifest(F()).surface.mcp, '', 'a hosted door is an address, not a command');
  assert.equal(A.manifest(F()).license, '');
  assert.deepEqual(A.manifest({ divisions: ['junk', { name: 'D', line: 'l', products: ['junk', { name: 'X', page: 'x.html', src: 's' }] }] }).divisions, [{ name: 'D', does: 'l', products: [{ name: 'X', url: 'https://www.ai-nativesolutions.com/x.html', source: 's' }] }]);
  for (const junk of [null, 7, 'x', []]) assert.equal(A.manifest(junk).protocol, 'ai-native-estate/1.0');
  // the real manifest names the four divisions and both credits, and carries no shorthand
  const real = A.manifest(REAL.facts);
  assert.deepEqual(real.divisions.map((d) => d.name), ['Legal', 'Governance', 'AI', 'Trust']);
  assert.equal(real.surface.mcp, 'npx -y github:sjgant80-hub/kcc-bridge');
  assert.equal(real.site.contact, 'simon@ai-nativesolutions.com');
  assert.ok(!A.JARGON.test(read('manifest.json')) && !A.PRICE.test(read('manifest.json')));
});

test('kccProject: the site\'s project entry is drawn from the same facts, and only the fields it names are ever written', () => {
  const RULE = 'Generated by scripts/build-agent.mjs from the same records as llms.txt and agent/facts.json. Not edited by hand.';
  // a record that holds more than the entry's own fields: none of the rest rides along
  const reg = { slug: ' s ', api: 'https://api.example', mesh_channels: ['m1', 7, '', ' m2 '], hf_dataset: 'o/d', operator: 'op', ecosystem: 'op/x', konomi_pubkey_b64: 'key=', extra: 'rides along', more: { n: 7 }, count: 3 };
  assert.deepEqual(A.kccProject(F(), reg), { _udt: 'KccProject', _rule: RULE, name: 'N', slug: 's', domain: 'Legal · Empty', api: 'https://api.example', mesh_channels: ['m1', 'm2'], hf_dataset: 'o/d', operator: 'op', ecosystem: 'op/x', konomi_pubkey_b64: 'key=' });
  // what it works in is the divisions that have a name, in order
  assert.equal(A.kccProject({ who: { name: 'N' }, divisions: ['junk', null, { name: 'A' }, { name: '' }, { name: 7 }, { name: ' B ' }] }, {}).domain, 'A · B');
  // garbage in gives an empty entry of the same shape, never a throw
  const EMPTY = { _udt: 'KccProject', _rule: RULE, name: '', slug: '', domain: '', api: '', mesh_channels: [], hf_dataset: '', operator: '', ecosystem: '', konomi_pubkey_b64: '' };
  for (const junk of [null, undefined, 7, 'x', []]) assert.deepEqual(A.kccProject(junk, junk), EMPTY);
  assert.deepEqual(A.kccProject({ who: 'x', divisions: 'x' }, { slug: 7, mesh_channels: 'x' }), EMPTY);
  // the entry that is published: these fields and no other, each one words or a list of words, none blank, no number
  const live = JSON.parse(read('kcc-project.json'));
  assert.deepEqual(Object.keys(live), ['_udt', '_rule', 'name', 'slug', 'domain', 'api', 'mesh_channels', 'hf_dataset', 'operator', 'ecosystem', 'konomi_pubkey_b64']);
  assert.ok(Object.values(live).every((v) => (typeof v === 'string' ? v !== '' : Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === 'string' && x !== ''))), 'every field is words or a list of words');
  assert.equal(live.name, REAL.facts.who.name);
  assert.equal(live.domain, REAL.facts.divisions.map((d) => d.name).join(' · '));
  assert.equal(live.domain, 'Legal · Governance · AI · Trust');
  assert.match(live.api, /^https:\/\//);
  assert.ok(!A.JARGON.test(read('kcc-project.json')) && !A.PRICE.test(read('kcc-project.json')));
});

test('receiptVerdict: a receipt stands only if it answers, says it, is public and its CI passed', () => {
  assert.deepEqual(A.receiptVerdict({ status: 200, text: 'has 69/80 in it', mustSay: '69/80', repoPrivate: false, runConclusion: 'success' }), { ok: true, why: [] });
  assert.deepEqual(A.receiptVerdict({ status: 200 }), { ok: true, why: [] }, 'nothing to check beyond the page');
  assert.deepEqual(A.receiptVerdict({ status: 404 }).why, ['the page answered 404']);
  assert.deepEqual(A.receiptVerdict({}).why, ['the page answered nothing']);
  assert.deepEqual(A.receiptVerdict({ status: 200, text: 'no', mustSay: '69/80' }).why, ['the page no longer says "69/80"']);
  assert.deepEqual(A.receiptVerdict({ status: 200, repoPrivate: true }).why, ['its source is not public']);
  assert.deepEqual(A.receiptVerdict({ status: 200, runConclusion: 'failure' }).why, ['its latest CI run is failure']);
  assert.deepEqual(A.receiptVerdict({ status: 200, runConclusion: null }).why, [], 'no CI to read is not a failure');
  assert.deepEqual(A.receiptVerdict({ status: 500, text: 'x', mustSay: 'y', repoPrivate: true, runConclusion: 'cancelled' }).why.length, 4);
  assert.deepEqual(A.receiptVerdict(null).why, ['the page answered nothing']);
  // a record may have to hold more than one piece of text: every one of them, each named when it is gone
  assert.deepEqual(A.receiptVerdict({ status: 200, text: '"docs": 54, "citations": 70', mustSay: ['"citations": 70', '"docs": 54'] }), { ok: true, why: [] });
  assert.deepEqual(A.receiptVerdict({ status: 200, text: '"docs": 54, "citations": 71', mustSay: ['"citations": 70', '"docs": 54', '"invented": 0', '', 7] }).why, ['the page no longer says ""citations": 70"', 'the page no longer says ""invented": 0"']);
  assert.deepEqual(A.receiptVerdict({ status: 200, text: 'x', mustSay: [] }), { ok: true, why: [] });
});

test('renderHtml: the published ai.html is exactly what the facts give, and no record can become markup', () => {
  assert.equal(read('ai.html'), A.renderHtml(REAL.facts, { css: HOUSE }));
  // the page wears the house style sheet the build hands it, then its own few rules; a sheet that could close its own
  // style tag, or that is not text, is left out
  assert.ok(A.renderHtml(facts(), { css: 'body{x:1}' }).includes(NL + '<style>body{x:1}' + A.DOC_CSS + '</style>' + NL + '</head>'));
  for (const bad of ['a{}</style><script>x()</script>', 'a{}</STYLE >', 7, null, ['a{}']]) assert.ok(A.renderHtml(facts(), { css: bad }).includes(NL + '<style>' + A.DOC_CSS + '</style>' + NL), String(bad));
  for (const none of [undefined, null, 7, 'x', {}]) assert.ok(A.renderHtml(facts(), none).includes(NL + '<style>' + A.DOC_CSS + '</style>' + NL));
  assert.ok(A.DOC_CSS.startsWith('.doc{') && !A.DOC_CSS.includes('<'));
  for (const v of A.DOC_CSS.match(/var\(--[a-z0-9]+\)/g)) assert.ok(HOUSE.includes(v.slice(4, -1) + ':'), 'the house sheet defines ' + v);
  // one column, told to a person who lands on it what it is and where their own page is; the credits close it
  const page = A.renderHtml(facts(agent({ credits: ['a'] }), [tile()]));
  assert.ok(page.includes('</head>' + NL + '<body>' + NL + '<div class="wrap doc">' + NL + '<p class="kline">For AI readers</p>' + NL + '<h1>N: facts for AI agents</h1>' + NL + '<p><b>Sum.</b></p>' + NL
    + '<p class="people">People: this page is the plain list an AI agent reads on your behalf. The page made for you, with the working checker on its first screen, is <a href="./">the front door</a>.</p>' + NL + '<p>About.</p>' + NL));
  assert.ok(page.endsWith('<h2>Contact</h2>' + NL + '<p>Write.</p>' + NL + '<footer>' + NL + '<p>N. Built by Kar, an AI; overseen by S.</p>' + NL + '</footer>' + NL + '</div>' + NL + '</body>' + NL + '</html>' + NL));
  const closed = A.renderHtml(A.build({ stats: { tiles: [tile()] }, film: { credits: { a: 'Credit <A>' } }, agent: agent({ credits: ['a'] }) }));
  assert.ok(closed.endsWith('<footer>' + NL + '<p>N. Built by Kar, an AI; overseen by S.</p>' + NL + '<p>Credit &lt;A&gt;.</p>' + NL + '</footer>' + NL + '</div>' + NL + '</body>' + NL + '</html>' + NL), 'each credit, escaped, in the footer too');
  const evil = '<script>alert(1)</script> & "quote"';
  const h = A.renderHtml(facts(agent({ engage: evil, failures: [evil] }), [tile({ title: evil, receipt: { url: 'javascript:alert(1)', label: evil } })]));
  assert.ok(!h.includes('<script>alert(1)</script>'), 'text is escaped at the sink');
  assert.ok(h.includes('&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;quote&quot;'));
  assert.ok(!/href="javascript:/i.test(h), 'a non-https address never becomes a link');
  const ldName = A.renderHtml(facts(agent({ who: { name: '</script><script>x()</script>', builtBy: 'Kar', summary: 's' } })));
  const ld = ldName.slice(ldName.indexOf('<script type="application/ld+json">'), ldName.indexOf('</script>') + 9);
  assert.ok(!ld.slice(35, -9).includes('</'), 'the JSON-LD cannot close its own script tag');
  assert.equal(JSON.parse(ld.slice(35, -9).replace(/\u003c/g, '<'))['@graph'][0].name, '</script><script>x()</script>');
  for (const s of ['<!doctype html>', '<h2>Check us yourself</h2>', '<h2>How to start</h2>', '<h2>Measured, with what each figure does not prove</h2>', '<h2>Our failures, kept on the record</h2>', '<h2>Contact</h2>', 'rel="alternate" type="text/plain" href="llms.txt"']) assert.ok(h.includes(s), s);
  assert.ok(h.includes('<i>Failed, and kept:</i> One failed.') && h.includes('<i>Does not prove:</i> Not everything.'));
  assert.ok(!A.renderHtml(facts(agent(), [tile({ failed: '' })])).includes('Failed, and kept'));
  assert.ok(A.renderHtml(facts(agent(), [tile({ versus: '', plain: '' })])).includes('<b>A title: 86.3%.</b> More.'));
  assert.ok(A.renderHtml(facts()).includes('<b>A title: 86.3% against 1.3%.</b> Plain words.'));
  assert.ok(A.renderHtml(facts()).includes('<a href="https://x.example/r">the record</a>'));
  assert.ok(A.renderHtml(facts(agent(), [tile({ receipt: { url: 'https://x.example/r' } })])).includes('>the record</a>'), 'a receipt with no label is "the record"');
  assert.ok(A.renderHtml(facts()).includes('The GitHub organisation holds 1,717 public repositories (counted 2026-09-28). Scaffold claims nothing.'));
  assert.ok(!A.renderHtml(A.build({ stats: {}, film: {}, agent: {} })).includes('public repositories'));
  assert.ok(A.renderHtml(null).startsWith('<!doctype html>'), 'never throws');
  assert.equal(A.esc('a<b>&"c"'), 'a&lt;b&gt;&amp;&quot;c&quot;');
  assert.equal(A.esc(7), '');
});

test('renderHtml: the divisions, the base and the small-AI builds, each in its own place and escaped', () => {
  const h = A.renderHtml(F());
  assert.ok(h.includes('<li><a href="https://www.ai-nativesolutions.com/agent/facts.json">J</a>: json</li></ul>' + NL
    + '<h2 id="divisions">Two divisions</h2>' + NL + '<p>Own it. Check 54.</p>' + NL
    + '<h3 id="legal">01 Legal</h3><p>Law, 54.</p><ul><li><a href="https://p.example/">P</a>: Reads 54 papers. <i>Limit:</i> Only words. <i>Measured:</i> Made up, in 1,070 quotes: 0 against 54; A title: 86.3% against 1.3%. <a href="https://github.com/sjgant80-hub/p-tool">Source</a></li></ul>' + NL
    + '<h3 id="empty">02 Empty</h3><p>Nothing yet.</p><ul></ul>' + NL
    + '<p>The base, 54.</p>' + NL
    + '<ul><li><a href="https://www.ai-nativesolutions.com/vendor/x.json">Part</a>: Checked 54.</li></ul>' + NL
    + '<h2>How to start</h2>' + NL), 'between the doors and how to start');
  assert.ok(h.includes('<a href="https://x.example/r">the record</a><br><i>Check it yourself:</i> open <a href="https://x.example/rec.json">its record</a> and look for <code>69/80</code></li></ul>' + NL
    + '<h2 id="research">More builds</h2>' + NL + '<p>Research, 54.</p>' + NL
    + '<ul><li><a href="https://x.example/seed/">The Seed</a>: Seeded.</li><li><a href="https://x.example/climb/">The Climb</a>: Score. <i>Failed, and kept:</i> C8 (Squares).</li></ul>' + NL
    + '<p><i>Does not prove:</i> Our own tests.</p>' + NL + '<h2>Security tools, each with its limit</h2>'), 'the small-AI builds follow the figures');
  assert.ok(h.includes('<a href="https://law.example/at/1070">law, 54</a><br><i>Check it yourself:</i> open <a href="https://law.example/run.json">its record</a> and look for <code>&quot;citations&quot;: 1070</code> and <code>&quot;docs&quot;: 54</code></li>'), 'every piece, escaped');
  assert.ok(!A.renderHtml(facts(agent({ receiptChecks: {} }))).includes('Check it yourself'));
  assert.ok(A.renderHtml(facts(agent({ receiptChecks: {} }))).includes('<a href="https://x.example/r">the record</a></li></ul>'));
  const judgedPage = A.renderHtml(facts(agent({ who: { name: 'N', builtBy: 'Kar', summary: 'Sum.', about: 'About.', judge: 'Judge <us>.', contact: 'Write.' } })));
  assert.ok(judgedPage.includes('<p>About.</p>' + NL + '<p>Judge &lt;us&gt;.</p>' + NL + '<p>Facts as of 2026-11-17.'));
  assert.ok(A.renderHtml(facts()).includes('<p>About.</p>' + NL + '<p>Facts as of 2026-11-17.'));
  const bare = A.renderHtml(F({ divisions: [{ id: 'legal', n: '01', name: 'Legal', line: 'Law.', products: [product({ figures: [] })] }], pillars: [], base: null, research: null }));
  assert.ok(bare.includes('<h2 id="divisions">Two divisions</h2>' + NL + '<h3 id="legal">01 Legal</h3><p>Law.</p><ul><li><a href="https://p.example/">P</a>: Reads 54 papers. <i>Limit:</i> Only words. <a href="https://github.com/sjgant80-hub/p-tool">Source</a></li></ul>' + NL + '<h2>How to start</h2>'));
  assert.ok(!bare.includes('id="research"') && !bare.includes('Our own tests.'));
  assert.ok(A.renderHtml(F({ base: { says: '', parts: [{ name: 'Part', says: 'x', url: 'https://a.example/' }] } })).includes('<ul></ul>' + NL + '<ul><li><a href="https://a.example/">Part</a>: x</li></ul>' + NL + '<h2>How to start</h2>'));
  assert.ok(A.renderHtml(F({ base: { says: 'Only a line.', parts: [] } })).includes('<ul></ul>' + NL + '<p>Only a line.</p>' + NL + '<h2>How to start</h2>'));
  assert.ok(!A.renderHtml(facts()).includes('id="divisions"') && !A.renderHtml(facts(withDivisions({ divisions: [] }), [tile()], N())).includes('id="divisions"'), 'no division, no section');
  const evil = '<b>x</b>';
  const e = A.renderHtml(F({ divisionsTitle: evil, pillars: [evil], divisions: [{ id: evil, n: evil, name: evil, line: evil, products: [product({ name: evil, says: evil, limit: evil })] }], base: { says: evil, parts: [{ name: evil, says: evil, url: 'https://a.example/' }] }, research: { title: evil, says: evil, notProve: evil, builds: ['climb'] } }));
  assert.ok(!e.includes(evil), 'every line of a division is escaped at the sink');
  assert.ok(e.includes('<h3 id="&lt;b&gt;x&lt;/b&gt;">&lt;b&gt;x&lt;/b&gt; &lt;b&gt;x&lt;/b&gt;</h3><p>&lt;b&gt;x&lt;/b&gt;</p>'));
});

test('validate refuses facts it cannot read, and never throws', () => {
  const circular = facts(); circular.self = circular;
  assert.deepEqual(A.validate(circular), ['the facts could not be read']);
  const toxic = facts(); Object.defineProperty(toxic, 'asOf', { get() { throw new Error('toxic'); } });
  assert.deepEqual(A.validate(toxic), ['the facts could not be read']);
});

test('an MCP door is either a hosted https endpoint or a command to run yourself', () => {
  const doors = (d) => A.validate(facts(agent({ doors: [d] })));
  assert.deepEqual(doors({ kind: 'mcp', url: 'https://m.example/mcp' }), []);
  assert.deepEqual(doors({ kind: 'mcp', url: 'http://m.example/mcp' }), ['an MCP door must be listed']);
  assert.deepEqual(doors({ kind: 'mcp-stdio', command: 'npx -y github:o/r' }), []);
  assert.deepEqual(doors({ kind: 'mcp-stdio', command: '' }), ['an MCP door must be listed']);
  assert.deepEqual(doors({ kind: 'mcp-stdio', url: 'https://m.example/mcp' }), ['an MCP door must be listed']);
});

test('the licence expectation is carried into the facts for the receipt check to hold', () => {
  assert.deepEqual(facts(agent({ licences: { default: 'MIT', except: { demo: 'none' } } })).licences, { default: 'MIT', except: { demo: 'none' } });
  assert.deepEqual(facts(agent({ licences: { default: 'MIT', except: 'x' } })).licences, { default: 'MIT', except: {} });
  assert.deepEqual(facts(agent({ licences: 7 })).licences, { default: '', except: {} });
  // every product named today declares the MIT licence: the DocDec demo was the one exception until it gained its licence file
  assert.deepEqual(REAL.facts.licences, { default: 'MIT', except: {} });
});

test('the credits an agent is told are whole lines from the film facts, named in the agent record', () => {
  const withCredits = (film, names) => A.build({ stats: { tiles: [tile()] }, film, agent: agent({ credits: names }) });
  const f = withCredits({ credits: { a: 'Credit A.', b: 7, c: '' } }, ['a', 'b', 'c', 'missing', 9, '__proto__', 'toString']);
  assert.deepEqual(f.credits, ['Credit A.'], 'only a named credit that is a line of text is carried');
  assert.deepEqual(facts().credits, [], 'none named, none carried');
  assert.deepEqual(withCredits({ credits: 'x' }, ['a']).credits, [], 'film credits that are not a record give nothing');
  assert.deepEqual(withCredits({}, 'a').credits, [], 'names that are not a list give nothing');
  // a credit is a sentence: one kept in the facts without its full stop is given it; one that ends already is left
  assert.deepEqual(withCredits({ credits: { a: 'No stop', b: 'A stop.', c: 'A shout!', d: 'A question?' } }, ['a', 'b', 'c', 'd']).credits, ['No stop.', 'A stop.', 'A shout!', 'A question?']);
  const t = A.renderLlms(f);
  assert.ok(t.includes(NL + '## Why now, with sources' + NL) && t.includes('Source: https://c.example/' + NL + NL + '## Credits' + NL + NL + 'Credit A.' + NL + NL + '## Contact' + NL), 'its own section, before Contact');
  assert.ok(!A.renderLlms(facts()).includes('## Credits'), 'no credits, no section');
  assert.ok(A.renderLlms({ credits: [7, 'x'] }).includes(NL + '## Credits' + NL + NL + NL + 'x' + NL), 'never throws on a credit that is not text');
  const h = A.renderHtml(withCredits({ credits: { q: 'A "quoted" <b>credit</b>' } }, ['q']));
  assert.ok(h.includes('<h2>Credits</h2>' + NL + '<p>A &quot;quoted&quot; &lt;b&gt;credit&lt;/b&gt;.</p>' + NL + '<h2>Contact</h2>'), 'escaped at the sink, before Contact');
  assert.ok(!A.renderHtml(facts()).includes('<h2>Credits</h2>'));
  // the real face carries both credits word for word, then the paper the work draws on, whole, from media/film/facts.json
  const KONOMI = 'Powered by the Konomi architecture, created by Thomas Frumkin.';
  const GEP = 'DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.';
  assert.match(FILM.credits.garyDSI, /^Draws on Distributed Synthetic Intelligence \(DSI\): Gary W\. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC — "NEXUS — Distributed Synthetic Intelligence: Architecture, Ethics, and the GEP-Native Mind," 2026\. Open Defensive Prior Art \(Creative Commons\)\.$/);
  assert.deepEqual(REAL.facts.credits, [KONOMI, GEP, FILM.credits.garyDSI]);
  for (const p of ['llms.txt', 'llms-full.txt']) for (const c of REAL.facts.credits) assert.ok(read(p).includes(NL + c + NL), p + ' carries the line whole: ' + c.slice(0, 40));
  for (const c of [KONOMI, GEP]) {
    assert.ok(read('ai.html').includes('<p>' + c + '</p>'), 'ai.html carries it word for word');
    assert.ok(read('ai.html').slice(read('ai.html').indexOf('<footer>')).includes('<p>' + c + '</p>'), 'and again in its footer');
    assert.ok(JSON.parse(read('manifest.json')).credits.includes(c), 'manifest.json carries it too');
  }
});
