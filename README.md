# AI Native Solutions

**LIVE: https://www.ai-nativesolutions.com** (also https://sjgant80-hub.github.io/ai-nativesolutions/)

The client-facing site, in two pages, and the face other people's AI agents read:

- **The front door** (`index.html`): the page that sells. One promise and one thing to do ("Start with one job"), with
  the product drawn at work on the first screen; then the problem, the products as a shelf with a tab for each
  division (each product drawn at work, one click to open it, what we measured one click behind), the service as
  a plain offer, a working checker, rent against own, the proof, who we are, and a note a visitor writes in one
  step (it opens in their own email: the page sends nothing). Its shape follows a study of the sites that sell
  AI products and services best (legal AI, compliance, private AI, AI security, AI consultancies, and the best
  product pages): 27 were asked for and 23 loaded. They share a short promise, one repeated action and the product
  shown large; their home pages run from 418 to 2,380 words, 845 in the middle. The checker takes a pasted source (or a PDF) and what
  someone says it says, and shows the line that says it, or refuses; the result can be copied, or saved as a
  receipt that checks again. Its engine is [Sovereign Law](https://sjgant80-hub.github.io/sovereign-law/)'s own,
  vendored whole and byte for byte (`vendor/sovereign-law/`); this site adds only a small adapter
  (`site/kernel/claimcheck.mjs`, mutation-gated). A test holds the page to two checks from
  [the house standard](https://sjgant80-hub.github.io/house-standard/), vendored here: it is built the house way, and
  a twelve-year-old can read it (school year 6 or below, short sentences, few long words, no trade words). Every
  number on it is read from a pinned record, and every proof it links to is a page that answered when last asked.
- **The long version** (`deep.html`): it runs the estate in the visitor's own browser, every demo and every number.
- **The agent face** (`llms.txt`, `llms-full.txt`, `ai.html`, `agent/facts.json`, `manifest.json`,
  `kcc-project.json`): what other
  people's AI agents read. The same company, the same four divisions on one base and the same numbers as the
  front door, each with its receipt, the red it keeps and what it does not prove. The front door's head points
  at it and carries the same facts as structured data. An agent can also run the estate's MCP server
  (`npx -y github:sjgant80-hub/kcc-bridge`) and check a claim live.

Nothing a visitor types or drops on either page leaves their machine.

## What is on the long version

| Section | What it is | What runs |
|---|---|---|
| The organism | The whole public estate as one living thing: every dot a real build, the named organs threaded by real links | WebGPU (layout in a compute shader, bloom); a plainer 2D canvas without it |
| The door (tier 1) | A reader, a source check, a verified law library and a gate that abstains | `vendor/slm-suite` (the SLM Suite's own gate, memo, library and law table) + `site/kernel/ground.mjs`; optionally a stock open model through WebLLM |
| The race | Four codecs on the visitor's own file, each verified by decoding back | `vendor/konomi-tongue` (LIGHT, layered), Brotli and Zstandard as WebAssembly, the browser's gzip |
| Try to break it | A real signed door, and Liveware's sealed 11,112-attempt test | `vendor/liveware` (door, immune library, referee, identity) |
| The receipts | Nine measured figures, each with its receipt and what it does not prove | generated from `site/data/stats.json` and `media/film/facts.json` |
| The network ledger | Every request the page makes, and whether anything was sent up | `site/kernel/netwatch.mjs` + a Content-Security-Policy that forbids any other host |

## How it is built

- **`node scripts/build-front.mjs`** draws both pages: `index.html` from `site/front.html`, and `deep.html` (with
  `site/data/bundle.mjs`) from `site/page.html`, each from the records. No figure is typed by hand; `--check` fails
  the build if the page and the records disagree.
- **`node scripts/build-agent.mjs`** draws the agent face from `agent/data/agent.json` (the four divisions and
  their products, how to start, security tools, citations) through `agent/kernel.mjs`. The figures of the four
  divisions are not typed: `agent/measure.mjs` reads them once from the records pinned in `vendor/`, and both
  builders print from what it returns, so the page a person reads and the files an agent reads cannot state two
  different numbers (a test holds both to it). `--check` fails if any file differs from what its sources give.
- `node scripts/agent-receipts.mjs` re-opens, live, every page, record and source the agent face points at: each
  product's page and the phrase it must show, each figure's record and every piece of text it must hold, the one
  engine's list of files in each product that carries it, each repository's licence and latest CI run, and the
  MCP server. CI runs it every day and on each change, and turns red in public if one stops holding.
- `node scripts/build-front.mjs --estate <estate-index.json>` refreshes `site/data/estate.json`
  (public, non-archived, non-fork builds only; a private build can never enter it).
- `node scripts/vendor-site.mjs` vendors the real kernels byte for byte from their repositories
  and pins each file by SHA-256 in `vendor/SOURCES.json`; `--check` verifies the pins. To bring the front door's
  numbers up to date: `node scripts/vendor-site.mjs --only house-standard` (the small-AI builds), or
  `--only sovereign-law`, `--only sovereign-compliance`, `--only ai-black-box`, `--only git-revert-for-ai` (each takes
  what GitHub holds), then build both faces: `node scripts/build-front.mjs` and `node scripts/build-agent.mjs`.
- `node scripts/build-front.mjs --doors` asks each page the front door links to as proof whether it answers, and
  writes `site/data/doors.json`. A page that does not answer is never linked, on the page or in the agent face: one
  marked `wait` is shown as "sealing now" with no link. Run it, then build both, when a new product goes live.
- `node scripts/walk-front.mjs --url <url>` uses the front door as a visitor would, in a real headless Chrome: the
  checker on the example and on its own words, a PDF as the source, copy, save, check a receipt again, a tampered
  receipt, and a phone. The browser's own record of every request is the witness that nothing was sent.
  With `--record site/data/walk-live.json` it writes the short record the page cites.
- `node scripts/render-og.mjs` redraws `media/og-card.jpg`, the card a shared link shows: the page's own first screen.
- `node scripts/gate-site.mjs <witness.mjs>` breaks the front door's own kernels on purpose
  (witness v0.6) and writes `site/data/witness.json`, which the page prints; CI re-derives it. The agent face's
  kernel and the measure are gated the same way in CI: every break must be caught.
- `node scripts/surface-gate.mjs` holds every page to the site's rules: no price anywhere,
  credits in full, no internal shorthand, figures matching the facts file, links that resolve.
- `node tools/serve.mjs` serves the site on 127.0.0.1 for local work.

Other pages: `estate.html` (every public build, searchable; `scripts/build-site.mjs`),
`explainer.html` / `prospectus.html` / `deck.html` (the film package, from `media/film/facts.json`),
`classic.html` (the previous front door, kept so nothing is lost), `legacy/` and the remaining
product pages (kept in place so no inbound link breaks).

Built by Kar for AI Native Solutions. MIT.

## Credits

Powered by the Konomi architecture, created by Thomas Frumkin.

DSI (Distributed Synthetic Intelligence) and GEP by Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC.

Draws on Distributed Synthetic Intelligence (DSI): Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC — "NEXUS — Distributed Synthetic Intelligence: Architecture, Ethics, and the GEP-Native Mind," 2026. Open Defensive Prior Art (Creative Commons).
