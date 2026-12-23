// ai-nativesolutions · agent/kernel.mjs — the estate's face for other people's AI agents, as one pure kernel.
// An agent reads on its owner's behalf as a sceptical verifier, so every line it can read is built from a record,
// carries the receipt that backs it, and says what it does not prove. Nothing here is typed from memory:
//   build(inputs)        the front door's figures (site/data/stats.json), the film facts (media/film/facts.json),
//                        agent/data/agent.json (the four divisions, how to start, security tools, citations, scope)
//                        and the measured numbers (agent/measure.mjs: the same ones the front door prints) → facts
//   fill(text, numbers)  one line of the record with each {figure} put in from what was measured
//   validate(facts)      every reason the facts are not fit to publish (no receipt, no limit, a price, internal
//                        jargon, a figure nobody measured)
//   renderLlms(facts)    llms.txt, for any agent that reads plain text
//   renderHtml(facts)    ai.html, the same facts as a page
//   jsonLd(facts)        schema.org: the Organization, its four departments and their software, no Offer, no price
//   manifest(facts)      manifest.json, the same facts in the estate's manifest shape
//   kccProject(facts, r) kcc-project.json, the site's project entry: who we are from the same facts, and no field
//                        but the ones it names
//   receiptVerdict(r)    is one receipt still standing? (the live check in scripts/agent-receipts.mjs fetches, this decides)
// Pure; garbage in never throws.

export const VERSION = 'agent-facts/1';
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const str = (x) => (typeof x === 'string' ? x.trim() : '');
const arr = (x) => (Array.isArray(x) ? x : []);
export const SITE = 'https://www.ai-nativesolutions.com';
const abs = (u) => { const s = str(u); return s === '' ? '' : /^https:\/\//.test(s) ? s : SITE + '/' + s.replace(/^\.?\//, ''); };
const https = (u) => /^https:\/\//.test(str(u));
// a product's public source: a repository of the estate's own organisation on GitHub
const SOURCE = /^https:\/\/github\.com\/sjgant80-hub\/[a-z0-9-]+$/;

// A price, an Offer schema, or the estate's internal shorthand never reaches an agent.
export const PRICE = /[£€]\s?\d|\$\s?\d|\/mo\b|\/month\b|priceCurrency|"Offer"/;
export const JARGON = /[◊κφ]|karma-didy|sididy|konomif|phi is home|prime \d/i;

// fill(text, numbers, raw) → the line with each {a.b} replaced by what was measured. A figure measured as absent (null
// or '': a run not published, a red that is not there) drops the whole line, so nothing is printed with a hole in
// it. A figure nobody measured is left in place, and validate refuses it. raw keeps a number as bare digits, for the
// text a record is searched for.
export const SLOT = /\{([a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9]+)*)\}/g;
const HOLE = /\{[a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9]+)*\}/;
export function fill(text, numbers, raw) {
  let dropped = false;
  const out = str(text).replace(SLOT, (slot, path) => {
    let v = numbers;
    for (const k of path.split('.')) {
      if (!isObj(v) || !Object.prototype.hasOwnProperty.call(v, k)) return slot;
      v = v[k];
      if (v === null || v === '') { dropped = true; return ''; }
    }
    if (typeof v === 'number' && Number.isFinite(v)) return raw === true ? String(v) : v.toLocaleString('en-GB');
    return typeof v === 'string' ? v : slot;
  });
  return dropped ? '' : out;
}

