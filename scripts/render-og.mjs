#!/usr/bin/env node
// ai-nativesolutions · scripts/render-og.mjs — the card a link to the front door shows when it is shared. It is the
// page's own first screen, as a real headless Chrome draws it (scripts/chrome.mjs), at the size link previews use
// (1200 by 630). Nothing on it is drawn by hand: the headline, the crystal and the checker are the page's, with the
// example checked.
//   node scripts/render-og.mjs [--url http://127.0.0.1:8907/index.html] [--out media/og-card.jpg]
import { chrome, sleep } from './chrome.mjs';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const URL_ = arg('--url', 'http://127.0.0.1:8907/index.html'), OUT = arg('--out', join(root, 'media', 'og-card.jpg'));

const c = await chrome({ width: 1200, height: 630 });
try {
  await c.goto(URL_);
  if (!await c.until('document.querySelectorAll("#chk-out .chk-row").length === 3', 30)) { console.error('REFUSED: the checker did not start, so the card would show a page that is not working'); process.exit(1); }
  if (c.problems.length) { console.error('REFUSED: the page threw: ' + c.problems.join(' | ')); process.exit(1); }
  await sleep(1800);                                   // the crystal's first frames, and the fonts
  const { data } = await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
  writeFileSync(OUT, Buffer.from(data, 'base64'));
  console.log('wrote ' + OUT + ' — the first screen of ' + URL_ + ' at 1200 by 630');
} finally { await c.close(); }
