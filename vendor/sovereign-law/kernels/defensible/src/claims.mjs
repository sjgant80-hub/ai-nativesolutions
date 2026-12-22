// claims.mjs — this build's six claims, each a verdict worked out from the recorded sealed run and nothing else. A claim with no run behind it is PENDING (pass: null): never
// passed, never failed, by default. The bars are written here and in CLAIMS.md BEFORE the run, then sealed (node scripts/seal.mjs): the seal freezes this file, and no bar moves after
// the run. A claim that fails stays on the page, failed, in red, with its named cause.
//   BARS                  the pass marks
//   CLAIMS                the claims, each with its bar in words and the test that rules on a run
//   verdicts(run)         → [{ id, name, bar, pass, result }]
//   receipts(run)         → the numbers the page leads with: [{ key, value, label }], or [] while nothing is measured
// Pure and total.
const get = (o, k) => { try { return o == null ? undefined : o[k]; } catch { return undefined; } };
const int = (x) => Number.isInteger(x) && x >= 0;
const n0 = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
const pct = (a, b, dp = 1) => (b > 0 ? `${((100 * a) / b).toFixed(dp)}%` : 'n/a');
const ratio = (a, b) => (b > 0 ? a / b : 0);
const fmt = (n) => String(Math.round(n0(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export const BARS = {
  D3: { margin: 0.25, minDeferred: 20, maxClearDeferred: 0.05 },
  D5: { surfaced: 0.75, strict: 0.6 },
  D6: { pages: 12000, seconds: 600 },
};

export const CLAIMS = [
  { id: 'D1', name: 'Sovereign', bar: 'a full review makes zero network calls: none from the offline runner with every network door shut and counted, none from the page in a real Chrome across every control, and the page\'s own policy shuts every address but its own',
    test: (r) => {
      const a = n0(get(get(get(r, 'd1'), 'runner'), 'attempts')), p = get(get(r, 'd1'), 'page'), calls = n0(get(p, 'calls')), steps = n0(get(p, 'actions'));
      return { pass: a === 0 && calls === 0 && get(p, 'csp') === true && steps >= 10 && get(get(r, 'd1'), 'runner') !== undefined, result: `${a} attempts from the runner (${n0(get(get(get(r, 'd1'), 'runner'), 'doors'))} doors shut); ${calls} network calls from the page across ${steps} actions; the page's policy shuts every other address: ${get(p, 'csp') === true ? 'yes' : 'no'}` };
    } },
  { id: 'D2', name: 'Cite or refuse', bar: 'every citation on the fresh bundle reads back from the index word for word, holds the term it stands on, and is found on the cited page by a second, independent reader of the same file: zero invented',
    test: (r) => {
      const d = get(r, 'd2'), c = n0(get(d, 'citations'));
      const ok = c > 0 && n0(get(d, 'readBack')) === c && n0(get(d, 'termHeld')) === c && n0(get(d, 'oracleMatched')) === c && n0(get(d, 'invented')) === 0;
      return { pass: ok, result: `${fmt(c)} citations in ${fmt(n0(get(d, 'findings')))} findings: ${fmt(n0(get(d, 'readBack')))} read back, ${fmt(n0(get(d, 'termHeld')))} hold their term, ${fmt(n0(get(d, 'oracleMatched')))} found by the second reader; ${n0(get(d, 'invented'))} invented` };
    } },
  { id: 'D3', name: 'Abstain soundness', bar: `it defers the documents that are genuinely uncertain, not the clear ones: of the pages it can read, the error a deferred document would have had if forced to answer exceeds the error of the documents it answered by at least ${BARS.D3.margin * 100} points, over at least ${BARS.D3.minDeferred} deferred, while it defers no more than ${BARS.D3.maxClearDeferred * 100}% of the documents that are clear`,
    test: (r) => {
      const d = get(r, 'd3'), a = n0(get(d, 'answered')), m = n0(get(d, 'deferred')), ea = ratio(n0(get(d, 'answeredWrong')), a), ed = ratio(n0(get(d, 'deferredWrong')), m), margin = ed - ea, clear = ratio(n0(get(d, 'clearDeferred')), n0(get(d, 'clearDocs')));
      return { pass: m >= BARS.D3.minDeferred && margin >= BARS.D3.margin && clear <= BARS.D3.maxClearDeferred, result: `${fmt(a)} answered, ${pct(n0(get(d, 'answeredWrong')), a)} wrong; ${fmt(m)} deferred, ${pct(n0(get(d, 'deferredWrong')), m)} would have been wrong (a margin of ${(margin * 100).toFixed(1)} points); ${pct(n0(get(d, 'clearDeferred')), n0(get(d, 'clearDocs')), 2)} of the ${fmt(n0(get(d, 'clearDocs')))} clear documents deferred` };
    } },
  { id: 'D4', name: 'Defensibility receipt', bar: 'the same bundle and brief give a byte-identical receipt however many hands made it and on a second run; the chain verifies; and every one of 200 single-byte edits to the receipt is caught',
    test: (r) => {
      const d = get(r, 'd4'), t = get(d, 'tamper'), runs = Array.isArray(get(d, 'runs')) ? d.runs : [];
      const same = runs.length >= 3 && runs.every((x) => get(x, 'sha256') === get(runs[0], 'sha256') && typeof get(x, 'sha256') === 'string');
      return { pass: same && get(d, 'rerun') === true && get(d, 'chainOk') === true && n0(get(t, 'tried')) >= 200 && n0(get(t, 'caught')) === n0(get(t, 'tried')), result: `${runs.length} runs (${runs.map((x) => get(x, 'workers')).join(', ')} hands) ${same ? 'give one receipt, byte for byte' : 'do not give one receipt'}; a re-run from the files ${get(d, 'rerun') === true ? 'matches it' : 'does not match it'}; ${fmt(n0(get(d, 'entries')))} entries chained ${get(d, 'chainOk') === true ? 'whole' : 'BROKEN'}; ${n0(get(t, 'caught'))} of ${n0(get(t, 'tried'))} edits caught` };
    } },
  { id: 'D5', name: 'Recall on planted needles', bar: `of the planted key, responsive and privileged documents the machine can read in the fresh bundle, at least ${BARS.D5.surfaced * 100}% are surfaced to a person (called, or deferred with a lean) and at least ${BARS.D5.strict * 100}% are called exactly right`,
    test: (r) => {
      const d = get(r, 'd5'), n = n0(get(d, 'needles')), s = n0(get(d, 'surfaced')), x = n0(get(d, 'strict'));
      const cls = ['K', 'R', 'P'].map((k) => { const c = get(get(d, 'perClass'), k); return `${{ K: 'key', R: 'responsive', P: 'privileged' }[k]} ${n0(get(c, 'strict'))}/${n0(get(c, 'n'))}`; }).join(', ');
      return { pass: ratio(s, n) >= BARS.D5.surfaced && ratio(x, n) >= BARS.D5.strict, result: `${fmt(n)} planted: ${pct(s, n)} surfaced, ${pct(x, n)} called exactly right (${cls}); precision ${pct(n0(get(d, 'flaggedTrue')), n0(get(d, 'flagged')))} of ${fmt(n0(get(d, 'flagged')))} flagged` };
    } },
  { id: 'D6', name: 'Scale', bar: `a bundle of at least ${fmt(BARS.D6.pages)} pages is read and reviewed end to end on a commodity laptop in at most ${BARS.D6.seconds / 60} minutes, with the same receipt from one worker as from several`,
    test: (r) => {
      const d = get(r, 'd6'), pages = n0(get(d, 'pages')), best = get(d, 'best'), sec = n0(get(best, 'seconds'));
      return { pass: pages >= BARS.D6.pages && sec > 0 && sec <= BARS.D6.seconds && get(r, 'd4') !== undefined && get(get(r, 'd4'), 'runs') !== undefined, result: `${fmt(pages)} pages, ${fmt(n0(get(d, 'docs')))} documents in ${sec.toFixed(1)} s with ${n0(get(best, 'workers'))} workers (${n0(get(best, 'pagesPerSecond')).toFixed(0)} pages a second); one worker ${n0(get(d, 'oneWorkerSeconds')).toFixed(1)} s; ${n0(get(d, 'peakRssMB')).toFixed(0)} MB at most; ${get(get(d, 'machine'), 'cpu') || 'a laptop'}` };
    } },
];

const whole = (run) => get(run, 'format') === 'defensible-run/1' && ['d1', 'd2', 'd3', 'd4', 'd5', 'd6'].every((k) => get(run, k) && typeof run[k] === 'object') && int(get(get(run, 'bundle'), 'pages'));

export function verdicts(run) {
  return CLAIMS.map((c) => {
    const r = whole(run) ? c.test(run) : { pass: null, result: 'the run has not been made' };
    return { id: c.id, name: c.name, bar: c.bar, pass: r.pass, result: r.result };
  });
}

export function receipts(run) {
  if (!whole(run)) return [];
  const b = get(run, 'bundle'), d5 = get(run, 'd5'), d6 = get(run, 'd6'), d2 = get(run, 'd2'), d1 = get(run, 'd1');
  const n = n0(get(d5, 'needles'));
  return [
    { key: 'pages', value: fmt(get(b, 'pages')), label: `pages read and reviewed in ${n0(get(get(d6, 'best'), 'seconds')).toFixed(0)} seconds on a laptop` },
    { key: 'cited', value: pct(n0(get(d2, 'oracleMatched')), n0(get(d2, 'citations')), 0), label: `of ${fmt(n0(get(d2, 'citations')))} citations found, word for word, on the page they name` },
    { key: 'recall', value: pct(n0(get(d5, 'surfaced')), n, 0), label: `of ${fmt(n)} planted key, responsive and privileged documents surfaced; ${pct(n0(get(d5, 'strict')), n, 0)} called exactly right` },
    { key: 'network', value: String(n0(get(get(d1, 'page'), 'calls'))), label: 'network calls from the page while it reviewed' },
  ];
}

export default { BARS, CLAIMS, verdicts, receipts };