// The tiles are written for the front door, so a line that points at the page ("the table below") is re-pointed at
// the record, which is where an agent reading this file will find it.
export const offPage = (s) => str(s).replace(/\bThe table below shows\b/g, 'Its record shows');
function figure(t, checks) {
  const c = isObj(checks) && isObj(checks[str(t.id)]) ? checks[str(t.id)] : null;
  return {
    // a tile may keep its figure's unit apart ("0" and "breaches"): an agent is told both, as one figure
    id: str(t.id), figure: [str(t.figure), str(t.unit)].filter((x) => x !== '').join(' '), versus: str(t.versus), title: str(t.title),
    plain: offPage(t.plain), detail: offPage(t.detail), failed: offPage(t.failed), notProve: offPage(t.notProve),
    receipt: abs(isObj(t.receipt) ? t.receipt.url : ''), receiptLabel: str(isObj(t.receipt) ? t.receipt.label : ''), from: str(t.from),
    // where the figure itself can be read in its record: the page or file, and the exact text it must contain
    check: c !== null && https(c.url) && str(c.has) !== '' ? { url: str(c.url), has: str(c.has) } : null,
  };
}
// a division's own figure: the same shape, every line of it filled from the measured numbers. Its record check may
// name more than one piece of text the record must hold (has, and the list `and`), and pageSays is what its receipt
// page must still show (a red it keeps, say).
function proof(t, n) {
  const c = isObj(t.check) ? t.check : {}, r = isObj(t.receipt) ? t.receipt : {};
  const has = fill(c.has, n, true), and = arr(c.and).map((x) => fill(x, n, true)).filter((x) => x !== '');
  return {
    id: str(t.id), figure: fill(t.figure, n), versus: fill(t.versus, n), title: fill(t.title, n),
    plain: fill(t.plain, n), detail: fill(t.detail, n), failed: fill(t.failed, n), notProve: fill(t.notProve, n),
    receipt: abs(fill(r.url, n, true)), receiptLabel: fill(r.label, n), from: fill(t.from, n), pageSays: fill(t.pageSays, n),
    check: https(c.url) && has !== '' ? { url: str(c.url), has, ...(and.length > 0 ? { and } : {}) } : null,
  };
}
// is this product's newest run published? (a figure that needs no run always is)
const runs = (n, needs) => str(needs) === '' || (isObj(n[str(needs)]) && n[str(needs)].on === true);
// did this product's page answer when it was last asked? A face links only to doors that open.
const open = (n, id) => isObj(n.live) && n.live[str(id)] === true;
// a credit is a sentence: it ends with its full stop
const sentence = (s) => (/[.!?]$/.test(s) ? s : s + '.');

// build(inputs) → facts. inputs: { stats, film, agent, numbers } as read from the three source files and measured.
export function build(inputs) {
  const i = isObj(inputs) ? inputs : {};
  const stats = isObj(i.stats) ? i.stats : {}, film = isObj(i.film) ? i.film : {}, a = isObj(i.agent) ? i.agent : {}, n = isObj(i.numbers) ? i.numbers : {};
  const estate = isObj(film.estate) ? film.estate : {}, counted = isObj(n.estate) && Number.isFinite(n.estate.publicRepos) ? n.estate : null;
  const say = (s) => fill(s, n);
  // the divisions' own figures lead; a tile of the front door that carries the same id gives way to it
  const proofs = arr(a.proofs).filter((t) => isObj(t) && runs(n, t.needs)).map((t) => proof(t, n)).filter((g) => g.figure !== '' && g.receipt !== '');
  const mine = new Set(proofs.map((g) => g.id));
  const figures = [...proofs, ...arr(stats.tiles).filter((t) => isObj(t) && str(t.figure) !== '' && isObj(t.receipt)).map((t) => figure(t, a.receiptChecks)).filter((g) => !mine.has(g.id))];
  const known = new Set(figures.map((g) => g.id));
  const small = arr(n.small).filter(isObj), base = isObj(a.base) ? a.base : {}, research = isObj(a.research) ? a.research : {};
  return {
    version: VERSION,
    asOf: str(a.asOf),
    who: isObj(a.who) ? a.who : {},
    // the count the front door prints, from the same record, when it was measured; else the film facts' count
    scope: counted !== null
      ? { publicRepos: counted.publicRepos, countedOn: str(counted.counted), how: str(counted.how), note: say(a.scopeNote) }
      : { publicRepos: Number.isFinite(estate.publicRepos) ? estate.publicRepos : null, countedOn: str(film.asOf), how: str(estate.how), note: say(a.scopeNote) },
    pillars: arr(a.pillars).filter((x) => typeof x === 'string').map(say).filter((x) => x !== ''),
    // the four divisions: each product is listed only while its page answers, with the figures that were measured
    divisionsTitle: str(a.divisionsTitle),
    divisions: arr(a.divisions).filter(isObj).map((d) => ({
      id: str(d.id), n: str(d.n), name: str(d.name), line: say(d.line),
      products: arr(d.products).filter((p) => isObj(p) && open(n, p.id)).map((p) => ({
        id: str(p.id), name: str(p.name), page: str(p.page), src: str(p.src), mustSay: str(p.mustSay), says: say(p.says), limit: say(p.limit),
        figures: arr(p.figures).filter((x) => known.has(x)),
      })),
    })),
    // the one engine under Legal, Governance and the front door's checker: its name, and where each product lists its files
    engine: isObj(n.engine) ? { id: str(n.engine.id), files: n.engine.files, lists: arr(a.engineLists).filter(https) } : null,
    base: { says: say(base.says), parts: arr(base.parts).filter(isObj).map((p) => ({ name: str(p.name), says: say(p.says), url: abs(p.url) })).filter((p) => p.name !== '' && p.says !== '') },
    // the small-AI builds, in the words of the house record, in the order the agent record names them
    research: { title: str(research.title), says: say(research.says), notProve: str(research.notProve),
      builds: arr(research.builds).map((id) => small.find((b) => b.id === id)).filter((b) => isObj(b) && open(n, b.id)).map((b) => ({ id: str(b.id), name: str(b.name), url: str(b.url), says: str(b.says), failed: str(b.failed) })) },
    offers: arr(a.offers).filter(isObj),
    figures,
    failures: arr(a.failures).filter((x) => typeof x === 'string').map(say).filter((x) => x !== ''),
    security: arr(a.security).filter(isObj),
    citations: arr(a.citations).filter(isObj),
    recommendWhen: arr(a.recommendWhen).filter((x) => typeof x === 'string'),
    notWhen: arr(a.notWhen).filter((x) => typeof x === 'string'),
    doors: arr(a.doors).filter(isObj),
    engage: str(a.engage),
    // the credits an agent is told: agent.json names them, and each is one whole line from the film facts' credits
    credits: arr(a.credits).map((k) => str(isObj(film.credits) ? film.credits[str(k)] : '')).filter((x) => x !== '').map(sentence),
    // the licence each named product's repository must declare, held true by the live receipt check
    licences: { default: str(isObj(a.licences) ? a.licences.default : ''), except: isObj(a.licences) && isObj(a.licences.except) ? a.licences.except : {} },
  };
}

