// chrome.mjs — a real Chrome driven from node with no packages: headless, a profile of its own in the temp folder, closed when done. For the live sessions and the walk of every control (scripts/live.mjs).
// Every request of the page, of its workers and of its service worker is written down here by the browser itself, so the page's own counter has a witness that is not the page.
//   const c = await chrome({ width, height, profile, dead });   profile: use this folder and leave it (else a new one, removed on close); dead: no address resolves, as with the cable out
//   await c.goto(url); await c.run(expression); await c.click(id); await c.type(id, text); await c.files(id, [paths]); await c.drop(id, [paths]); await c.shot(path); c.requests; c.problems; await c.close();
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const PATHS = ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function chrome({ width = 1280, height = 900, profile = null, dead = false } = {}) {
  const dir = profile || mkdtempSync(join(tmpdir(), 'priv-chrome-')), down = join(dir, 'downloads'), file = join(dir, 'DevToolsActivePort'); mkdirSync(down, { recursive: true });
  if (existsSync(file)) unlinkSync(file);
  const flags = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--disable-background-networking', `--window-size=${width},${height}`, ...(dead ? ['--host-resolver-rules=MAP * ~NOTFOUND'] : []), ...(process.env.CI ? ['--no-sandbox', '--enable-unsafe-swiftshader'] : [])];   // a hosted runner has neither user namespaces nor a graphics card
  const p = spawn(PATHS.find(existsSync), [...flags, 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 150 && !(existsSync(file) && readFileSync(file, 'utf8').includes('\n')); i++) await sleep(100);
  const port = readFileSync(file, 'utf8').split('\n')[0], tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(), ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pend = new Map(), waits = [], requests = [], problems = [], who = new Map();
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const k = ++id; pend.set(k, { res, rej, method }); ws.send(JSON.stringify({ id: k, method, params, ...(sessionId ? { sessionId } : {}) })); });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data), x = m.params;
    if (m.id) { const q = pend.get(m.id); pend.delete(m.id); if (m.error) q.rej(new Error(`${q.method}: ${m.error.message}`)); else q.res(m.result); return; }
    if (m.method === 'Target.attachedToTarget') { const s = x.sessionId; who.set(s, x.targetInfo.type); for (const k of ['Network.enable', 'Runtime.enable', 'Runtime.runIfWaitingForDebugger']) send(k, {}, s).catch(() => {}); }   // it was held at its first line until its requests could be seen; now it runs
    if (m.method === 'Network.requestWillBeSent' && !/^(blob|data|about|chrome)/.test(x.request.url)) requests.push({ url: x.request.url, method: x.request.method, body: x.request.hasPostData === true, by: who.get(m.sessionId) || 'page', at: Date.now() });
    if (m.method === 'Runtime.exceptionThrown') problems.push(`${x.exceptionDetails.text} ${x.exceptionDetails.exception ? x.exceptionDetails.exception.description || '' : ''}`.slice(0, 400));
    if (m.method === 'Log.entryAdded' && x.entry.level === 'error') problems.push(`${x.entry.text} ${x.entry.url || ''}`.slice(0, 300));
    for (const w of waits.filter((w) => w.method === m.method)) { waits.splice(waits.indexOf(w), 1); w.r(x); }
  };
  const once = (method) => new Promise((r) => { waits.push({ method, r }); });
  for (const d of ['Page', 'Runtime', 'Network', 'DOM', 'Log']) await send(`${d}.enable`);
  await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });
  await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: down });
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
  const run = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text); return r.result.value; };
  const until = async (expression, secs = 60) => { for (let i = 0; i < secs * 10; i++) { if (await run(`!!(${expression})`)) return true; await sleep(100); } return false; };
  // where an element is on the screen, once it has been brought into view: null when it is hidden, switched off, or something else lies over it
  const spot = (sel) => run(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e || e.disabled) return null; e.scrollIntoView({ block: 'center', behavior: 'instant' }); const b = e.getBoundingClientRect(); if (!b.width || !b.height) return null; const x = b.left + b.width / 2, y = b.top + b.height / 2, t = document.elementFromPoint(x, y); return t && (t === e || e.contains(t) || t.contains(e)) ? { x, y } : null; })()`);
  const sel = (s) => (/^[A-Za-z][\w-]*$/.test(s) ? `#${s}` : s), node = async (s) => { const { root } = await send('DOM.getDocument'); return (await send('DOM.querySelector', { nodeId: root.nodeId, selector: sel(s) })).nodeId; };
  const click = async (s) => { const at = await spot(sel(s)); if (!at) throw new Error(`${s} cannot be pressed`); for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: 1 }); };
  return {
    send, run, until, click, requests, problems, downloads: down, dir,
    async goto(url) { const l = once('Page.loadEventFired'); await send('Page.navigate', { url }); await l; },
    async type(s, text) { await run(`(() => { const e = document.querySelector(${JSON.stringify(sel(s))}); e.focus(); e.select && e.select(); })()`); await send('Input.insertText', { text }); },
    async enter() { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); },
    async files(s, paths) { await send('DOM.setFileInputFiles', { nodeId: await node(s), files: paths }); },
    async drop(s, paths) { const at = await spot(sel(s)), data = { items: [], files: paths, dragOperationsMask: 1 }; for (const type of ['dragEnter', 'dragOver', 'drop']) await send('Input.dispatchDragEvent', { type, ...at, data }); },
    async shot(path, full = false) { const h = full ? Math.min(16000, await run('document.documentElement.scrollHeight')) : 0, { data } = await send('Page.captureScreenshot', { format: 'png', ...(full ? { captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: h, scale: 1 } } : {}) }); writeFileSync(path, Buffer.from(data, 'base64')); },
    // only a profile this function made is removed
    async close() { try { await Promise.race([send('Browser.close'), sleep(3000)]); } catch { /* it is going */ } await sleep(400); if (p.exitCode === null) p.kill(); if (!profile) for (let i = 0; i < 20; i++) { try { rmSync(dir, { recursive: true, force: true }); break; } catch { await sleep(300); } } },
  };
}
