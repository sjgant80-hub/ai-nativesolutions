// ai-nativesolutions · agent/measure.mjs — the figures both faces print about the four divisions, read once.
// The front door (scripts/build-front.mjs) and the agent face (scripts/build-agent.mjs) both print from what this
// returns, so the page a person reads and the files an AI agent reads can never state two different numbers. Each
// figure is read from a record pinned in vendor/ (or this site's own gate record): none is typed.
//   measure(records) → { problems, n }
//     problems   every reason the records cannot be printed from: a published run that does not add up, an engine
//                that is no longer the same in all three places. Either builder stops on the first one.
//     n          the numbers, by product. A product whose newest run is not published is { on: false }, and its
//                figures are null: a line that needs one is left out, never printed with a hole in it.
// Pure; garbage in never throws.

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const obj = (x) => (isObj(x) ? x : {});
const arr = (x) => (Array.isArray(x) ? x : []);
const str = (x) => (typeof x === 'string' ? x.trim() : '');
const whole = (...n) => n.every((x) => Number.isInteger(x) && x >= 0);
const count = (x) => (Number.isInteger(x) ? x.toLocaleString('en-GB') : str(x));
// a figure of a run that is not published is not a figure
const when = (on, v) => (on ? v : null);

// where the checker's own gate record sits in site/data/witness.json, and where the engine sits in Sovereign Law
export const CHECKER = 'site/kernel/claimcheck.mjs';
export const ENGINE_AT = 'kernels/defensible/';

export function measure(records) {
  try { return read(obj(records)); } catch { return { problems: ['the records could not be read'], n: {} }; }
}