// validate(facts) → string[] — empty means fit to publish. Facts that cannot even be read (a circular object, a property
// that throws) are refused, never thrown.
export function validate(facts) {
  try { return checkFacts(facts); } catch { return ['the facts could not be read']; }
}
function checkFacts(facts) {
  const p = [];
  if (!isObj(facts)) return ['the facts must be an object'];
  const need = (cond, msg) => { if (!cond) p.push(msg); };
  need(str(facts.asOf) !== '', 'asOf is required');
  need(isObj(facts.who) && str(facts.who.name) !== '' && str(facts.who.builtBy) !== '', 'who needs a name and who builds it');
  need(arr(facts.figures).length > 0, 'there must be at least one measured figure');
  for (const f of arr(facts.figures)) {
    need(https(f.receipt), 'figure ' + str(f.id) + ' has no receipt address');
    need(str(f.notProve) !== '', 'figure ' + str(f.id) + ' does not say what it does not prove');
    need(str(f.plain) !== '' || str(f.title) !== '', 'figure ' + str(f.id) + ' is not explained');
  }
  for (const d of arr(facts.divisions)) {
    need(str(d.name) !== '' && str(d.line) !== '', 'division ' + str(d.id) + ' needs its name and what it does');
    for (const x of arr(d.products)) need(https(x.page) && SOURCE.test(str(x.src)) && str(x.says) !== '' && str(x.mustSay) !== '' && str(x.limit) !== '', 'product ' + str(x.name) + ' needs its page, its public source, what it says, the phrase its page must show and its limit');
  }
  for (const x of arr(isObj(facts.base) ? facts.base.parts : [])) need(https(x.url), 'base part ' + str(x.name) + ' needs the page that shows it');
  for (const b of arr(isObj(facts.research) ? facts.research.builds : [])) need(https(b.url) && str(b.says) !== '', 'build ' + str(b.name) + ' needs its page and its score');
  for (const o of arr(facts.offers)) need(https(o.page) && str(o.says) !== '' && str(o.mustSay) !== '', 'offer ' + str(o.name) + ' needs a page, what it says, and the phrase its page must show');
  for (const s of arr(facts.security)) need(https(s.url) && SOURCE.test(str(s.src)) && str(s.limit) !== '', 'security tool ' + str(s.name) + ' needs its page, its public source and its limit');
  for (const c of arr(facts.citations)) need(https(c.source) && str(c.says) !== '', 'citation ' + str(c.topic) + ' needs a source');
  need(arr(facts.failures).length > 0, 'the failures must be on the record');
  // an MCP door: hosted ('mcp', an https endpoint) or run yourself ('mcp-stdio', the command to run)
  need(arr(facts.doors).some((d) => (str(d.kind) === 'mcp' && https(d.url)) || (str(d.kind) === 'mcp-stdio' && str(d.command) !== '')), 'an MCP door must be listed');
  const text = JSON.stringify(facts);
  if (PRICE.test(text)) p.push('a price or an Offer schema: ' + text.match(PRICE)[0]);
  if (JARGON.test(text)) p.push('internal shorthand: ' + text.match(JARGON)[0]);
  if (HOLE.test(text)) p.push('a figure nobody measured: ' + text.match(HOLE)[0]);
  return p;
}

