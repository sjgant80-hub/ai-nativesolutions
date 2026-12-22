// site/front.mjs — the front door's entry point. It starts the counter of what the page fetched and sent first (so
// every later request is on it), lights the crystal from the results already written on the page, and starts the
// checker on the first screen. Nothing here decides anything a visitor relies on: the numbers were written into the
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
const faces = [...document.querySelectorAll('[data-face]')].slice(0, CRYSTAL.FACES).map((el) => ({ el, own: el.id === 'chk-out', state: Number(el.dataset.face) || 0, say: el.dataset.say || '' }));
const mine = faces.find((f) => f.own);
const rest = $('facet').textContent;
// on a wide screen the crystal sits high on the right, beside the headline and clear of the checker; on a narrow one
// it sits above the words
const centre = (w, h) => (w > 820 ? [2.14 * Math.min(2.2, w / h), 1.42, -3.2] : [0, 0.55, 0]);
const crystal = CRYSTAL.mount($('crystal'), { energy: 0.9, centre });
const light = () => { if (crystal) crystal.setFaces(Array.from({ length: CRYSTAL.FACES }, (_, i) => (faces[i] ? faces[i].state : 0))); };
if (crystal) {
  light();
  crystal.onHover((i) => { const f = faces[i]; $('facet').innerHTML = f ? '<b>' + safe(f.say) + '</b>' + (f.own ? '' : f.state === 2 ? ' · still being tested' : f.state === 3 ? ' · a goal failed, and is kept' : '') : safe(rest); });
  crystal.onPick((i) => { const f = faces[i]; if (f && f.el.scrollIntoView) f.el.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  HOUSE.bindScroll(crystal, 0.9);
}
HOUSE.reveal(document); HOUSE.light(document);

let check = null;
try {
  const m = await import('./front-check.mjs');
  check = await m.startCheck({ net, crystal, face(state, line) { if (mine) { mine.state = state; mine.say = line ? 'Your own check: ' + line : 'Your own check'; light(); } } });
} catch (e) {
  console.warn('the checker could not start:', e);
  $('chk-state').textContent = 'The checker could not start in this browser. The numbers and links on this page do not need it.';
}
window.__front = { net, crystal, faces, check };
