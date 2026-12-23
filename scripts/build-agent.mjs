#!/usr/bin/env node
// ai-nativesolutions · scripts/build-agent.mjs — the face other people's AI agents read, generated, never typed.
// From agent/data/agent.json (the four divisions and their products, how to start, security tools, citations, scope),
// the numbers measured from the records pinned in vendor/ (agent/measure.mjs: the same ones the front door prints),
// site/data/stats.json (the long version's figures and their receipts) and media/film/facts.json (the credits),
// through agent/kernel.mjs, it writes:
//   llms.txt            the plain-text summary any agent reads first
//   llms-full.txt       the same, with every figure's detail and every tool's threats
//   agent/facts.json    the same facts as JSON (the MCP server serves exactly this)
//   ai.html             the same facts as a page on the house style sheet, with the schema.org graph (JSON-LD)
//   manifest.json       the same facts in the estate's manifest shape
//   kcc-project.json    the site's project entry: its name and divisions from the same facts, and no other field
//                       than the ones the kernel names
//   node scripts/build-agent.mjs           write them
//   node scripts/build-agent.mjs --check   fail if any differs from what the sources give, or the facts are unfit (CI)
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import A from '../agent/kernel.mjs';
import { agentFacts } from './records.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const NL = String.fromCharCode(10);
const read = (p) => readFileSync(join(root, p), 'utf8').replace(/\r\n/g, NL);
const { facts, problems, project } = agentFacts(root);
if (problems.length) { console.error('the agent facts are not fit to publish:' + NL + problems.map((x) => '  - ' + x).join(NL)); process.exit(1); }
const out = {
  'llms.txt': A.renderLlms(facts),
  'llms-full.txt': A.renderLlms(facts, { full: true }),
  'agent/facts.json': JSON.stringify(facts, null, 1) + NL,
  // ai.html wears the house style sheet (vendored, pinned), so a person who lands on it sees the house, not a plain sheet
  'ai.html': A.renderHtml(facts, { css: read('vendor/house-standard/kit/house.css').trim() }),
  'manifest.json': JSON.stringify(A.manifest(facts), null, 1) + NL,
  'kcc-project.json': JSON.stringify(project, null, 2) + NL,
};
if (process.argv.includes('--check')) {
  const stale = Object.keys(out).filter((p) => !existsSync(join(root, p)) || read(p) !== out[p]);
  if (stale.length) { console.error('out of date with their sources: ' + stale.join(', ') + '. Run: node scripts/build-agent.mjs'); process.exit(1); }
  console.log('agent face drawn from its sources: ' + facts.divisions.length + ' divisions, ' + facts.divisions.reduce((n, d) => n + d.products.length, 0) + ' products, ' + facts.figures.length + ' figures, ' + facts.offers.length + ' offers, ' + facts.security.length + ' security tools, ' + facts.failures.length + ' failures, ' + facts.citations.length + ' citations');
} else {
  mkdirSync(join(root, 'agent'), { recursive: true });
  for (const [p, text] of Object.entries(out)) writeFileSync(join(root, p), text);
  console.log('wrote ' + Object.keys(out).join(', '));
}