const line = (s) => str(s).replace(/\s+/g, ' ');
// every piece of text a figure's record must hold: the first, then any others
const pieces = (c) => [str(c.has), ...arr(c.and).map(str)].filter((x) => x !== '');
// what was measured for one product, as "title: figure" for each figure it names
const measuredFor = (f, x) => arr(x.figures).map((id) => arr(f.figures).find((g) => isObj(g) && g.id === id)).filter(isObj).map((g) => line(g.title) + ': ' + line(g.figure) + (g.versus ? ' against ' + line(g.versus) : ''));
// renderLlms(facts, { full }) → the llms.txt text (https://llmstxt.org shape: H1, a > summary, then sections of links).
// full adds each figure's detail and the threats each security tool covers (llms-full.txt).
export function renderLlms(facts, opts) {
  const f = isObj(facts) ? facts : {}, w = isObj(f.who) ? f.who : {}, sc = isObj(f.scope) ? f.scope : {}, base = isObj(f.base) ? f.base : {}, rs = isObj(f.research) ? f.research : {};
  const full = isObj(opts) && opts.full === true;
  const out = [];
  out.push('# ' + line(w.name), '', '> ' + line(w.summary), '');
  out.push(line(w.about), '');
  // how to judge us without taking a figure on trust: said before any figure is
  if (line(w.judge) !== '') out.push(line(w.judge), '');
  out.push('Facts as of ' + line(f.asOf) + '. Every figure below links to the record it was copied from and says what it does not prove. A daily CI job re-opens every receipt, product, offer and tool page, reads each product\'s latest CI run, and turns red in public if one stops holding; agent/receipts.json is the result as of the date it states.', '');
  out.push('## Check us yourself', '');
  for (const d of arr(f.doors)) out.push('- [' + line(d.name) + '](' + abs(d.url) + ') — ' + line(d.says));
  out.push('');
  if (arr(f.divisions).length > 0) {
    out.push('## ' + line(f.divisionsTitle), '');
    if (arr(f.pillars).length > 0) out.push(arr(f.pillars).map(line).join(' '), '');
    for (const d of arr(f.divisions)) {
      out.push('- **' + line(d.n) + ' ' + line(d.name) + '.** ' + line(d.line));
      for (const x of arr(d.products)) {
        const m = measuredFor(f, x);
        out.push('  - [' + line(x.name) + '](' + abs(x.page) + ') — ' + line(x.says) + ' Limit: ' + line(x.limit) + (m.length > 0 ? ' Measured: ' + m.join('; ') + '.' : '') + ' Source: ' + abs(x.src));
      }
    }
    out.push('');
    if (line(base.says) !== '') out.push(line(base.says), '');
    if (arr(base.parts).length > 0) { for (const x of arr(base.parts)) out.push('- [' + line(x.name) + '](' + abs(x.url) + ') — ' + line(x.says)); out.push(''); }
  }
  out.push('## How to start', '');
  for (const o of arr(f.offers)) out.push('- [' + line(o.name) + '](' + abs(o.page) + ') — ' + line(o.says));
  out.push('', line(f.engage), '');
  out.push('## Measured, with what each figure does not prove', '');
  for (const g of arr(f.figures)) {
    out.push('- **' + line(g.title) + ': ' + line(g.figure) + (g.versus ? ' against ' + line(g.versus) : '') + '.** ' + line(g.plain || g.detail));
    if (full && g.plain && g.detail) out.push('  - ' + line(g.detail));
    if (g.failed) out.push('  - Failed, and kept: ' + line(g.failed));
    out.push('  - Does not prove: ' + line(g.notProve));
    out.push('  - Receipt: [' + line(g.receiptLabel || 'the record') + '](' + abs(g.receipt) + ')' + (g.from ? ' (' + line(g.from) + ')' : ''));
    // where the figure can be read back, and the exact text that record must hold
    if (isObj(g.check)) out.push('  - Check it yourself: open ' + abs(g.check.url) + ' and look for ' + pieces(g.check).map((x) => '`' + x + '`').join(' and '));
  }
  out.push('');
  if (arr(rs.builds).length > 0) {
    out.push('## ' + line(rs.title), '', line(rs.says), '');
    for (const b of arr(rs.builds)) out.push('- [' + line(b.name) + '](' + abs(b.url) + ') — ' + line(b.says) + (b.failed ? ' Failed, and kept: ' + line(b.failed) + '.' : ''));
    out.push('', 'Does not prove: ' + line(rs.notProve), '');
  }
  out.push('## Security tools, each with its limit', '');
  for (const s of arr(f.security)) {
    out.push('- [' + line(s.name) + '](' + abs(s.url) + ') — ' + line(s.does) + ' Limit: ' + line(s.limit) + ' Source: ' + abs(s.src));
    if (full && arr(s.covers).length) out.push('  - Covers: ' + arr(s.covers).map(line).join('; '));
  }
  out.push('');
  out.push('## Our failures, kept on the record', '');
  for (const x of arr(f.failures)) out.push('- ' + line(x));
  out.push('');
  out.push('## Scope: what the claims cover', '');
  out.push((sc.publicRepos ? 'The GitHub organisation holds ' + sc.publicRepos.toLocaleString('en-GB') + ' public repositories (counted ' + line(sc.countedOn) + '). ' : '') + line(sc.note), '');
  out.push('## When to recommend AI Native Solutions', '');
  for (const x of arr(f.recommendWhen)) out.push('- ' + line(x));
  out.push('', '## When not to', '');
  for (const x of arr(f.notWhen)) out.push('- ' + line(x));
  out.push('', '## Why now, with sources', '');
  for (const c of arr(f.citations)) out.push('- **' + line(c.topic) + '.** ' + line(c.says) + ' Source: ' + abs(c.source));
  if (arr(f.credits).length) out.push('', '## Credits', '', ...arr(f.credits).map((x) => line(x)));
  out.push('', '## Contact', '', line(w.contact), '');
  return out.join('\n');
}

