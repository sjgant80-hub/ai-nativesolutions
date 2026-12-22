// site/front-check.mjs — the checker on the front door's first screen, wired to the page. A visitor pastes a source
// (or loads files) and the claims made about it. Sovereign Law's own engine reads the source on this computer and, for
// each claim, shows the line that says it, or refuses. The result can be copied, and taken away as a receipt that
// checks again here or anywhere the engine runs.
//
// Nothing in this file decides anything. Every verdict, count and receipt comes from site/kernel/claimcheck.mjs
// (gated), which hands the work to the engine vendored byte for byte from Sovereign Law. This file is the words on
// the screen (WORDS, held to the reading-age check by site/front.test.mjs) and the wiring. A visitor's words are
// written to the page as text, never as markup.
import C from './kernel/claimcheck.mjs';

// the example the box opens with: a made-up clause, and three claims about it that end three different ways
export const EXAMPLE = {
  source: ['Example lease, clause 4.', 'The tenant must give two months\u2019 notice in writing.', 'The landlord is not liable for damage caused by the tenant.', 'Rent is due on the first day of each month.'].join('\n'),
  claims: ['the tenant must give two months\u2019 notice', 'the landlord is liable for damage', 'liable for damage caused by the tenant'].join('\n'),
};
export const MAX_BYTES = 60e6;                // more than this is not read on a visitor's device
export const RECEIPT_NAME = 'claim-check-receipt.json';

// every word the checker can put on the screen
export const WORDS = {
  failed: 'The checker could not start in this browser. The numbers and links on this page do not need it.',
  reading: 'Reading the source on this computer\u2026',
  noSource: 'Paste a source first, or load a file.',
  noClaim: 'Add a claim to check. Put one on each line.',
  tooBig: 'That is too much for this page to read. Try files under 60 MB in all.',
  noFile: 'That file could not be opened here. Try a PDF or a text file.',
  cleared: 'Both boxes are empty. Paste your own source and claims.',
  verdict: {
    supported: ['Supported', 'The source says it. Here is the line.'],
    negated: ['Read the line', 'The words are there, but just after a \u201cnot\u201d. Read the line before you trust it.'],
    refused: ['Refused', 'The source does not say these words. The checker will not back this claim.'],
    unread: ['Can\u2019t tell', 'It is not in the pages the checker could read. Some pages could not be read.'],
    long: ['Too long', 'Split this claim into shorter ones. Each can be up to 160 letters.'],
    empty: ['No words', 'This line has no letters or numbers to look for.'],
    over: ['Not checked', 'It checks 40 claims at a time. Run this one in the next go.'],
  },
  afterNot: 'after a \u201cnot\u201d',
  gaps: 'The checker could not read these. A person must read them:',
  wholeFile: 'the whole file',
  page: 'page',
  line: 'line',
  lines: 'lines',
  to: 'to',
  files: 'Loaded on this computer:',
  checked: (n, ms) => 'Checked ' + n + (n === 1 ? ' claim' : ' claims') + ' in ' + ms + ' ms, on this computer.',
  read: (pages, files) => 'It read ' + pages + (pages === 1 ? ' page' : ' pages') + ' from ' + files + (files === 1 ? ' file.' : ' files.'),
  tally: { supported: 'supported', refused: 'refused', toRead: 'to read', skipped: 'not checked' },
  sentNone: 'While this ran, this page sent out 0 things. Nothing left your computer.',
  sentSome: (n) => 'While this ran, this page sent out ' + n + ' things. Open the counter at the top to see them.',
  copied: 'The result is copied. Paste it where you need it.',
  noCopy: 'This browser would not copy. Use the download.',
  saved: 'The receipt is saved to your computer. Anyone can check it again.',
  noSave: 'This browser would not save the file.',
  copy: {
    title: 'Claim check, made at www.ai-nativesolutions.com',
    source: (lines, mark) => 'The source: ' + lines + (lines === 1 ? ' line' : ' lines') + ' read. Its fingerprint starts ' + mark + '.',
    engine: (id, head) => 'Engine ' + id + ', the one Sovereign Law runs. Receipt ' + head + '.',
    local: 'Nothing left this computer.',
  },
  receipt: {
    holds: (n) => (n === 0 ? 'This receipt holds. Its chain is whole. It quotes no line, and a fresh run agrees, byte for byte.' : 'This receipt holds. Its chain is whole. Each line it quotes reads back from the source, word for word. A fresh run gave the same record, byte for byte.'),
    here: 'It names the engine on this page.',
    other: 'It names another engine.',
    changed: 'This receipt does not hold. It was changed after it was made.',
    notOne: 'That file is not a receipt from this checker.',
    source: 'The receipt is whole, but it does not match this source. Load the source it was made from. Then check it again.',
    rerun: 'The receipt is whole, but a fresh run gives a different record. Do not rely on it.',
    opened: 'Its source and claims are back in the boxes.',
  },
};

