// site/front.mjs — the front door's entry point. It starts the counter of what the page fetched and sent first (so
// every later request is on it), lights the crystal from the results already written on the page, opens the
// products shelf, writes the note a visitor sends, and starts the checker. Nothing here decides anything a visitor relies on: the numbers were written into the
// page when it was built, from the records they come from, and the checker's verdicts come from the vendored, gated
// engine (site/front-check.mjs, site/kernel/claimcheck.mjs).
import { startLedger } from './net.mjs';
import CRYSTAL from '../vendor/house-standard/kit/crystal.js';
import HOUSE from '../vendor/house-standard/kit/house.js';

const $ = (id) => document.getElementById(id);
const safe = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const net = startLedger();

// each result on the page is a face of the crystal: green when it holds, gold while it is still being tested, red
// when it failed. The page says which, in its own markup; this only reads it. The first face is the visitor's own
// check: the checker sets it after each run (green when every claim is supported, red when one is refused).
// the visitor's own check is the first face, wherever the checker sits on the page; the rest follow in page order
const faces = [...document.querySelectorAll('[data-face]')].sort((a, b) => Number(b.id === 'chk-out') - Number(a.id === 'chk-out')).slice(0, CRYSTAL.FACES).map((el) => ({ el, own: el.id === 'chk-out', state: Number(el.dataset.face) || 0, say: el.dataset.say || '' }));
const mine = faces.find((f) => f.own);
const rest = $('facet').textContent;
// on a wide screen the crystal sits high on the right, behind the drawing of a check; on a narrow one it sits above
// the words
const centre = (w, h) => (w > 940 ? [2.5 * Math.min(2.2, w / h), 2.05, -4.6] : [0.9, 1.5, -2.2]);
const crystal = CRYSTAL.mount($('crystal'), { energy: 0.9, centre });
const light = () => { if (crystal) crystal.setFaces(Array.from({ length: CRYSTAL.FACES }, (_, i) => (faces[i] ? faces[i].state : 0))); };
if (crystal) {
  light();
  crystal.onHover((i) => { const f = faces[i]; $('facet').innerHTML = f ? '<b>' + safe(f.say) + '</b>' + (f.own ? '' : f.state === 2 ? ' · still being tested' : f.state === 3 ? ' · a goal failed, and is kept' : '') : safe(rest); });
  crystal.onPick((i) => { const f = faces[i]; if (f && f.el.scrollIntoView) f.el.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  HOUSE.bindScroll(crystal, 0.9);
}
HOUSE.reveal(document); HOUSE.light(document);

// the products shelf: one division at a time. With scripts off, every division is shown, one under the other.
const tabs = [...document.querySelectorAll('#tabs .tab')];
const panel = (t) => document.getElementById(t.getAttribute('aria-controls'));
const showTab = (t, focus) => {
  for (const x of tabs) { const on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; const p = panel(x); if (p) p.hidden = !on; }
  if (focus) t.focus();
};
if (tabs.length) {
  $('tabs').classList.add('on');
  for (const [i, t] of tabs.entries()) {
    t.addEventListener('click', () => showTab(t));
    t.addEventListener('keydown', (e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); showTab(tabs[(i + d + tabs.length) % tabs.length], true); } });
  }
  showTab(tabs[0]);
  // a link to one division (the foot's, or one a visitor was sent) opens its tab
  const fromHash = () => { const t = tabs.find((x) => '#' + x.getAttribute('aria-controls') === location.hash); if (t) showTab(t); };
  addEventListener('hashchange', fromHash); fromHash();
}
// the small-screen menu closes once a place is chosen
const mnav = $('mnav');
if (mnav) for (const a of mnav.querySelectorAll('a')) a.addEventListener('click', () => { mnav.open = false; });

// the note a visitor sends: written here from what they typed, and opened in their own email. This page sends nothing.
const TO = 'mailto:simon@ai-nativesolutions.com';
const brief = { job: $('brief-job'), name: $('brief-name'), firm: $('brief-firm'), go: $('brief-go') };
const note = () => {
  const job = brief.job.value.trim(), name = brief.name.value.trim(), firm = brief.firm.value.trim();
  const lines = [job ? 'The job: ' + job : '', firm ? 'Firm: ' + firm : '', name ? 'From: ' + name : ''].filter(Boolean);
  return TO + '?subject=' + encodeURIComponent('One job' + (firm ? ' from ' + firm : '')) + (lines.length ? '&body=' + encodeURIComponent(lines.join('\n\n')) : '');
};
if (brief.go) { for (const el of [brief.job, brief.name, brief.firm]) el.addEventListener('input', () => { brief.go.href = note(); }); brief.go.href = note(); }

let check = null;
try {
  const m = await import('./front-check.mjs');
  check = await m.startCheck({ net, crystal, face(state, line) { if (mine) { mine.state = state; mine.say = line ? 'Your own check: ' + line : 'Your own check'; light(); } } });
} catch (e) {
  console.warn('the checker could not start:', e);
  $('chk-state').textContent = 'The checker could not start in this browser. The numbers and links on this page do not need it.';
}
window.__front = { net, crystal, faces, check, tabs, showTab, note };