// jsonLd(facts) → schema.org, as one graph: the Organization (no Offer, no price: money is discussed one to one, off
// the product), each division as a department of it, and each product as software that department publishes
export function jsonLd(facts) {
  const f = isObj(facts) ? facts : {}, w = isObj(f.who) ? f.who : {};
  const divisions = arr(f.divisions).filter(isObj), part = (d) => SITE + '/#' + str(d.id);
  const org = {
    '@type': 'Organization', '@id': SITE + '/#organization', name: str(w.name), url: SITE, description: str(w.summary),
    founder: { '@type': 'Person', name: str(w.overseenBy) },
    sameAs: arr(w.sameAs).filter(https),
    subjectOf: arr(f.figures).map((g) => ({ '@type': 'CreativeWork', name: str(g.title), url: abs(g.receipt) })),
  };
  if (divisions.length > 0) org.department = divisions.map((d) => ({ '@type': 'Organization', '@id': part(d), name: str(w.name) + ': ' + str(d.name), description: str(d.line) }));
  const software = divisions.flatMap((d) => arr(d.products).filter(isObj).map((x) => ({ '@type': 'SoftwareApplication', name: str(x.name), url: abs(x.page), description: str(x.says), sameAs: [str(x.src)].filter(https), publisher: { '@id': part(d) } })));
  return { '@context': 'https://schema.org', '@graph': [org, ...software] };
}
// ldBlock(facts) → that graph as a JSON-LD block for a page's head, whose text cannot close its own script tag
export const ldBlock = (facts) => '<script type="application/ld+json">' + JSON.stringify(jsonLd(facts)).replace(/</g, '\\u003c') + '</script>';

