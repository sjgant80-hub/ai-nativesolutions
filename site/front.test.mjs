// site/front.test.mjs — the gate of the short front door (site/front.html, built as index.html). Held here: it is
// built the house way (the ship gate), a twelve-year-old can read it (the reading-age check, on the page and on every
// word the checker can put on the screen), the checker on its first screen is Sovereign Law's own engine and takes the
// visitor's own words, every number on it is the one its record gives, every proof it links to is a door that opened,
// and there is one way in. Both house checks are the house standard's own files, vendored and pinned.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import STANDARD from '../vendor/house-standard/src/standard.mjs';
import PLAIN from '../vendor/house-standard/src/plain.mjs';
import C from './kernel/claimcheck.mjs';
import { WORDS, EXAMPLE, RECEIPT_NAME } from './front-check.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const json = (p) => JSON.parse(read(p));
const page = read('site/front.html'), built = read('index.html');
const shown = (html) => html.slice(html.indexOf('<body>')).replace(/<script[\s\S]*?<\/script>/g, ' ');
const words = (html) => shown(html).replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const count = (hay, needle) => hay.split(needle).length - 1;
const FL = json('vendor/house-standard/data/flagships.json'), flag = (repo) => FL.builds.find((b) => b.repo === repo);
const PINS = json('vendor/SOURCES.json'), DOORS = json('site/data/doors.json'), FACTS = json('media/film/facts.json');
const SLP = PINS.sources.find((s) => s.id === 'sovereign-law');
const MAN = json('vendor/sovereign-law/kernels/defensible/VENDOR-HASHES.json');
// Sovereign Compliance, the governance flagship: linked, with its own figures, once its door opens and its run is published
const COMP = json('vendor/sovereign-compliance/data/run.json'), COMP_MAN = json('vendor/sovereign-compliance/kernels/defensible/VENDOR-HASHES.json');
const ISO = DOORS.doors.find((d) => d.id === 'sovereign-compliance'), compOn = ISO.live === true && json('vendor/sovereign-compliance/data/published.json').run === true;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDate = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return Number(m[3]) + ' ' + MONTHS[Number(m[2]) - 1] + ' ' + m[1]; };
// the two credit lines, exactly as the page law has them
const KONOMI = 'Powered by the Konomi architecture, created by Thomas Frumkin.';
const GEP = 'DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.';

test('the security policy: this site only, nothing else, and no eval', () => {
  const m = page.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
  assert.ok(m, 'the page carries a Content-Security-Policy');
  const csp = Object.fromEntries(m[1].split(';').map((d) => d.trim().split(/\s+/)).map(([k, ...v]) => [k, v]));
  for (const k of ['default-src', 'script-src', 'worker-src', 'connect-src', 'font-src']) assert.deepEqual(csp[k], ["'self'"], k);
  assert.deepEqual(csp['object-src'], ["'none'"]); assert.deepEqual(csp['base-uri'], ["'none'"]); assert.deepEqual(csp['form-action'], ["'none'"]);
  assert.ok(!m[1].includes('unsafe-eval') && !m[1].includes('http'), 'no outside host is allowed at all');
});

