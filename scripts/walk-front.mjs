#!/usr/bin/env node
// ai-nativesolutions · scripts/walk-front.mjs — the front door, used the way a visitor uses it, in a real headless
// Chrome with a profile of its own (scripts/chrome.mjs, carried byte for byte from sjgant80-hub/sovereign-law@837a5e0:
// sha256 1e72901e48438642e83be5f06964a583e2318bf817c5c32edfedce3dfdf08e30). It runs the checker on the example and on
// words of its own, loads a PDF as the source, copies the result, saves the receipt, checks that receipt again, checks
// a tampered copy, and looks at the page on a phone. The browser itself writes down every request the page makes, so
// "nothing left your computer" has a witness that is not the page.
//   node scripts/walk-front.mjs --url <url> [--out <file.json>] [--shots <dir>] [--record <file.json>]
// --out writes everything the walk saw; --record writes the short public record the page cites (site/data/walk-live.json):
// what was walked, when, each step and whether it passed, and the browser's count of requests. It holds no timing, so
// the same page walked again gives the same record. A step passes only on an explicit true.
import { chrome, sleep } from './chrome.mjs';
import { writeFileSync, mkdirSync, readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const URL_ = arg('--url', 'http://127.0.0.1:8907/index.html'), OUT = arg('--out', null), SHOTS = arg('--shots', null), RECORD = arg('--record', null);
const origin = new URL(URL_).origin;
const MAN = JSON.parse(readFileSync(join(root, 'vendor/sovereign-law/kernels/defensible/VENDOR-HASHES.json'), 'utf8'));
const ENGINE = createHash('sha256').update(JSON.stringify(MAN.files), 'utf8').digest('hex').slice(0, 32);
const PDF = join(root, 'fall-os-deck.pdf');
const work = mkdtempSync(join(tmpdir(), 'front-walk-'));
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const steps = [], result = { url: URL_, origin, at: new Date().toISOString().slice(0, 10), engine: ENGINE.slice(0, 12) };
const step = async (name, fn) => {
  let ok, why;
  try { ok = await fn(); } catch (e) { ok = false; why = e.message; }
  if (ok !== true && why === undefined && ok !== false) why = JSON.stringify(ok).slice(0, 300);
  steps.push({ name, ok: ok === true, ...(why ? { why } : {}) });
  console.log((ok === true ? 'OK    ' : 'FAIL  ') + name + (why ? '  -> ' + why : ''));
  return ok === true;
};
const rows = (c) => c.run('[...document.querySelectorAll("#chk-out .chk-row")].map((r) => ({ tag: r.querySelector(".tag").textContent, claim: r.querySelector(".chk-claim").textContent, why: r.querySelector(".chk-why").textContent, lines: [...r.querySelectorAll(".chk-line")].map((l) => ({ at: l.querySelector(".chk-at").textContent, text: l.lastChild.textContent })) }))');
const setBoxes = (c, source, claims) => c.run(`(() => { document.querySelector('#chk-source').value = ${JSON.stringify(source)}; document.querySelector('#chk-claims').value = ${JSON.stringify(claims)}; })()`);
const offOrigin = (list) => list.filter((r) => { try { return new URL(r.url).origin !== origin; } catch { return true; } });

const c = await chrome({ width: 1366, height: 800 });
try {
  await c.goto(URL_);
  await step('the checker starts by itself and shows the example checked', () => c.until('document.querySelectorAll("#chk-out .chk-row").length === 3', 30));
  await step('the page loads with no script error', () => c.problems.length === 0 || c.problems);
  await step('the first screen shows the promise, the one thing to do, and the product at work', async () => { const v = await c.run('(() => { const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.top < innerHeight; }; return { headline: seen(document.querySelector("h1")), action: seen(document.querySelector(".hero .btn.primary")), drawing: seen(document.querySelector(".hero svg.hw")) }; })()'); result.firstScreen = v; return v.headline && v.action && v.drawing || v; });
  await step('the first screen says what the company is (the headline and one plain line)', () => c.run('/AI you own, for work that has to be right\\./.test(document.querySelector("h1").textContent) && /legal, compliance and operations teams/.test(document.querySelector(".hero .sub").textContent)'));

  // --- the example it opens with: three claims, three different endings ---
  const first = await rows(c); result.example = first.map((r) => r.tag);
  await step('the example shows a line cited, a claim refused and a half-quote to read', () => JSON.stringify(result.example) === JSON.stringify(['Supported', 'Refused', 'Read the line']) || result.example);
  await step('a supported claim shows the source\'s own line, with where it is', () => first[0].lines.length === 1 && first[0].lines[0].text === 'The tenant must give two months\u2019 notice in writing.' && first[0].lines[0].at === 'line 2' || first[0]);
  await step('a refused claim shows no line at all', () => first[1].lines.length === 0 && /does not say these words/.test(first[1].why) || first[1]);
  await step('a half-quote the source denies is marked as coming after a "not"', () => first[2].lines.length === 1 && /after a \u201cnot\u201d/.test(first[2].lines[0].at) && /not liable/.test(first[2].lines[0].text) || first[2]);
  result.state = await c.run('document.querySelector("#chk-state").textContent');
  await step('it says how many claims it checked, and where', () => /^Checked 3 claims in \d+ ms, on this computer\. 1 supported, 1 refused, 1 to read\.$/.test(result.state) || result.state);
  await step('it says nothing left the computer, read from the counter', () => c.run('document.querySelector("#chk-net").textContent === "While this ran, this page sent out 0 things. Nothing left your computer."'));
  if (SHOTS) await c.shot(join(SHOTS, 'desktop-first-screen.png'));

  // --- a visitor's own words ---
  const SOURCE = 'Supply agreement, section 7.\nThe supplier shall deliver within 14 days of each order.\nLate delivery does not end this agreement.\nEither side may end it on 90 days notice.', CLAIMS = 'the supplier shall deliver within 14 days\nthe supplier shall deliver within 7 days\nEither side may end it on 90 days notice';
  await setBoxes(c, SOURCE, CLAIMS);
  await step('press Check it on words of our own: each claim gets its own answer', async () => { await c.click('chk-run'); await sleep(300); const r = await rows(c); result.own = r.map((x) => x.tag); return JSON.stringify(result.own) === JSON.stringify(['Supported', 'Refused', 'Supported']) && r[0].lines[0].text === 'The supplier shall deliver within 14 days of each order.' && r[2].lines[0].at === 'line 4' || r; });
  await step('Ctrl+Enter in a box runs the check too', async () => { await setBoxes(c, SOURCE, 'late delivery does not end this agreement'); await c.run('document.querySelector("#chk-claims").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true }))'); await sleep(300); const r = await rows(c); return r.length === 1 && r[0].tag === 'Supported' || r; });
  await setBoxes(c, SOURCE, CLAIMS); await c.click('chk-run'); await sleep(300);

  // --- taking the result away ---
  await c.run('window.__copied = null; navigator.clipboard.writeText = (t) => { window.__copied = t; return Promise.resolve(); }; window.__caps = []; (() => { const o = URL.createObjectURL.bind(URL); URL.createObjectURL = (b) => { try { b.text().then((t) => window.__caps.push(t)); } catch (e) { /* not a blob */ } return o(b); }; })()');
  await step('Copy the result: the text names each claim, its answer, the line, and the engine', async () => { await c.click('chk-copy'); if (!await c.until('window.__copied !== null', 10)) return false; const t = await c.run('window.__copied'); result.copied = t; return /^Claim check, made at www\.ai-nativesolutions\.com\n/.test(t) && /1\. SUPPORTED: /.test(t) && /2\. REFUSED: /.test(t) && t.includes('line 2: \u201cThe supplier shall deliver within 14 days of each order.\u201d') && t.includes('Engine ' + ENGINE.slice(0, 12)) && /Nothing left this computer\.$/.test(t) || t; });
  let file = null;
  await step('Download the receipt: a small file that carries the engine\'s own receipt and the source', async () => {
    await c.click('chk-save'); if (!await c.until('window.__caps.length > 0', 10)) return false;
    const text = await c.run('window.__caps[window.__caps.length - 1]'); file = JSON.parse(text);
    result.receipt = { bytes: text.length, format: file.format, kernelFormat: file.receipt.format, engine: file.receipt.engine.kernels, entries: file.receipt.entries.length, carriesSource: file.text === SOURCE, claims: file.receipt.protocol.brief.issues.map((x) => x.anchors[0]) };
    writeFileSync(join(work, 'claim-check-receipt.json'), text);
    return file.format === 'claim-check/1' && file.receipt.format === 'defensible-receipt/1' && file.receipt.engine.kernels === ENGINE && file.text === SOURCE && result.receipt.claims.length === 3 || result.receipt;
  });
  await step('the receipt names the same engine the page prints beside the checker', () => c.run(`document.querySelector('.chk-note code').textContent === ${JSON.stringify(ENGINE.slice(0, 12))} && document.querySelector('.lego .core code').textContent === ${JSON.stringify(ENGINE.slice(0, 12))}`));

  // --- checking a receipt again: from empty boxes, the file alone brings the whole check back ---
  await step('Start again empties both boxes', async () => { await c.click('chk-clear'); return await c.run('document.querySelector("#chk-source").value === "" && document.querySelector("#chk-claims").value === "" && document.querySelectorAll("#chk-out .chk-row").length === 0 && document.querySelector("#chk-copy").disabled && document.querySelector("#chk-save").disabled'); });
  await step('Check a receipt: the saved file holds, and its source and claims come back', async () => {
    await c.files('chk-receipt', [join(work, 'claim-check-receipt.json')]);
    if (!await c.until('!!document.querySelector("#chk-out .chk-receipt")', 10)) return false;
    const note = await c.run('document.querySelector("#chk-out .chk-receipt").textContent'); result.recheck = note;
    return note === 'This receipt holds. Its chain is whole. Each line it quotes reads back from the source, word for word. A fresh run gave the same record, byte for byte. It names the engine on this page. Its source and claims are back in the boxes.' && await c.run(`document.querySelector('#chk-source').value === ${JSON.stringify(SOURCE)} && document.querySelectorAll('#chk-out .chk-row').length === 3`) || note;
  });
  await step('a receipt with one word changed is caught', async () => {
    const bad = JSON.parse(JSON.stringify(file)); bad.receipt.entries[0].basis[0].text = bad.receipt.entries[0].basis[0].text.replace('14 days', '41 days');
    writeFileSync(join(work, 'tampered.json'), JSON.stringify(bad));
    await c.files('chk-receipt', [join(work, 'tampered.json')]);
    if (!await c.until('!!document.querySelector("#chk-out .chk-receipt.bad")', 10)) return false;
    result.tampered = await c.run('document.querySelector("#chk-out .chk-receipt.bad").textContent');
    return result.tampered === 'This receipt does not hold. It was changed after it was made.' || result.tampered;
  });
  await step('a file that is not a receipt is said not to be one', async () => {
    writeFileSync(join(work, 'not-a-receipt.json'), '{"hello":"world"}');
    await c.run('document.querySelector("#chk-out").replaceChildren()'); await c.files('chk-receipt', [join(work, 'not-a-receipt.json')]);
    if (!await c.until('!!document.querySelector("#chk-out .chk-receipt.bad")', 10)) return false;
    return await c.run('document.querySelector("#chk-out .chk-receipt.bad").textContent') === 'That file is not a receipt from this checker.';
  });

  // --- a file as the source: a real PDF, read on this computer by the engine's own reader ---
  await step('Load a file: a PDF is read here, and a claim is cited to its page and line', async () => {
    await c.run('document.querySelector("#chk-claims").value = "Software is going\\nthis sentence is in no file at all"');
    await c.files('chk-file', [PDF]);
    if (!await c.until('document.querySelectorAll("#chk-out .chk-row").length === 2 && !document.querySelector("#chk-files").hidden', 60)) return false;
    const r = await rows(c); result.pdf = { rows: r.map((x) => x.tag), at: r[0].lines[0] && r[0].lines[0].at, state: await c.run('document.querySelector("#chk-state").textContent') };
    return r[0].tag === 'Supported' && /^fall-os-deck\.pdf, page 1, line \d+$/.test(result.pdf.at) && r[1].tag === 'Refused' && /It read 23 pages from 1 file\./.test(result.pdf.state) && await c.run('document.querySelector("#chk-source").hidden === true && document.querySelector("#chk-names").textContent === "fall-os-deck.pdf"') || result.pdf;
  });
  await step('a receipt made from a file carries no copy of the file, and still checks against it', async () => {
    const n = await c.run('window.__caps.length'); await c.click('chk-save'); if (!await c.until(`window.__caps.length > ${n}`, 10)) return false;
    const text = await c.run('window.__caps[window.__caps.length - 1]'), f = JSON.parse(text); writeFileSync(join(work, 'pdf-receipt.json'), text);
    if (f.text !== undefined) return 'the file\'s words are in the receipt';
    await c.files('chk-receipt', [join(work, 'pdf-receipt.json')]);
    if (!await c.until('!!document.querySelector("#chk-out .chk-receipt.good")', 30)) return await c.run('(document.querySelector("#chk-out .chk-receipt") || {}).textContent || "no answer"');
    return /^This receipt holds\./.test(await c.run('document.querySelector("#chk-out .chk-receipt.good").textContent'));
  });
  await step('Paste words instead: the box comes back, and a receipt made from the file no longer matches', async () => {
    await c.click('chk-text'); await sleep(300);
    if (!await c.run('document.querySelector("#chk-source").hidden === false && document.querySelector("#chk-files").hidden === true')) return false;
    await c.files('chk-receipt', [join(work, 'pdf-receipt.json')]);
    if (!await c.until('!!document.querySelector("#chk-out .chk-receipt.bad")', 10)) return false;
    return await c.run('document.querySelector("#chk-out .chk-receipt.bad").textContent') === 'The receipt is whole, but it does not match this source. Load the source it was made from. Then check it again.';
  });

  // --- the counter, and the browser's own record of every request ---
  await step('the counter beside the checker says nothing was sent', async () => { await sleep(400); result.chip = await c.run('document.querySelector("#net-chip-text").textContent'); return /^network: \d+ fetched · 0 sent up$/.test(result.chip) || result.chip; });
  await step('the counter opens, and says so in a sentence', async () => { await c.click('net-chip'); await sleep(300); const open = await c.run('document.querySelector("#ledger").open'); result.ledger = await c.run('document.querySelector("#ledger-verdict").textContent'); await c.run('document.querySelector("#ledger").close()'); return open && result.ledger.length > 20 || result.ledger; });
  result.requests = c.requests.length; result.offOrigin = offOrigin(c.requests).map((r) => r.url.slice(0, 120)); result.withBody = c.requests.filter((r) => r.body).map((r) => r.url.slice(0, 120));
  await step('the browser saw no request to any other site, through the whole walk', () => result.offOrigin.length === 0 || result.offOrigin);
  await step('the browser saw no request that carried anything up', () => result.withBody.length === 0 || result.withBody);

  // --- the shelf: one division at a time, each product drawn at work ---
  await step('each division tab shows its own products and hides the rest', async () => {
    const seen = [];
    for (const [tab, pan, n] of [['tab-gov', 'pan-gov', 1], ['tab-ai', 'pan-ai', 3], ['tab-trust', 'pan-trust', 3], ['tab-legal', 'pan-legal', 1]]) {
      await c.click(tab); await sleep(250);
      const s = await c.run(`(() => { const open = [...document.querySelectorAll('.pan')].filter((x) => !x.hidden).map((x) => x.id), p = document.getElementById(${JSON.stringify(pan)}); return { open, products: p.querySelectorAll('.prod').length, ways: [...p.querySelectorAll('.go a, .go .wait')].filter((a) => a.getBoundingClientRect().width > 0).length, picked: document.getElementById(${JSON.stringify(tab)}).getAttribute('aria-selected') }; })()`);
      seen.push(s);
      if (!(s.open.length === 1 && s.open[0] === pan && s.products === n && s.ways === n && s.picked === 'true')) return seen;
    }
    result.tabs = seen.length; return true;
  });
  await step('the arrow keys move from one tab to the next', async () => { await c.run('document.getElementById("tab-legal").focus()'); for (const type of ['keyDown', 'keyUp']) await c.send('Input.dispatchKeyEvent', { type, key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await sleep(200); const now = await c.run('document.activeElement.id + " " + !document.getElementById("pan-gov").hidden'); await c.click('tab-legal'); return now === 'tab-gov true' || now; });
  await step('each product is drawn at work, with words for a reader who cannot see the drawing', () => c.run('(() => { const d = [...document.querySelectorAll("#products svg.vg")]; return d.length === 8 && d.every((s) => s.getAttribute("role") === "img" && s.getAttribute("aria-label").length > 40); })()'));
  await step('what we measured sits one click behind a product, and holds its figure', () => c.run('(() => { const m = [...document.querySelectorAll("details.msr")]; return m.length >= 5 && m.every((d) => { d.open = true; return /[0-9]/.test(d.querySelector(".chip").textContent); }); })()'));

  // --- the one thing to do ---
  await step('Start with one job, in the bar, leads to the note at the close', async () => { await c.click('.topbar .btn.primary'); await sleep(1200); const top = await c.run('Math.round(document.getElementById("start").getBoundingClientRect().top)'); return top >= 0 && top < 300 || top; });
  await step('the note writes itself into the mail link as it is typed, and nothing is sent', async () => {
    const before = c.requests.length;
    await c.type('brief-job', 'We check every quote in a bundle.'); await c.type('brief-firm', 'Example & Co'); await c.type('brief-name', 'A. Reader'); await sleep(200);
    const href = await c.run('document.getElementById("brief-go").href'), u = new URL(href);
    return href.startsWith('mailto:simon@ai-nativesolutions.com?') && u.searchParams.get('subject') === 'One job from Example & Co' && u.searchParams.get('body') === 'The job: We check every quote in a bundle.\n\nFirm: Example & Co\n\nFrom: A. Reader' && c.requests.length === before || href;
  });

  // --- the rest of the page ---
  await step('every expander opens and holds words', () => c.run('[...document.querySelectorAll("details.honest")].every((d) => { d.open = true; return d.querySelector(".in").textContent.trim().length > 80; }) && document.querySelectorAll("details.honest").length >= 7'));
  await step('both credits are in the footer and in how it is built', () => c.run('(() => { const k = "Powered by the Konomi architecture, created by Thomas Frumkin.", g = "DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division \u2014 ThunderStruck Service LLC."; const f = document.querySelector("footer").textContent, b = document.querySelector("#built").textContent; return f.includes(k) && f.includes(g) && b.includes(k) && b.includes(g); })()'));
  result.crystal = await c.run('!!(window.__front && window.__front.crystal)');
  result.faces = await c.run('window.__front ? window.__front.faces.length : 0');
  await step('the visitor\'s own check is a face of the crystal', () => c.run('!!window.__front && window.__front.faces[0].own === true && /^Your own check/.test(window.__front.faces[0].say)'));
  const links = await c.run('[...new Set([...document.querySelectorAll("a[href^=\\"https://\\"]")].map((a) => a.href))]'); result.links = links.length;
  const dead = [];
  for (const u of links) { let s = 0; try { s = (await fetch(u, { redirect: 'follow', signal: AbortSignal.timeout(25000) })).status; } catch { s = 0; } if (s !== 200) dead.push(u + ' → ' + s); }
  await step('every outside link on the page opens', () => dead.length === 0 || dead);
  const here = await c.run('[...new Set([...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")).filter((h) => !/^(https?:|mailto:|#)/.test(h)))]');
  const lost = [];
  for (const h of here) { let s = 0; try { s = (await fetch(new URL(h, URL_), { signal: AbortSignal.timeout(25000) })).status; } catch { s = 0; } if (s !== 200) lost.push(h + ' → ' + s); }
  await step('every link to another page of this site opens', () => lost.length === 0 || lost);
  if (SHOTS) await c.shot(join(SHOTS, 'desktop-full.png'), true);
  result.problems = c.problems.slice();
  await step('no script error through the whole walk', () => c.problems.length === 0 || c.problems);
} finally { await c.close(); }

// --- the same page on a phone ---
const p = await chrome({ width: 390, height: 844 });
try {
  await p.goto(URL_);
  await step('on a phone: the checker starts and shows the example checked', () => p.until('document.querySelectorAll("#chk-out .chk-row").length === 3', 30));
  await step('on a phone: nothing spills off the side', async () => { const w = await p.run('({ page: document.documentElement.scrollWidth, screen: innerWidth, wide: [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && getComputedStyle(e).position !== "fixed" && e.id !== "crystal").slice(0, 5).map((e) => e.tagName + "." + e.className + "#" + e.id) })'); result.phone = w; return w.page <= w.screen || w; });
  await step('on a phone: the headline and the one thing to do are on the first screen', async () => { const v = await p.run('(() => { const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight; }; return { headline: seen(document.querySelector("h1")), action: seen(document.querySelector(".hero .btn.primary")) }; })()'); result.phoneFirstScreen = v; return v.headline && v.action || v; });
  await step('on a phone: the menu opens, and choosing a place closes it', async () => { await p.click('#mnav summary'); await sleep(250); const open = await p.run('document.getElementById("mnav").open'); await p.click('#mnav .sheet a[href="#products"]'); await sleep(1200); const after = await p.run('({ open: document.getElementById("mnav").open, top: Math.round(document.getElementById("products").getBoundingClientRect().top) })'); return open && !after.open && after.top < 200 || { open, after }; });
  await step('on a phone: each question in the rent-or-own table reads across, not one word to a line', () => p.run('(() => { const tall = [...document.querySelectorAll(".cmp tbody th")].map((e) => Math.round(e.getBoundingClientRect().height)); return tall.length === 4 && tall.every((h) => h > 0 && h < 64) || tall; })()'));
  await step('on a phone: every button is big enough to press (40 px or more)', () => p.run('(() => { const small = [...document.querySelectorAll("button, a.btn, a.plink, .mnav summary, .msr summary, .prod .go a")].filter((b) => { if (b.closest("[hidden]") || b.closest("dialog")) return false; const r = b.getBoundingClientRect(); return r.width > 0 && (r.height < 40 || r.width < 40); }).map((b) => (b.id || b.textContent.trim().slice(0, 20)) + " " + Math.round(b.getBoundingClientRect().width) + "x" + Math.round(b.getBoundingClientRect().height)); return small.length === 0 || small; })()'));
  await step('on a phone: Check it works on words of our own', async () => { await setBoxes(p, 'The cat sat on the mat.', 'the cat sat\nthe dog ran'); await p.click('chk-run'); await sleep(400); const r = await rows(p); return r.length === 2 && r[0].tag === 'Supported' && r[1].tag === 'Refused' || r; });
  if (SHOTS) { await p.run('scrollTo(0, 0)'); await sleep(300); await p.shot(join(SHOTS, 'phone-first-screen.png')); await p.shot(join(SHOTS, 'phone-full.png'), true); }
  await step('on a phone: no script error', () => p.problems.length === 0 || p.problems);
  result.phoneRequests = { all: p.requests.length, offOrigin: offOrigin(p.requests).length, withBody: p.requests.filter((r) => r.body).length };
  await step('on a phone: no request to another site, and none that carried anything up', () => result.phoneRequests.offOrigin === 0 && result.phoneRequests.withBody === 0 || result.phoneRequests);
} finally { await p.close(); }

try { rmSync(work, { recursive: true, force: true }); } catch { /* the temp folder is left to the system */ }
result.steps = steps; result.passed = steps.filter((s) => s.ok).length; result.total = steps.length; result.pass = steps.every((s) => s.ok);
console.log(`\nWALK ${result.pass ? 'PASS' : 'FAIL'}  ${result.passed}/${result.total} steps · requests ${result.requests} · to another site ${(result.offOrigin || []).length} · carrying anything up ${(result.withBody || []).length} · script errors ${(result.problems || []).length}`);
if (OUT) { writeFileSync(OUT, JSON.stringify(result, null, 1) + '\n'); console.log('wrote ' + OUT); }
if (RECORD) {
  const record = { v: 'ai-nativesolutions-walk-live/1', _rule: 'A real headless Chrome used the front door as a visitor would (scripts/walk-front.mjs). The browser itself wrote down every request the page made. Not a customer, and not a person: a machine pressing every control.',
    url: URL_, at: result.at, engine: result.engine, pass: result.pass, passed: result.passed, total: result.total,
    requests: result.requests, toAnotherSite: (result.offOrigin || []).length + result.phoneRequests.offOrigin, carryingAnythingUp: (result.withBody || []).length + result.phoneRequests.withBody, scriptErrors: (result.problems || []).length,
    outsideLinksOpened: result.links, steps: steps.map((s) => ({ step: s.name, passed: s.ok })) };
  writeFileSync(RECORD, JSON.stringify(record, null, 1) + '\n'); console.log('wrote ' + RECORD);
}
process.exit(result.pass ? 0 : 1);