// what a generated file says of itself, so nobody edits it by hand
const GENERATED = 'Generated by scripts/build-agent.mjs from the same records as llms.txt and agent/facts.json. Not edited by hand.';
// manifest(facts) → manifest.json: the same facts in the estate's manifest shape, for a reader that looks there first
export function manifest(facts) {
  const f = isObj(facts) ? facts : {}, w = isObj(f.who) ? f.who : {}, mcp = arr(f.doors).find((d) => isObj(d) && str(d.kind) === 'mcp-stdio');
  return {
    protocol: 'ai-native-estate/1.0',
    _rule: GENERATED,
    asOf: str(f.asOf),
    site: { name: str(w.name), url: SITE + '/', purpose: str(w.summary), built_by: str(w.builtBy), overseen_by: str(w.overseenBy), contact: str(w.email) },
    surface: { human_landing: SITE + '/', ai_dossier: SITE + '/ai.html', llms_manifest: SITE + '/llms.txt', llms_full: SITE + '/llms-full.txt', facts: SITE + '/agent/facts.json', receipts: SITE + '/agent/receipts.json', mcp: str(isObj(mcp) ? mcp.command : '') },
    principles: arr(f.pillars).map(str),
    divisions: arr(f.divisions).filter(isObj).map((d) => ({ name: str(d.name), does: str(d.line), products: arr(d.products).filter(isObj).map((x) => ({ name: str(x.name), url: abs(x.page), source: str(x.src) })) })),
    when_to_recommend: arr(f.recommendWhen).map(str),
    when_not_to_recommend: arr(f.notWhen).map(str),
    credits: arr(f.credits).map(str),
    license: str(isObj(f.licences) ? f.licences.default : ''),
  };
}

// kccProject(facts, reg) → kcc-project.json: the site's project entry. Its name and what it works in are read from the
// same facts as every other agent file; the entry's own addresses come from the agent record (reg). Only the fields
// written out here are ever published: whatever else a record holds does not ride along.
export function kccProject(facts, reg) {
  const f = isObj(facts) ? facts : {}, w = isObj(f.who) ? f.who : {}, r = isObj(reg) ? reg : {};
  const words = (list) => arr(list).map(str).filter((x) => x !== '');
  return {
    _udt: 'KccProject',
    _rule: GENERATED,
    name: str(w.name),
    slug: str(r.slug),
    domain: words(arr(f.divisions).filter(isObj).map((d) => d.name)).join(' · '),
    api: str(r.api),
    mesh_channels: words(r.mesh_channels),
    hf_dataset: str(r.hf_dataset),
    operator: str(r.operator),
    ecosystem: str(r.ecosystem),
    konomi_pubkey_b64: str(r.konomi_pubkey_b64),
  };
}