test('the page loads code and fonts from this site only, and has no inline script or handler', () => {
  for (const m of page.matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="([^"]+)"/g)) {
    if (/rel="(canonical|icon)"/.test(m[0])) continue;
    assert.ok(!/^(https?:)?\/\//.test(m[1]), 'an outside address in ' + m[0]);
    assert.ok(existsSync(join(root, m[1])), 'missing file ' + m[1]);
  }
  assert.equal((page.match(/<script\b/g) || []).length, 1);
  assert.match(page, /<script type="module" src="site\/front\.mjs"><\/script>/);
  assert.ok(!/\son[a-z]+="/.test(page), 'an inline event handler');
  assert.ok(!/<form\b(?![^>]*method="dialog")/.test(page), 'a form that could submit');
  for (const m of read('vendor/house-standard/kit/house.css').matchAll(/url\('([^']+\.woff2)'\)/g)) assert.ok(existsSync(join(root, m[1])), 'the font ' + m[1] + ' is on this site');
});

test('every element the front door\'s code reaches for is on the page, once', () => {
  const all = [...page.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]), ids = new Set(all);
  assert.equal(ids.size, all.length, 'an id is used twice on the page');
  const FILES = ['site/front.mjs', 'site/front-check.mjs', 'site/net.mjs'];
  for (const f of FILES) for (const m of read(f).matchAll(/\$\('([^']+)'\)|getElementById\('([^']+)'\)/g)) assert.ok(ids.has(m[1] || m[2]), f + ' looks for #' + (m[1] || m[2]) + ', which the page does not have');
  assert.ok(page.includes('id="ledger-table"') && /<table id="ledger-table"><thead>[\s\S]*?<tbody><\/tbody>/.test(page), 'the counter\'s table has a body to fill');
  // every button does something, and every link on the page has somewhere to go
  const code = FILES.map(read).join('\n');
  const buttons = [...page.matchAll(/<button[^>]*\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(buttons.slice().sort(), ['chk-clear', 'chk-copy', 'chk-pick', 'chk-run', 'chk-save', 'chk-text', 'chk-verify', 'net-chip', 'tab-ai', 'tab-gov', 'tab-legal', 'tab-trust'], 'the checker\'s buttons, the counter and the four division tabs are on the page');
  // the four tabs are wired as a set, each to its own division; every other button is reached for by name
  assert.ok(code.includes("document.querySelectorAll('#tabs .tab')") && code.includes("t.addEventListener('click', () => showTab(t))"), 'the division tabs do nothing');
  const tabs = [...page.matchAll(/<button class="tab" role="tab" type="button" id="(tab-[a-z]+)" aria-controls="(pan-[a-z]+)"/g)];
  assert.equal(tabs.length, 4);
  for (const m of tabs) assert.ok(page.includes('<div class="pan" role="tabpanel" id="' + m[2] + '" aria-labelledby="' + m[1] + '">'), m[1] + ' opens no division');
  for (const id of buttons.filter((x) => !x.startsWith('tab-'))) assert.ok(new RegExp("\\$\\('" + id + "'\\)|getElementById\\('" + id + "'\\)").test(code), 'the button #' + id + ' does nothing');
  for (const m of shown(built).matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(m[1]), 'a link goes to #' + m[1] + ', which is not on the page');
  for (const m of shown(built).matchAll(/href="([^"#][^"]*)"/g)) {
    if (/^(https:|mailto:)/.test(m[1])) continue;
    const [file, anchor] = m[1].split('#');
    assert.ok(existsSync(join(root, file)), 'a link goes to ' + file + ', which is not on this site');
    if (anchor) assert.ok(read(file.endsWith('/') ? file + 'index.html' : file).includes('id="' + anchor + '"'), 'a link goes to ' + m[1] + ', and that page has no such part');
  }
});

test('the built page is built the house way: the ship gate', () => {
  assert.ok(!/<!--([A-Z0-9-]+)--><!--\/\1-->/.test(built), 'an empty marker');
  const r = STANDARD.check(built);
  assert.equal(r.pass, true, r.rules.filter((x) => !x.pass).map((x) => x.id + ' ' + x.name + ': ' + x.why).join(' | '));
  assert.ok(built.includes(read('vendor/house-standard/kit/house.css').trim()), 'the house style sheet is on the page whole');
  // the first screen sells: one headline, the one action, a way to the products, and the product drawn at work
  const hero = built.slice(built.indexOf('<header class="hero"'), built.indexOf('</header>'));
  for (const part of ['<canvas id="crystal"', '<h1>AI you own, for work that has to be <em>right.</em></h1>', '<a class="btn primary" href="#start">Start with one job</a>', '<a class="btn ghost" href="#products">See the products</a>', '<svg class="hw vg"']) assert.ok(hero.includes(part), 'the first screen has no ' + part);
  assert.equal(count(built, '<h1'), 1, 'one headline on the page');
  // the one action is the same wherever it is offered: the bar, the first screen and the service all lead to the close
  assert.equal(count(built, ' href="#start">Start with one job</a>'), 3);
  // the working tool is whole, in its own part of the page: the boxes, the button to run it, and the ways to take the result away
  const demo = built.slice(built.indexOf('<section class="pad alt" id="demo">'), built.indexOf('<section class="pad" id="compare">'));
  assert.match(demo, /<div class="glass" id="check">/);
  for (const part of ['<textarea id="chk-source"', '<textarea id="chk-claims"', '<button class="btn primary" id="chk-run" type="button">Check it</button>', 'id="chk-copy"', 'id="chk-save"', 'id="chk-verify"', 'id="net-chip"']) assert.ok(demo.includes(part), 'the working tool has no ' + part);
  // each product on the shelf is drawn at work, and each has one way in
  const shelf = built.slice(built.indexOf('<section class="pad alt" id="products">'), built.indexOf('<section class="pad" id="services">'));
  assert.equal(count(shelf, '<article class="prod'), 8); assert.equal(count(shelf, '<svg class="vg" viewBox="0 0 520 320" role="img" aria-label="'), 8);
  assert.equal(count(shelf, '<div class="go">'), 8);
});

test('a twelve-year-old can read it: the reading-age check, on the page and on every word the checker can show', () => {
  const r = PLAIN.check(built);
  assert.equal(r.pass, true, r.rules.filter((x) => !x.pass).map((x) => x.id + ' ' + x.name + ': ' + x.why).join(' | '));
  assert.deepEqual(r.measured.all.jargon, [], 'no trade word anywhere on the page, behind a click or not');
  // the checker writes its words when it runs, so they are read here from its own list: every line it can show
  const lines = [];
  const take = (x) => { if (typeof x === 'string') lines.push(x); else if (Array.isArray(x)) x.forEach(take); else if (x && typeof x === 'object') Object.values(x).forEach(take); };
  take(Object.fromEntries(Object.entries(WORDS).filter(([, v]) => typeof v !== 'function')));
  for (const made of [WORDS.checked(1, 3), WORDS.checked(12, 40), WORDS.read(1, 1), WORDS.read(68, 2), WORDS.sentSome(2), WORDS.copy.source(1, 'ab12cd34ef56'), WORDS.copy.source(40, 'ab12cd34ef56'), WORDS.copy.engine('67a9bf1100e0', 'a8efc8972bea'), WORDS.receipt.holds(0), WORDS.receipt.holds(3)]) lines.push(made);
  assert.ok(lines.length >= 45, 'the checker\'s lines were found (' + lines.length + ')');
  assert.ok(lines.includes('The source does not say these words. The checker will not back this claim.') && lines.includes('The source says it. Here is the line.'));
  for (const l of lines) assert.ok(!/undefined|NaN|\[object/.test(l), 'a line that was not finished: ' + l);
  const said = PLAIN.check('<body>' + lines.map((l) => '<p>' + l.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</p>').join('') + '</body>');
  assert.equal(said.pass, true, said.rules.filter((x) => !x.pass).map((x) => x.id + ' ' + x.name + ': ' + x.why).join(' | '));
  assert.deepEqual(said.measured.all.jargon, []);
  // the words of the example it opens with are plain too
  const ex = PLAIN.check('<body>' + (EXAMPLE.source + '\n' + EXAMPLE.claims).split('\n').map((l) => '<p>' + l + '.</p>').join('') + '</body>');
  assert.deepEqual(ex.measured.all.jargon, []);
});

test('the checker is Sovereign Law\'s own engine, taken whole and byte for byte; this site rebuilds none of it', () => {
  assert.ok(SLP && /^[0-9a-f]{40}$/.test(SLP.commit) && SLP.repo === 'sjgant80-hub/sovereign-law', 'Sovereign Law is pinned to a commit');
  // the engine's own list of its files, and this site's pins of the same files, agree file for file
  const files = Object.entries(MAN.files);
  assert.equal(files.length, 25); assert.equal(MAN.count, 25);
  for (const [f, want] of files) {
    assert.equal(SLP.files['kernels/defensible/' + f], want, f + ' is pinned to another file than the engine\'s list names');
    assert.equal(createHash('sha256').update(readFileSync(join(root, 'vendor/sovereign-law/kernels/defensible', f))).digest('hex'), want, f + ' on this site is not the engine\'s file');
  }
  // the same engine in all three places: Sovereign Compliance's own list of the engine's files is Sovereign Law's, file for file
  assert.deepEqual(COMP_MAN.files, MAN.files, 'Sovereign Compliance carries another engine: the page says it is the same checker in three places');
  assert.ok(words(built).includes('One engine, in three places.'));
  // its name, as Sovereign Law's console works it out, is on the page and in every receipt made here
  const id = createHash('sha256').update(JSON.stringify(MAN.files), 'utf8').digest('hex').slice(0, 32);
  assert.equal(C.engineOf(MAN).kernels, id);
  assert.ok(count(words(built), id.slice(0, 12)) >= 2, 'the engine\'s name is on the page beside the checker and beside the drawing');
  assert.equal(C.check({ claims: EXAMPLE.claims, docs: C.sourceDocs(EXAMPLE.source), engine: C.engineOf(MAN) }).receipt.engine.kernels, id);
  // the adapter imports the engine and nothing else; the page's code imports the adapter and nothing else that decides
  const imports = (f) => [...read(f).matchAll(/(?:^|\n)\s*import\s[^'"\n]*?from\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
  for (const spec of imports('site/kernel/claimcheck.mjs')) assert.ok(spec.startsWith('../../vendor/sovereign-law/kernels/defensible/'), 'the adapter imports ' + spec);
  assert.ok(imports('site/kernel/claimcheck.mjs').length >= 5);
  assert.deepEqual(imports('site/front-check.mjs'), ['./kernel/claimcheck.mjs']);
  assert.ok(read('site/front.mjs').includes("import('./front-check.mjs')"), 'the page starts the checker');
});

test('the checker takes the visitor\'s own words, shows them as text, sends nothing, and lets the result be taken away', () => {
  // the example it opens with ends three different ways: a line cited, a claim refused, a half-quote the source denies
  const r = C.check({ claims: EXAMPLE.claims, docs: C.sourceDocs(EXAMPLE.source), engine: C.engineOf(MAN) });
  assert.deepEqual(r.claims.map((c) => c.verdict), ['supported', 'refused', 'negated']);
  for (const v of ['supported', 'negated', 'refused', 'unread', 'long', 'empty', 'over']) assert.ok(Array.isArray(WORDS.verdict[v]) && WORDS.verdict[v].length === 2, 'the checker has no words for ' + v);
  // the only places a visitor can put words or files: the checker's two boxes and two file pickers, and the three
  // boxes of the note they send from their own email
  const body = shown(page);
  assert.deepEqual([...body.matchAll(/<textarea\b[^>]*\sid="([^"]+)"/g)].map((m) => m[1]), ['chk-source', 'chk-claims', 'brief-job']);
  assert.equal(count(body, '<textarea'), 3);
  assert.deepEqual([...body.matchAll(/<input\b[^>]*>/g)].map((m) => [/\sid="([^"]+)"/.exec(m[0])[1], /\stype="file"/.test(m[0]), /\shidden>/.test(m[0])]), [['chk-file', true, true], ['chk-receipt', true, true], ['brief-name', false, false], ['brief-firm', false, false]]);
  // the note is written into a mail link by the page, and opened in the visitor's own email: the page's own code has no way to send it
  const entry = read('site/front.mjs');
  assert.ok(entry.includes("const TO = 'mailto:simon@ai-nativesolutions.com';") && entry.includes('brief.go.href = note();'));
  assert.ok(!/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\.postMessage\(|\.submit\(/.test(entry), 'the page\'s entry code can send');
  // a visitor's words reach the page as text, never as markup
  const wiring = read('site/front-check.mjs');
  assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function\(/.test(wiring), 'the checker writes markup');
  // the one thing it fetches is the list of the engine's own hashes, from this site; it has no way to send
  assert.deepEqual([...wiring.matchAll(/\bfetch\(([^)]*\))/g)].map((m) => m[1]), ["new URL('../vendor/sovereign-law/kernels/defensible/VENDOR-HASHES.json', import.meta.url)"]);
  for (const f of ['site/front-check.mjs', 'site/kernel/claimcheck.mjs']) assert.ok(!/XMLHttpRequest|sendBeacon|WebSocket|EventSource|\.postMessage\(|method:\s*'POST'/.test(read(f)), f + ' can send');
  // and the result leaves only by the visitor's own hand: a copy, or a file saved on their computer
  assert.ok(wiring.includes('navigator.clipboard.writeText(') && wiring.includes('URL.createObjectURL(new Blob(') && wiring.includes('download: RECEIPT_NAME'));
  assert.equal(RECEIPT_NAME, 'claim-check-receipt.json');
  for (const label of ['Copy the result', 'Download the receipt', 'Check a receipt', 'Load a file', 'Start again']) assert.ok(body.includes('>' + label + '</button>'), 'no button says: ' + label);
  // it says that nothing left only when the counter says so
  assert.ok(wiring.includes('S.sent === 0 ? WORDS.sentNone : WORDS.sentSome(S.sent)') && wiring.includes('if (S.sent === 0) lines.push(WORDS.copy.local)'));
  // the question box that was here is on the long version; this page no longer carries its code
  assert.ok(!existsSync(join(root, 'site/front-ask.mjs')) && !built.includes('ask-chips'));
});

test('every number on the page is the one its record gives', () => {
  const text = words(built), V = flag('the-verifier-set'), Cr = flag('the-crystal'), K = flag('the-climb'), S = flag('the-seed'), L = flag('the-distillation');
  const x = (b, key) => b.extra.find((e) => e.key === key);
  const LAW = json('vendor/sovereign-law/data/run.json'), BOX = json('vendor/ai-black-box/data/run.json').summary.b2, REV = json('vendor/git-revert-for-ai/data/run-e1.json'), RR = FACTS.realReceipt;
  const W = json('site/data/witness.json').kernels, gate = W.reduce((a, k) => [a[0] + k.killed, a[1] + k.total], [0, 0]), own = W.find((k) => k.file === 'site/kernel/claimcheck.mjs');
  const EST = json('site/data/estate.json');
  // the records the page draws on say their runs are published; a run that is not would read "sealing now" instead
  assert.equal(json('vendor/sovereign-law/data/published.json').run, true);
  assert.equal(json('vendor/ai-black-box/data/published.json').run, true);
  assert.ok(json('vendor/git-revert-for-ai/data/published.json').parts.includes('e1'));
  assert.ok(own && own.killed === own.total && own.total > 0, 'the checker\'s own part is gated, and clean');
  const gone = REV.people.filter((p) => p.erased === true && p.proved === true).length;
  for (const said of [
    // the case: an AI alone, then with the checker
    `${x(V, 'unanswerable').value} → ${x(V, 'unanswerable').after} Made-up answers. We asked ${x(V, 'unanswerable').of} questions that have no answer.`,
    `${V.headline.was} → ${V.headline.now} Handled right, out of ${V.headline.of}. Alone it got ${V.headline.was}. With the checker it got ${V.headline.now}. For ${x(V, 'unanswerable').of} of them, the right thing was to say “I can’t tell”.`,
    `${x(Cr, 'forged').value} /${x(Cr, 'forged').of.toLocaleString('en-GB')} Fakes that got through. We threw ${x(Cr, 'forged').of.toLocaleString('en-GB')} fake answers to sums at the checker.`,
    // the four divisions, each with its own record
    `${LAW.sample.citations} quotes across ${LAW.sample.docs} test papers. ${LAW.sample.invented} made up.`,
    compOn ? `${COMP.sample.by.total} duties across ${COMP.s4.standards} standards. In its test: ${COMP.sample.by.evidenced} matched to proof, ${COMP.sample.by.refused} refused, ${COMP.sample.by.toAPerson} sent to a person.` : 'Its newest run is sealing now',
    `A small AI made there got ${RR.vsBase.node} of ${RR.probes} right on a test it had never seen. The AI it grew from got ${RR.vsBase.base}. A bigger AI got ${RR.vsBigger.other}: ours lost.`,
    `${gone} of ${REV.people.length} test customers erased, and proven gone.`,
    `${BOX.caught.toLocaleString('en-GB')} of ${BOX.tampers.toLocaleString('en-GB')} changes to an AI’s record caught.`,
    `${gate[0]} of ${gate[1]} planted faults caught in this site’s own ${W.length} cores.`,
    `In this site’s own ${W.length} cores, ${gate[0]} of ${gate[1]} breaks were caught. In the checker’s own core, ${own.killed} of ${own.total}.`,
    // one core, three places
    ISO.live === true ? `${Object.keys(MAN.files).length} /${MAN.count} Files of the engine, the same in all three places, byte for byte.` : `${Object.keys(MAN.files).length} /${MAN.count} Files of the engine, the same. This page runs Sovereign Law’s own, byte for byte.`,
    // one core, three places: what the engine would not call itself in Sovereign Law, and the standards it reads as data in Sovereign Compliance
    `${LAW.sample.by['For a person']} /${LAW.sample.docs} Test papers sent to a person. In Sovereign Law, the engine would not call them itself.`,
    compOn ? `${json('vendor/sovereign-compliance/data/regimes/index.json').sets.length} Standards in Sovereign Compliance. A new one is a new data file: the engine is not touched.` : 'The same checker, in three places.',
    'Make a receipt on this page, and one in Sovereign Law. Both name the same engine.',
    `This site carries ${PINS.sources.reduce((n, s) => n + Object.keys(s.files).length, 0)} files that way.`,
    `Sovereign Law’s own: ${Object.keys(MAN.files).length} files, taken byte for byte.`,
    // what was built, and when each score was read
    `How much we have built. ${EST.nodes.length.toLocaleString('en-GB')} public builds`,
    `counted on ${longDate(EST.generated)}`,
    `The five small-AI scores were read on ${longDate(FL.read)}. Sovereign Law’s are from its run of ${longDate(LAW.at)}.` + (compOn ? ` Sovereign Compliance’s are from its run of ${longDate(COMP.at)}.` : ''),
    `${K.headline.was} → ${K.headline.now} right, on ${K.headline.of} problems.`,
    `${Cr.headline.was} → ${Cr.headline.now} right, on ${Cr.headline.of} problems.`,
    `${V.headline.was} → ${V.headline.now} right, of ${V.headline.of} problems.`,
    `${x(S, 'sealed').value} of ${x(S, 'sealed').of} pieces passed. ${x(S, 'dissolved').value} failed and were thrown away.`,
    `${Math.round((100 * FL.reuse.taken) / (FL.reuse.taken + FL.reuse.worked))}% of its reading kept, in a speed test`,
  ]) assert.ok(text.includes(said), 'the page does not say: ' + said);
  // the mint's sentence says it lost to the bigger AI: the record must still say so, and the loss is shown in red
  assert.ok(RR.vsBase.node > RR.vsBase.base && RR.vsBigger.other > RR.vsBigger.node);
  assert.ok(built.includes(`<span class="bad">A bigger AI got ${RR.vsBigger.other}: ours lost.</span>`));
  // a failed goal is on the page in red: the small-AI builds', and Sovereign Law's own, word for word from its record
  for (const b of FL.builds.filter((b) => b.claims.fail > 0)) assert.ok(built.includes(`<span class="bad">${b.claims.fail} of its ${b.claims.n} goals failed.`), b.name + '\'s failed goal is shown in red');
  assert.ok(LAW.s3.reds.length >= 1 && text.includes(`Sovereign Law’s own record lists ${LAW.s3.reds.length}:`));
  // Sovereign Compliance's figures add up, and its own open red is shown in red, from its record
  assert.equal(COMP.sample.by.evidenced + COMP.sample.by.refused + COMP.sample.by.toAPerson, COMP.sample.by.total);
  if (compOn && COMP.s5.hard.found < COMP.s5.hard.planted) assert.ok(built.includes(`<span class="bad">it found ${COMP.s5.hard.found} of ${COMP.s5.hard.planted} proofs that were written in other words.</span>`), 'Sovereign Compliance\'s open red is not on the page');
  for (const red of LAW.s3.reds) assert.ok(built.includes(`<span class="bad">“${red.text}”</span>`), 'Sovereign Law\'s failed goal is not shown as its record words it: ' + red.text);
  if (L.headline) {
    assert.ok(text.includes(`${L.headline.was} → ${L.headline.now}`), 'the learning test\'s score is on the page');
    // which round the score is from, and whether it was kept, as the record has them: never "first" after the first
    const round = FL.loop && FL.loop.round, dropped = Boolean(FL.loop) && FL.loop.verdict.some((v) => v.pass === false);
    assert.equal(text.includes('Its first real test.'), round === 1, 'the page calls the test the first only when it is round 1');
    if (round > 1) assert.ok(text.includes(`Its real test, round ${round}.`) && text.includes('before this round of study'));
    assert.equal(text.includes('It did not get better, so that round was dropped and the learning stopped.'), dropped, 'a dropped round is said to be dropped, and only then');
    assert.ok(!text.includes('has been run once') || round === 1, 'run once, only after one round');
  }
  else { assert.ok(text.includes('Its first real test is running now.') && text.includes('sealing now'), 'the learning test says it is still running'); assert.ok(!/Its first real test\. On \d+ new problems/.test(text), 'no score is given before it lands'); }
  // every result card names where its proof is: one of the estate's own live pages, or the pinned commit of the public
  // repository the engine was taken from
  const stats = [...shown(built).matchAll(/<div class="stat reveal"[^>]*>[\s\S]*?<\/a><\/div>/g)].map((m) => m[0]);
  assert.ok(stats.length >= 8);
  const pinned = PINS.sources.filter((s) => s.commit && DOORS.doors.some((d) => d.repo === s.repo && d.public === true)).map((s) => 'https://github.com/' + s.repo + '/tree/' + s.commit + '/');
  assert.ok(pinned.length >= 1 && pinned.some((p) => p.includes('/sovereign-law/')));
  for (const s of stats) {
    const m = /<a class="src" href="([^"]+)">/.exec(s);
    assert.ok(m, 'a result with no proof one click away');
    assert.ok(/^https:\/\/sjgant80-hub\.github\.io\/[a-z-]+\/(#[a-z]+)?$/.test(m[1]) || pinned.some((p) => m[1].startsWith(p)), 'a result whose proof is not the estate\'s own: ' + m[1]);
  }
  assert.ok(!/[£€$]\s?\d/.test(text), 'a price on the page');
});

test('every proof the page links to is a door that opened, and what is not live yet has no link', () => {
  const body = shown(built), live = new Map(DOORS.doors.map((d) => [d.id, d]));
  assert.match(DOORS.checked, /^\d{4}-\d{2}-\d{2}$/);
  const linked = new Set();
  for (const m of body.matchAll(/href="https:\/\/sjgant80-hub\.github\.io\/([a-z0-9-]+)\/[^"]*"/g)) {
    linked.add(m[1]);
    assert.ok(live.has(m[1]) && live.get(m[1]).live === true, 'the page links to ' + m[1] + ', which the doors record does not show as answering');
  }
  // the products the four divisions stand on are each linked
  for (const id of ['sovereign-law', 'ai-black-box', 'git-revert-for-ai', 'fallforgemint', 'witness']) assert.ok(linked.has(id), id + ' is not linked from the page');
  // a link to a repository goes only to one GitHub shows to everyone, at the commit pinned
  for (const m of body.matchAll(/href="https:\/\/github\.com\/(sjgant80-hub\/[a-z0-9-]+)\/([^"]*)"/g)) {
    const d = DOORS.doors.find((x) => x.repo === m[1]);
    assert.ok(d && d.public === true, 'the page links to ' + m[1] + ', which the doors record does not show as public');
    const pin = PINS.sources.find((s) => s.repo === m[1]);
    assert.ok(pin && m[2].startsWith('tree/' + pin.commit + '/'), 'a repository link that is not pinned to the commit vendored');
  }
  // Sovereign Compliance: linked once its door opens; until then it is shown as sealing, in gold, with no link at all
  const iso = live.get('sovereign-compliance');
  assert.ok(iso && iso.wait === true);
  assert.equal(linked.has('sovereign-compliance'), iso.live === true);
  if (iso.live !== true) {
    assert.ok(!body.includes('sovereign-compliance'), 'a page that did not answer is on the front door');
    assert.ok(body.includes('Sovereign Compliance: <span class="tag gd">sealing now</span>') && body.includes('<div class="use wait"><b>Sovereign Compliance</b>'));
    assert.ok(words(built).includes('Sovereign Compliance is not live yet. Its page opens when its tests are in. Until then it has no link here.'));
  } else {
    assert.ok(body.includes('>Open Sovereign Compliance →</a>') && body.includes('<a class="use" href="' + iso.url + '"><b>Sovereign Compliance</b>') && words(built).includes('Each product named on this page is live.'));
    assert.ok(!body.includes('sealing now</span></span>') && !body.includes('<div class="use wait">'), 'a live product is still shown as sealing');
  }
  assert.ok(words(built).includes('opened when we last asked, on ' + longDate(DOORS.checked) + '.'));
});

test('the two walks of the page are said as their records have them: a real browser\'s, and the simulated buyers\'', () => {
  const WL = json('site/data/walk-live.json'), WR = json('site/data/walk.json'), text = words(built);
  // the browser's walk: what it walked, each step, and the browser's own count of requests
  assert.equal(WL.url, 'https://www.ai-nativesolutions.com/', 'the record is of the live page');
  assert.equal(WL.steps.length, WL.total); assert.equal(WL.steps.filter((s) => s.passed === true).length, WL.passed);
  assert.ok(WL.total >= 30, 'the walk uses the whole page');
  assert.ok(text.includes(`On ${longDate(WL.at)} a real browser used the live page as a visitor would. ${WL.passed} of ${WL.total} steps passed. It saw ${WL.requests} requests: ${WL.toAnotherSite} to another site, and ${WL.carryingAnythingUp} that carried anything up.`));
  assert.equal(built.includes('<span class="bad">' + WL.passed + ' of ' + WL.total + ' steps passed.</span>'), WL.passed !== WL.total, 'a walk that did not pass whole is shown in red, and only then');
  assert.equal(WL.engine, C.engineOf(MAN).kernels.slice(0, 12), 'the walk met the engine this build carries');
  // the simulated buyers: who read, how many points, and what became of them, counted from the record
  assert.equal(WR.v, 'ai-nativesolutions-walk/3');
  assert.ok(WR.readers.length >= 4 && WR.fixed.every((f) => typeof f === 'string' && f.length > 30) && WR.not_real.every((n) => n.point && n.why && n.why.length > 30) && WR.waiting_on_the_owner.every((w) => typeof w === 'string' && w.length > 20));
  assert.ok(WR.raised >= WR.fixed.length, 'more fixes than points raised');
  assert.ok(text.includes(`On ${longDate(WR.at)} ${WR.readers.length} AI readers read ${WR.before_redraw ? 'the page as it stood before it was redrawn on ' + longDate(WR.before_redraw) : 'this page'} cold: ${WR.readers.join(', ')}. They are not customers. They raised ${WR.raised} points, and each was checked against the page and its records. ${WR.fixed.length} fixes were made. ${WR.not_real.length} did not hold, and the record says why. ${WR.waiting_on_the_owner.length} questions wait for the owner, and are listed.`));
  // each record holds exactly the fields it is meant to, and no address or path of any machine
  assert.deepEqual(Object.keys(WL).sort(), ['_rule', 'at', 'carryingAnythingUp', 'engine', 'outsideLinksOpened', 'pass', 'passed', 'requests', 'scriptErrors', 'steps', 'toAnotherSite', 'total', 'url', 'v']);
  // (a walk made before the page was redrawn carries the day of the redraw, so the page can say which page was read)
  assert.deepEqual(Object.keys(WR).filter((k) => k !== 'before_redraw').sort(), ['also_fixed', 'at', 'fixed', 'not_real', 'note', 'page', 'raised', 'readers', 'v', 'waiting_on_the_owner', 'waiting_since']);
  if (WR.before_redraw !== undefined) assert.match(WR.before_redraw, /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/);
  for (const s of WL.steps) assert.deepEqual(Object.keys(s).sort(), ['passed', 'step']);
  for (const f of ['site/data/walk-live.json', 'site/data/walk.json']) assert.ok(!/localhost|127[.]0[.]0[.]1|[A-Z]:[\\/]|[/]Users[/]|[/]home[/]/.test(read(f)), f + ' holds an address or a path of a machine');
});

test('both credits are on the page word for word, in the footer and where the page says how it is built', () => {
  assert.equal(FACTS.credits.konomi + '.', KONOMI); assert.equal(FACTS.credits.garyDSIGEP, GEP);
  const text = words(built), foot = words('<body>' + built.slice(built.indexOf('<footer>'), built.indexOf('</footer>')));
  const how = built.slice(built.indexOf('<details class="honest reveal" id="built">')); const blueprint = words('<body>' + how.slice(0, how.indexOf('</details>')));
  for (const line of [KONOMI, GEP]) {
    assert.ok(count(text, line) >= 2, 'not on the page twice: ' + line);
    assert.equal(count(foot, line), 1, 'not in the footer: ' + line);
    assert.equal(count(blueprint, line), 1, 'not where the page says how it is built: ' + line);
  }
  assert.ok(blueprint.includes(FACTS.credits.garyDSI), 'the paper the work draws on is still named in full, beside the credits');
  // wherever Gary W. Floyd is named, his full credit follows
  for (const m of text.matchAll(/Gary W\. Floyd/g)) assert.ok(/Lumiea Systems Research Division/.test(text.slice(m.index, m.index + 110)));
});

test('one way in: the email address, the same one everywhere, with no form that posts and no older address', () => {
  const MAIL = 'simon@ai-nativesolutions.com';
  const links = [...shown(built).matchAll(/href="mailto:([^"?]+)(\?subject=[^"]*)?"/g)];
  assert.ok(links.length >= 2, 'the address is a link on the note a visitor writes, and the big line at the close');
  for (const m of links) { assert.equal(m[1], MAIL); assert.ok(m[2] && m[2].length > 12, 'each mail link carries a subject line'); }
  assert.ok(words(built).includes(MAIL), 'the address is on the page as words a person can copy');
  // the bar stays on every screen, the first one too: its one button leads to the close, where the note and the address are
  assert.match(built, /<div class="topbar">[\s\S]*?<a class="btn primary" href="#start">Start with one job<\/a>\s*<\/div>/);
  assert.match(built, /<a class="btn primary" id="brief-go" href="mailto:simon@ai-nativesolutions\.com\?subject=[^"]+">Write the email for me<\/a>/);
  // nothing on the page posts anything: the only form is the one that closes the counter's box
  assert.deepEqual([...built.matchAll(/<form\b[^>]*>/g)].map((m) => m[0]), ['<form method="dialog">']);
  // the close: the address itself is the big line
  assert.match(built, /<a class="bigmail" href="mailto:simon@ai-nativesolutions\.com\?subject=[^"]+">simon@ai-nativesolutions\.com<\/a>/);
  // what the files for AI readers quote from this page is still on it (the daily receipts check re-opens the live page)
  const offers = json('agent/data/agent.json').offers.filter((o) => o.page === 'https://www.ai-nativesolutions.com/' && o.mustSay);
  assert.ok(offers.length >= 1, 'an offer points at the front door');
  for (const o of offers) assert.ok(words(built).includes(o.mustSay), 'the offer "' + o.name + '" quotes a line this page no longer has: ' + o.mustSay);
  // no older address anywhere a visitor or an AI reader lands (the retired pages in legacy/ are kept as they were)
  for (const f of ['index.html', 'deep.html', 'explainer.html', 'credits/index.html', 'talk.html', 'konomi.html', 'classic.html', 'os.html', 'ai.html', 'llms.txt', 'llms-full.txt', 'manifest.json', 'agent/facts.json']) {
    assert.ok(!/@gmail\.com/.test(read(f)), f + ' still shows an older address');
  }
});

test('for AI readers: the page points at their files, carries the same facts as data, and both faces print one set of numbers', async () => {
  const A = (await import('../agent/kernel.mjs')).default, { agentFacts } = await import('../scripts/records.mjs');
  const { facts, n, problems } = agentFacts(root);
  assert.deepEqual(problems, []);
  // the head: where the files for AI readers are, and no address outside this site
  const head = built.slice(0, built.indexOf('</head>'));
  assert.match(head, /<link rel="alternate" type="text\/plain" href="llms\.txt" title="[^"]+">/);
  assert.match(head, /<link rel="alternate" type="application\/json" href="agent\/facts\.json" title="[^"]+">/);
  for (const f of ['llms.txt', 'llms-full.txt', 'ai.html', 'agent/facts.json', 'manifest.json']) assert.ok(existsSync(join(root, f)), f);
  assert.match(built.slice(built.indexOf('<footer')), /<a href="ai\.html">For AI readers<\/a>/);
  assert.match(read('deep.html').slice(0, read('deep.html').indexOf('</head>')), /<link rel="alternate" type="text\/plain" href="llms\.txt"/);
  // the same facts as structured data: one block, in the head, exactly the graph the agent face's kernel builds. It is
  // data, not code: the only script the page runs is still its one module, from this site
  const scripts = [...built.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  assert.deepEqual(scripts.map((m) => m[1].trim()), ['type="application/ld+json"', 'type="module" src="site/front.mjs"']);
  assert.equal(scripts[1][2], '', 'the module has no inline code');
  assert.ok(built.indexOf(scripts[0][0]) < built.indexOf('</head>'), 'the data block is in the head');
  assert.equal(scripts[0][0], A.ldBlock(facts));
  const graph = JSON.parse(scripts[0][2])['@graph'];
  assert.equal(graph[0]['@type'], 'Organization');
  assert.deepEqual(graph[0].department.map((d) => d.name), ['Legal', 'Governance', 'AI', 'Trust'].map((x) => 'AI Native Solutions: ' + x), 'the four divisions');
  assert.ok(graph.slice(1).every((x) => x['@type'] === 'SoftwareApplication' && /^https:\/\//.test(x.url)));
  assert.ok(!/"@type"\s*:\s*"(?:Offer|AggregateOffer)"|"price/i.test(scripts[0][2]), 'no Offer and no price');
  // each product the data names is one the page links to, or one the doors record shows as answering
  for (const x of graph.slice(1)) assert.ok(DOORS.doors.some((d) => d.url === x.url && d.live === true), x.name + ' is on the doors record as answering');
  // one set of numbers: what this page prints for each division is what the files for AI readers print
  const text = words(built), llms = read('llms.txt');
  const both = (here, there) => { assert.ok(text.includes(here), 'the front door: ' + here); assert.ok(llms.includes(there), 'llms.txt: ' + there); };
  both(n.law.quotes + ' quotes across ' + n.law.docs + ' test papers. ' + n.law.invented + ' made up.', 'in ' + n.law.quotes + ' quotes across ' + n.law.docs + ' test papers: ' + n.law.invented + '.**');
  both(n.rules.duties + ' duties across ' + n.rules.standards + ' standards. In its test: ' + n.rules.evidenced + ' matched to proof, ' + n.rules.refused + ' refused, ' + n.rules.toPerson + ' sent to a person.',
    'of ' + n.rules.duties + ' duties it matched ' + n.rules.evidenced + ' to their proof, refused ' + n.rules.refused + ' that had none, and sent ' + n.rules.toPerson + ' to a person.');
  both('got ' + n.mint.node + ' of ' + n.mint.probes + ' right on a test it had never seen. The AI it grew from got ' + n.mint.base + '. A bigger AI got ' + n.mint.bigger + ': ours lost.',
    'The minted model got ' + n.mint.node + ' of ' + n.mint.probes + ' right. The model it was made from got ' + n.mint.base + ', so it beat it. A bigger model got ' + n.mint.bigger + ': ours lost that one');
  both(n.revert.gone + ' of ' + n.revert.people + ' test customers erased, and proven gone.', 'and proven gone: ' + n.revert.gone + ' of ' + n.revert.people + '.**');
  both(n.box.caught + ' of ' + n.box.tampers + ' changes to an AI’s record caught.', 'caught by The AI Black Box: ' + n.box.caught + ' of ' + n.box.tampers + '.**');
  both(n.gate.killed + ' of ' + n.gate.total + ' planted faults caught in this site’s own ' + n.gate.cores + ' cores.', 'own ' + n.gate.cores + ' kernels: ' + n.gate.killed + ' of ' + n.gate.total + '.**');
  both(n.engine.short, n.engine.id);
  both('found ' + n.rules.hard.found + ' of ' + n.rules.hard.planted + ' proofs that were written in other words.', 'It found ' + n.rules.hard.found + ' of ' + n.rules.hard.planted + ' proofs that were written in other words.');
  for (const red of n.law.redList) both('“' + red + '”', '“' + red + '”');
  // and the gate record states its own sum in one line, the line the daily receipt check looks for
  assert.equal(json('site/data/witness.json').sum, n.gate.killed + ' of ' + n.gate.total + ' planted faults caught, in ' + n.gate.cores + ' kernels');
  assert.equal(facts.figures.find((g) => g.id === 'sitegate').check.has, '"sum": "' + json('site/data/witness.json').sum + '"');
});