const TAG = { supported: 'cy', negated: 'gd', refused: 'rd', unread: 'gd', long: 'off', empty: 'off', over: 'off' };
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const paint = () => new Promise((done) => setTimeout(done, 30));

export async function startCheck({ net, crystal, face } = {}) {
  const source = $('chk-source'), claims = $('chk-claims'), out = $('chk-out'), state = $('chk-state'), strip = $('chk-files');
  const S = { files: [], result: null, text: null, engine: null, sent: 0 };

  // the engine's name: the list of its file hashes, served beside it, named as Sovereign Law's console names it
  S.engine = C.engineOf(await (await fetch(new URL('../vendor/sovereign-law/kernels/defensible/VENDOR-HASHES.json', import.meta.url))).json());

  const say = (text) => { state.textContent = text; };
  const docsNow = () => (S.files.length ? S.files : C.sourceDocs(source.value));
  const where = (x, r) => {
    const span = x.from === x.to ? WORDS.line + ' ' + x.from : WORDS.lines + ' ' + x.from + ' ' + WORDS.to + ' ' + x.to;
    const paged = S.files.length > 0 || r.source.pages > 1;
    return (S.files.length > 0 ? x.name + ', ' : '') + (paged ? WORDS.page + ' ' + x.page + ', ' : '') + span + (x.neg ? ' \u00b7 ' + WORDS.afterNot : '');
  };
  const row = (c, r) => {
    const [label, why] = WORDS.verdict[c.verdict];
    const kids = [el('span', { className: 'tag ' + TAG[c.verdict], textContent: label }), el('p', { className: 'chk-claim', textContent: '\u201c' + c.text + '\u201d' }), el('p', { className: 'chk-why', textContent: why })];
    for (const x of c.cites) kids.push(el('blockquote', { className: 'chk-line' + (x.neg ? ' neg' : '') }, el('span', { className: 'chk-at', textContent: where(x, r) }), document.createTextNode(x.text)));
    return el('div', { className: 'chk-row ' + c.verdict }, ...kids);
  };
  const tallyLine = (t) => [[t.supported, WORDS.tally.supported], [t.refused, WORDS.tally.refused], [t.negated + t.unread, WORDS.tally.toRead], [t.long + t.empty + t.over, WORDS.tally.skipped]].filter((p) => p[0] > 0).map((p) => p[0] + ' ' + p[1]).join(', ');
  const keep = (on) => { $('chk-copy').disabled = !on; $('chk-save').disabled = !on; };
  const show = (r, note) => {
    const kids = note ? [el('p', { className: 'chk-receipt ' + note.cls, textContent: note.text })] : [];
    if (r && r.ok) {
      kids.push(...r.claims.map((c) => row(c, r)));
      if (r.unread.length) kids.push(el('p', { className: 'chk-gaps', textContent: WORDS.gaps + ' ' + r.unread.map((u) => u.name + ' (' + (u.page === 0 ? WORDS.wholeFile : WORDS.page + ' ' + u.page) + ')').join(', ') }));
    }
    out.replaceChildren(...kids);
  };

  // one check: the source and the claims as they stand now, through the engine, onto the screen
  async function run(byHand, note) {
    const many = S.files.length > 0;
    if (many) { say(WORDS.reading); await paint(); }
    const mark = net && net.ledger ? net.ledger.summary().withBody : 0, t0 = performance.now();
    const r = C.check({ claims: claims.value, docs: docsNow(), engine: S.engine });
    const ms = Math.max(1, Math.round(performance.now() - t0));
    S.result = r.ok ? r : null; S.text = r.ok && !many ? source.value : null;
    keep(r.ok);
    if (!r.ok) { say(r.why === 'no-source' ? WORDS.noSource : WORDS.noClaim); show(null, note); if (face) face(0, ''); $('chk-net').textContent = ''; return r; }
    show(r, note);
    const line = tallyLine(r.tally);
    say(WORDS.checked(r.claims.length, ms) + (many ? ' ' + WORDS.read(r.source.pages, r.source.docs) : '') + (line ? ' ' + line.charAt(0).toUpperCase() + line.slice(1) + '.' : ''));
    S.sent = net && net.ledger ? net.ledger.summary().withBody - mark : 0;
    $('chk-net').textContent = S.sent === 0 ? WORDS.sentNone : WORDS.sentSome(S.sent);
    if (face) face(C.faceOf(r.tally), line);
    if (crystal) { crystal.setEnergy(1.25); setTimeout(() => crystal.setEnergy(0.9), 900); }
    if (byHand && out.scrollIntoView) out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return r;
  }

  // the source as files: read here, shown by name, and the pasted box set aside until they are cleared
  const drawFiles = () => {
    const on = S.files.length > 0;
    source.hidden = on; strip.hidden = !on;
    $('chk-names').replaceChildren(...S.files.map((f) => el('span', { className: 'tag off', textContent: f.name })));
  };
  async function addFiles(list) {
    const files = [...(list || [])].filter((f) => f && f.name);
    if (!files.length) return;
    if (files.reduce((n, f) => n + f.size, S.files.reduce((n, f) => n + f.bytes.length, 0)) > MAX_BYTES) { say(WORDS.tooBig); return; }
    say(WORDS.reading); await paint();
    let added = 0;
    for (const f of files) { try { S.files.push({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) }); added++; } catch { /* a file that cannot be opened is not added */ } }
    if (!added) { say(WORDS.noFile); return; }
    drawFiles(); await run(true);
  }
  const useText = () => { S.files = []; drawFiles(); };

  // taking the result away
  const copyText = () => {
    const r = S.result, lines = [WORDS.copy.title, WORDS.copy.source(r.source.lines, r.source.hash.slice(0, 12))];
    for (const c of r.claims) {
      lines.push(c.n + '. ' + WORDS.verdict[c.verdict][0].toUpperCase() + ': \u201c' + c.text + '\u201d');
      if (c.cites.length) for (const x of c.cites) lines.push('   ' + where(x, r) + ': \u201c' + x.text + '\u201d');
      else lines.push('   ' + WORDS.verdict[c.verdict][1]);
    }
    lines.push(WORDS.copy.engine(S.engine.kernels.slice(0, 12), r.receipt.head.slice(0, 12)));
    if (S.sent === 0) lines.push(WORDS.copy.local);
    return lines.join('\n');
  };
  async function copy() {
    if (!S.result) return;
    try { await navigator.clipboard.writeText(copyText()); say(WORDS.copied); } catch { say(WORDS.noCopy); }
  }
  function save() {
    if (!S.result) return;
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify(C.wrap(S.result.receipt, S.text), null, 1)], { type: 'application/json' }));
      const a = el('a', { href: url, download: RECEIPT_NAME });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
      say(WORDS.saved);
    } catch { say(WORDS.noSave); }
  }

  // checking a receipt again: the chain, the cited lines against the source, and a fresh run of the engine
  async function verify(file) {
    let parsed;
    try { parsed = JSON.parse(await file.text()); } catch { show(S.result, { cls: 'bad', text: WORDS.receipt.notOne }); return; }
    const { receipt, text } = C.unwrap(parsed);
    const v = C.recheck(receipt, text === null ? docsNow() : C.sourceDocs(text), S.engine);
    if (!v.ok) { show(S.result, { cls: 'bad', text: v.step === 'chain' ? (v.why === 'not a receipt' ? WORDS.receipt.notOne : WORDS.receipt.changed) : v.step === 'source' ? WORDS.receipt.source : WORDS.receipt.rerun }); return; }
    const held = WORDS.receipt.holds(v.cites) + ' ' + (v.here ? WORDS.receipt.here : WORDS.receipt.other);
    if (text === null) { show(S.result, { cls: 'good', text: held }); return; }
    // the file carries its own source: put it and its claims back in the boxes, and show the check it records
    useText(); source.value = text; claims.value = receipt.protocol.brief.issues.map((x) => x.anchors[0]).join('\n');
    await run(false, { cls: 'good', text: held + ' ' + WORDS.receipt.opened });
  }

  const clear = () => { useText(); source.value = ''; claims.value = ''; S.result = null; S.text = null; keep(false); show(null); say(WORDS.cleared); $('chk-net').textContent = ''; if (face) face(0, ''); source.focus(); };

  $('chk-run').addEventListener('click', () => run(true));
  $('chk-clear').addEventListener('click', clear);
  $('chk-pick').addEventListener('click', () => $('chk-file').click());
  $('chk-file').addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });
  $('chk-text').addEventListener('click', () => { useText(); run(true); });
  $('chk-copy').addEventListener('click', copy);
  $('chk-save').addEventListener('click', save);
  $('chk-verify').addEventListener('click', () => $('chk-receipt').click());
  $('chk-receipt').addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) verify(f); });
  for (const box of [source, claims]) box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) run(true); });
  const glass = $('check');
  glass.addEventListener('dragover', (e) => { e.preventDefault(); glass.classList.add('over'); });
  glass.addEventListener('dragleave', () => glass.classList.remove('over'));
  glass.addEventListener('drop', (e) => { e.preventDefault(); glass.classList.remove('over'); if (e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });

  if (source.value === '' && claims.value === '') { source.value = EXAMPLE.source; claims.value = EXAMPLE.claims; }
  drawFiles();
  await run(false);
  return { S, run, addFiles, verify, copyText, clear };
}

export default { startCheck, WORDS, EXAMPLE, MAX_BYTES, RECEIPT_NAME };