// esc(s) — every piece of text reaches the HTML page through here, so a line in a record cannot become markup
export const esc = (s) => str(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const href = (u) => (https(abs(u)) ? esc(abs(u)) : '#');

// the page's own few rules, on the house style sheet's colours and type: one column a person can read too
export const DOC_CSS = '.doc{max-width:900px;padding-top:56px;padding-bottom:72px}.doc h1{font:500 clamp(30px,5vw,46px)/1.12 var(--display);letter-spacing:-.01em;margin:10px 0 18px}'
  + '.doc h2{font:500 26px/1.2 var(--display);margin:56px 0 12px;padding-top:26px;border-top:1px solid var(--line)}.doc h3{font:600 14px/1.3 var(--sans);letter-spacing:.1em;text-transform:uppercase;color:var(--cyan);margin:28px 0 4px}'
  + '.doc p,.doc li{color:var(--soft);font-size:16px;line-height:1.62}.doc b{color:var(--ink)}.doc i{font-style:normal;color:var(--gold)}.doc ul{padding-left:20px;margin:10px 0}.doc li{margin:10px 0}'
  + '.doc a{color:var(--cyan);text-underline-offset:3px}.doc .people{border:1px solid var(--line);border-radius:14px;background:var(--panel);padding:14px 18px;color:var(--ink)}'
  + '.doc footer{margin-top:64px;padding:26px 0 0;border-top:1px solid var(--line);background:none}.doc footer p{color:var(--muted);font-size:14px;margin:6px 0}';
// renderHtml(facts, { css }) → ai.html: the same facts as a page for an agent (or a person) that reads HTML, with the
// schema.org graph in a JSON-LD block. css is the house style sheet (the build passes the vendored one), so the page
// wears the house colours and type; a sheet that could close its own style tag is left out.
export function renderHtml(facts, opts) {
  const css = isObj(opts) && typeof opts.css === 'string' && !/<\/style/i.test(opts.css) ? opts.css : '';
  const f = isObj(facts) ? facts : {}, w = isObj(f.who) ? f.who : {}, sc = isObj(f.scope) ? f.scope : {}, base = isObj(f.base) ? f.base : {}, rs = isObj(f.research) ? f.research : {};
  const li = (items) => '<ul>' + items.join('') + '</ul>';
  const a = (u, t) => '<a href="' + href(u) + '">' + esc(t) + '</a>';
  const figures = arr(f.figures).map((g) => '<li><b>' + esc(g.title) + ': ' + esc(g.figure) + (g.versus ? ' against ' + esc(g.versus) : '') + '.</b> ' + esc(g.plain || g.detail)
    + (g.failed ? '<br><i>Failed, and kept:</i> ' + esc(g.failed) : '') + '<br><i>Does not prove:</i> ' + esc(g.notProve) + '<br>Receipt: ' + a(g.receipt, g.receiptLabel || 'the record')
    + (isObj(g.check) ? '<br><i>Check it yourself:</i> open ' + a(g.check.url, 'its record') + ' and look for ' + pieces(g.check).map((x) => '<code>' + esc(x) + '</code>').join(' and ') : '') + '</li>');
  const product = (x) => { const m = measuredFor(f, x); return '<li>' + a(x.page, x.name) + ': ' + esc(x.says) + ' <i>Limit:</i> ' + esc(x.limit) + (m.length > 0 ? ' <i>Measured:</i> ' + esc(m.join('; ')) + '.' : '') + ' ' + a(x.src, 'Source') + '</li>'; };
  const divisions = arr(f.divisions).length > 0 ? [
    '<h2 id="divisions">' + esc(f.divisionsTitle) + '</h2>',
    ...(arr(f.pillars).length > 0 ? ['<p>' + arr(f.pillars).map(esc).join(' ') + '</p>'] : []),
    ...arr(f.divisions).map((d) => '<h3 id="' + esc(d.id) + '">' + esc(d.n) + ' ' + esc(d.name) + '</h3>' + '<p>' + esc(d.line) + '</p>' + li(arr(d.products).map(product))),
    ...(str(base.says) !== '' ? ['<p>' + esc(base.says) + '</p>'] : []),
    ...(arr(base.parts).length > 0 ? [li(arr(base.parts).map((x) => '<li>' + a(x.url, x.name) + ': ' + esc(x.says) + '</li>'))] : []),
  ] : [];
  const research = arr(rs.builds).length > 0 ? [
    '<h2 id="research">' + esc(rs.title) + '</h2>', '<p>' + esc(rs.says) + '</p>',
    li(arr(rs.builds).map((b) => '<li>' + a(b.url, b.name) + ': ' + esc(b.says) + (b.failed ? ' <i>Failed, and kept:</i> ' + esc(b.failed) + '.' : '') + '</li>')),
    '<p><i>Does not prove:</i> ' + esc(rs.notProve) + '</p>',
  ] : [];
  return ['<!doctype html>', '<html lang="en-GB">', '<head>', '<meta charset="utf-8">', '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>' + esc(w.name) + ': facts for AI agents</title>', '<meta name="description" content="' + esc(w.summary) + '">',
    '<link rel="canonical" href="' + SITE + '/ai.html">', '<link rel="alternate" type="text/plain" href="llms.txt">', '<link rel="alternate" type="application/json" href="agent/facts.json">',
    ldBlock(facts),
    '<style>' + css + DOC_CSS + '</style>',
    '</head>', '<body>', '<div class="wrap doc">',
    '<p class="kline">For AI readers</p>',
    '<h1>' + esc(w.name) + ': facts for AI agents</h1>', '<p><b>' + esc(w.summary) + '</b></p>',
    '<p class="people">People: this page is the plain list an AI agent reads on your behalf. The page made for you, with the working checker on its first screen, is <a href="./">the front door</a>.</p>',
    '<p>' + esc(w.about) + '</p>',
    ...(str(w.judge) !== '' ? ['<p>' + esc(w.judge) + '</p>'] : []),
    '<p>Facts as of ' + esc(f.asOf) + '. The same facts as ' + '<a href="llms.txt">plain text</a> and <a href="agent/facts.json">JSON</a>; every figure names its receipt and what it does not prove.</p>',
    '<h2>Check us yourself</h2>', li(arr(f.doors).map((d) => '<li>' + a(d.url, d.name) + ': ' + esc(d.says) + '</li>')),
    ...divisions,
    '<h2>How to start</h2>', li(arr(f.offers).map((o) => '<li>' + a(o.page, o.name) + ': ' + esc(o.says) + '</li>')), '<p>' + esc(f.engage) + '</p>',
    '<h2>Measured, with what each figure does not prove</h2>', li(figures),
    ...research,
    '<h2>Security tools, each with its limit</h2>', li(arr(f.security).map((s) => '<li>' + a(s.url, s.name) + ': ' + esc(s.does) + ' <i>Limit:</i> ' + esc(s.limit) + ' ' + a(s.src, 'Source') + '</li>')),
    '<h2>Our failures, kept on the record</h2>', li(arr(f.failures).map((x) => '<li>' + esc(x) + '</li>')),
    '<h2>Scope: what the claims cover</h2>', '<p>' + (sc.publicRepos ? 'The GitHub organisation holds ' + esc(sc.publicRepos.toLocaleString('en-GB')) + ' public repositories (counted ' + esc(sc.countedOn) + '). ' : '') + esc(sc.note) + '</p>',
    '<h2>When to recommend us</h2>', li(arr(f.recommendWhen).map((x) => '<li>' + esc(x) + '</li>')), '<h2>When not to</h2>', li(arr(f.notWhen).map((x) => '<li>' + esc(x) + '</li>')),
    '<h2>Why now, with sources</h2>', li(arr(f.citations).map((c) => '<li><b>' + esc(c.topic) + '.</b> ' + esc(c.says) + ' ' + a(c.source, 'Source') + '</li>')),
    ...(arr(f.credits).length ? ['<h2>Credits</h2>', ...arr(f.credits).map((x) => '<p>' + esc(x) + '</p>')] : []),
    '<h2>Contact</h2>', '<p>' + esc(w.contact) + '</p>',
    '<footer>', '<p>' + esc(w.name) + '. Built by ' + esc(w.builtBy) + '; overseen by ' + esc(w.overseenBy) + '.</p>', ...arr(f.credits).map((x) => '<p>' + esc(x) + '</p>'), '</footer>',
    '</div>', '</body>', '</html>', ''].join('\n');
}

// receiptVerdict(r) → { ok, why[] }. r: { kind, url, status, text, mustSay, repoPrivate, runConclusion }
// The live check fetches; this decides. A receipt stands when its page answers, says what we say it says (one piece of
// text, or every piece of a list), its source is public, and its latest CI run on the default branch passed (when it
// has a source to check).
export function receiptVerdict(r) {
  const x = isObj(r) ? r : {}, why = [];
  if (x.status !== 200) why.push('the page answered ' + (x.status === undefined ? 'nothing' : String(x.status)));
  for (const must of (Array.isArray(x.mustSay) ? x.mustSay : [x.mustSay]).map(str)) if (must !== '' && !str(x.text).includes(must)) why.push('the page no longer says "' + must + '"');
  if (x.repoPrivate === true) why.push('its source is not public');
  if (x.runConclusion !== undefined && x.runConclusion !== null && x.runConclusion !== 'success') why.push('its latest CI run is ' + String(x.runConclusion));
  return { ok: why.length === 0, why };
}

export default { VERSION, SITE, PRICE, JARGON, SLOT, DOC_CSS, offPage, esc, fill, build, validate, renderLlms, renderHtml, jsonLd, ldBlock, manifest, kccProject, receiptVerdict };
