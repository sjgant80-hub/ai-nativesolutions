// ai-nativesolutions · scripts/records.mjs — the records both faces are drawn from, gathered once.
// scripts/build-front.mjs (the page a person reads) and scripts/build-agent.mjs (the files an AI agent reads) call
// these, and so do their tests, so nobody reads a record a second way:
//   records(root)      every pinned record the division figures come from, as agent/measure.mjs takes them
//   numbers(root)      → { problems, n }: those records, measured
//   agentFacts(root)   → { facts, problems, n, project }: the agent face's facts, as agent/kernel.mjs builds them,
//                      and the site's project entry (kcc-project.json) drawn from those same facts
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import E from '../site/kernel/estate.mjs';
import CHK from '../site/kernel/claimcheck.mjs';
import A from '../agent/kernel.mjs';
import { measure } from '../agent/measure.mjs';

const NL = String.fromCharCode(10);
const reader = (root) => (p) => JSON.parse(readFileSync(join(root, p), 'utf8').replace(/\r\n/g, NL));

export function records(root) {
  const json = reader(root);
  const pins = json('vendor/SOURCES.json'), lawPin = (pins.sources || []).find((s) => s.id === 'sovereign-law') || {};
  const manifest = json('vendor/sovereign-law/kernels/defensible/VENDOR-HASHES.json');
  const estate = json('site/data/estate.json'), doors = json('site/data/doors.json');
  const live = Object.fromEntries((doors.doors || []).map((d) => [d.id, d.live === true]));
  return {
    law: { run: json('vendor/sovereign-law/data/run.json'), pub: json('vendor/sovereign-law/data/published.json') },
    rules: { run: json('vendor/sovereign-compliance/data/run.json'), pub: json('vendor/sovereign-compliance/data/published.json'), regimes: json('vendor/sovereign-compliance/data/regimes/index.json'), live: live['sovereign-compliance'] === true },
    box: { run: json('vendor/ai-black-box/data/run.json'), pub: json('vendor/ai-black-box/data/published.json') },
    revert: { run: json('vendor/git-revert-for-ai/data/run-e1.json'), pub: json('vendor/git-revert-for-ai/data/published.json') },
    receipt: json('media/film/facts.json').realReceipt,
    gate: existsSync(join(root, 'site', 'data', 'witness.json')) ? json('site/data/witness.json') : { kernels: [] },
    // the engine's name is worked out here exactly as Sovereign Law's own console does (and as the checker on the first screen does)
    engine: { files: manifest.files, count: manifest.count, pinned: lawPin.files, commit: lawPin.commit, rules: json('vendor/sovereign-compliance/kernels/defensible/VENDOR-HASHES.json').files, id: CHK.engineOf(manifest).kernels },
    pins: { files: (pins.sources || []).reduce((n, s) => n + Object.keys(s.files).length, 0) },
    small: json('vendor/house-standard/data/flagships.json'),
    // counted the way the front door counts it (site/kernel/estate.mjs)
    estate: { builds: E.counts({ nodes: estate.nodes.map(([name, desc, answered]) => ({ name, desc, url: answered ? name : '' })) }).builds, publicRepos: estate.publicRepos, counted: estate.generated, how: 'the estate index of that date: site/data/estate.json lists the public builds' },
    live,
  };
}

export const numbers = (root) => measure(records(root));

export function agentFacts(root) {
  const json = reader(root), m = numbers(root);
  const agent = json('agent/data/agent.json');
  const facts = A.build({ stats: json('site/data/stats.json'), film: json('media/film/facts.json'), agent, numbers: m.n });
  return { facts, n: m.n, problems: [...m.problems, ...A.validate(facts)], project: A.kccProject(facts, agent.kccProject) };
}

export default { records, numbers, agentFacts };