function read(r) {
  const problems = [];

  // one engine, three places: Sovereign Law's own list of its files, the pins this site holds for those files, and
  // the list Sovereign Compliance publishes
  const E = obj(r.engine), files = obj(E.files), names = Object.keys(files), pinned = obj(E.pinned), other = obj(E.rules);
  if (names.length === 0 || E.count !== names.length || names.some((f) => pinned[ENGINE_AT + f] !== files[f])) problems.push('the engine vendored from Sovereign Law is not, file for file, the one its own list names');
  if (!/^[0-9a-f]{32}$/.test(str(E.id))) problems.push('the engine has no name');
  if (!/^[0-9a-f]{40}$/.test(str(E.commit))) problems.push('vendor/SOURCES.json holds no pinned Sovereign Law: run node scripts/vendor-site.mjs --only sovereign-law');
  if (Object.keys(other).length !== names.length || names.some((f) => other[f] !== files[f])) problems.push('Sovereign Compliance does not carry, file for file, the engine Sovereign Law carries: both faces say it is the same checker in three places, and that must be rewritten');

  // Sovereign Law: its sealed sample run, and the failed goals it keeps in red
  const L = obj(r.law), lrun = obj(L.run), ls = obj(lrun.sample), toPerson = obj(ls.by)['For a person'], lawOn = obj(L.pub).run === true;
  if (lawOn && !(whole(ls.docs, ls.citations, ls.invented, toPerson) && toPerson <= ls.docs)) problems.push('Sovereign Law\'s published run does not hold the figures the two faces print');
  const redList = arr(obj(lrun.s3).reds).filter((x) => isObj(x) && typeof x.text === 'string' && x.text !== '').map((x) => x.text);
  const law = { on: lawOn, at: str(lrun.at), docs: when(lawOn, ls.docs), quotes: when(lawOn, ls.citations), invented: when(lawOn, ls.invented), toPerson: when(lawOn, toPerson),
    redCount: redList.length, redList, reds: redList.map((t) => '“' + t + '”').join('; and ') };

  // Sovereign Compliance: shown only once its page answers and it says its run is published
  const C = obj(r.rules), crun = obj(C.run), by = obj(obj(crun.sample).by), s4 = obj(crun.s4), hardRun = obj(obj(crun.s5).hard), sets = arr(obj(C.regimes).sets);
  const rulesOn = C.live === true && obj(C.pub).run === true;
  if (rulesOn && !(whole(by.total, by.evidenced, by.refused, by.toAPerson, s4.standards) && by.evidenced + by.refused + by.toAPerson === by.total && sets.length === s4.standards)) problems.push('Sovereign Compliance\'s published run does not hold the figures the two faces print, or they do not add up');
  // its own kept red: proofs written in other words that it did not find
  const hard = rulesOn && whole(hardRun.planted, hardRun.found) && hardRun.found < hardRun.planted ? { planted: hardRun.planted, found: hardRun.found } : null;
  const rules = { on: rulesOn, at: str(crun.at), duties: when(rulesOn, by.total), standards: when(rulesOn, s4.standards), evidenced: when(rulesOn, by.evidenced), refused: when(rulesOn, by.refused), toPerson: when(rulesOn, by.toAPerson), hard };

  // The AI Black Box: changes made to a record, and how many were caught
  const B = obj(r.box), b2 = obj(obj(obj(B.run).summary).b2), boxOn = obj(B.pub).run === true;
  if (boxOn && !(whole(b2.tampers, b2.caught) && b2.tampers > 0)) problems.push('the AI Black Box\'s published run does not hold the figures the two faces print');
  // its root-cause test, whose claim failed and is kept in red on its page: how few incidents ended in the bad
  // approval, and how often a harmless input was blamed
  const b5 = obj(obj(obj(B.run).summary).b5), rooted = boxOn && whole(b5.approved, b5.generated, b5.harmlessBlamed, b5.harmlessTested);
  const box = { on: boxOn, tampers: when(boxOn, b2.tampers), caught: when(boxOn, b2.caught), b5: rooted ? { approved: b5.approved, generated: b5.generated, harmlessBlamed: b5.harmlessBlamed, harmlessTested: b5.harmlessTested } : null };

  // Git Revert for AI: the erasure run, one row for each test customer
  const R = obj(r.revert), people = arr(obj(R.run).people), revertOn = arr(obj(R.pub).parts).includes('e1');
  if (revertOn && (people.length === 0 || people.some((p) => !isObj(p) || typeof p.erased !== 'boolean' || typeof p.proved !== 'boolean'))) problems.push('Git Revert for AI\'s published erasure run does not hold the figures the two faces print');
  const revert = { on: revertOn, people: when(revertOn, people.length), gone: when(revertOn, people.filter((p) => isObj(p) && p.erased === true && p.proved === true).length) };

  // the mint's own receipt: it beat the model it grew from and lost to a bigger one. Both faces say both, so if the
  // receipt ever says otherwise the sentence is rewritten by a person, not quietly re-filled
  const M = obj(r.receipt), vb = obj(M.vsBase), vg = obj(M.vsBigger);
  if (!(whole(M.probes, vb.node, vb.base, vg.node, vg.other) && vb.node > vb.base && vg.other > vg.node)) problems.push('the mint receipt in facts.json changed: the sentence both faces print about it must be rewritten');
  const mint = { probes: M.probes, node: vb.node, base: vb.base, bigger: vg.other };

  // this site's own gate: every kernel the front door runs, the checker's among them
  const kernels = arr(obj(r.gate).kernels).filter(isObj), own = kernels.find((k) => k.file === CHECKER);
  if (kernels.length === 0 || kernels.some((k) => !whole(k.killed, k.total))) problems.push('site/data/witness.json holds no gate record that adds up: run node scripts/gate-site.mjs <witness.mjs>');
  if (own === undefined) problems.push('site/data/witness.json has no record for the checker: run node scripts/gate-site.mjs <witness.mjs>');
  const gate = { cores: kernels.length, killed: kernels.reduce((a, k) => a + k.killed, 0), total: kernels.reduce((a, k) => a + k.total, 0), checker: own === undefined ? null : { killed: own.killed, total: own.total } };

  // the five small-AI builds, each in the words of the house record: its score, its extra counts, its goals, its reds
  const small = arr(obj(r.small).builds).filter(isObj).map((b) => {
    const h = isObj(b.headline) ? b.headline : null, c = obj(b.claims), lines = [];
    if (h !== null) lines.push(str(h.was) + ' → ' + str(h.now) + ' of ' + count(h.of) + ' ' + str(h.label) + '.');
    for (const x of arr(b.extra).filter(isObj)) lines.push(str(x.value) + (x.after === undefined ? '' : ' → ' + str(x.after)) + ' of ' + count(x.of) + ' ' + str(x.label) + '.');
    if (whole(c.pass, c.n)) lines.push(c.pass + ' of its ' + c.n + ' goals passed.');
    return { id: str(b.repo), name: str(b.name), url: str(b.live), says: lines.join(' '), failed: arr(c.failed).filter(isObj).map((x) => str(x.id) + ' (' + str(x.name) + ')').join('; ') };
  });

  const smallReds = small.filter((b) => b.failed !== '').map((b) => b.name + ': ' + b.failed).join('. ');

  // the estate, as the front door counts it, and the files this site carries byte for byte from other builds
  const est = obj(r.estate), pins = obj(r.pins);
  if (!(whole(est.builds, est.publicRepos) && /^\d{4}-\d{2}-\d{2}$/.test(str(est.counted)))) problems.push('site/data/estate.json holds no count with its date');
  if (!whole(pins.files)) problems.push('vendor/SOURCES.json holds no count of pinned files');

  // which of the estate's pages answered when last asked: a face links only to doors that open
  const live = Object.fromEntries(Object.entries(obj(r.live)).filter(([, v]) => v === true));

  return { problems, n: {
    engine: { files: names.length, count: E.count, id: str(E.id), short: str(E.id).slice(0, 12), commit: str(E.commit) },
    pins: { files: pins.files }, estate: { builds: est.builds, publicRepos: est.publicRepos, counted: str(est.counted), how: str(est.how) },
    law, rules, box, revert, mint, gate, small, smallReds, live,
  } };
}

export default { CHECKER, ENGINE_AT, measure };
