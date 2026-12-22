// ════════════════════════════════════════════════════════════════
// vendor/light/light-store.mjs — the LIGHT store shim. One small door through which an organ keeps a store or speaks on a
// channel in LIGHT, the estate's own lossless codec (created in the Konomi frame, Thomas Frumkin; vendored beside this file,
// pinned in SOURCE.json). It WRITES LIGHT and READS LIGHT or the plain JSON an older version of the organ left behind, so an
// organ can switch without migrating anything first. Pure of surprises:
//   · atomic     a write goes to a temp file beside the target and is renamed over it; a failed write leaves the old file
//                exactly as it was and no temp file behind
//   · verified   the LIGHT bytes are decoded in memory and must equal the input before anything touches the disk
//   · total      the result-object calls never throw on garbage (a bad path, bytes that are not LIGHT, a truncated or
//                tampered file, a value that is not JSON): they return { ok:false, why }. loadJson and saveJson are the
//                exception, on purpose: drop-ins for JSON.parse(readFileSync()) and writeFileSync(JSON.stringify()), they
//                throw as the calls they replace did.
//   · open       a file whose first bytes are not the LIGHT vault magic is read as it is, so old JSON and JSONL still load.
//                A store is a one-entry LIGHT vault ('LVT1', entry 'store'): any LIGHT tool opens it.
//   · never worse a write that LIGHT would make larger (a file of a few dozen bytes) is written plain: LIGHT where it wins. The result says which.
//   · v2         the dictionary is dict/v2.dict, the public dictionary with every line that names a locally run model, a local path or a private
//                repository left out. A machine that still holds data written under the withdrawn v1 can name that dictionary (makeStore's third
//                argument, or LIGHT_LEGACY_DICT, a list of paths): it then READS v1 data and WRITES v2. The public repositories hold v2 only.
//
//   channels   pack(value) → { ok, bytes }          unpack(bytes) → { ok, value, format }
//              packBytes(bytes)                     unpackBytes(bytes) → { ok, bytes, format }   format: 'light' | 'plain'
//   a file     readStore(path, fallback) → { ok, value, format, missing?, why? }      loadStore(path, fallback) → value
//              writeStore(path, value) → { ok, in, out, format, why? }         format: 'light' | 'plain' (what was written)
//   lines      readLines(path) → { ok, value:[…], bad, format }   writeLines(path, records)   appendLines(path, records)
//              (appendLines reads the whole store and rewrites it: right for the estate's small growing stores, wrong for a
//              hot log)
//   bytes      readBytes(path) · writeBytes(path, bytes)      inspectBytes(bytes) → { format, dictId?, current? }      upgrade(path) → re-encode one LIGHT file under this dictionary
//   drop-ins   loadJson(path) · saveJson(path, value)
//   makeStore(dict, kit?, legacy?) → the same calls, over a chosen dictionary (null = none), for the tests a chosen vault kit, and a list of
//              older dictionaries to read; the default export set uses dict/v2.dict and the dictionaries LIGHT_LEGACY_DICT names
// ════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, renameSync, mkdirSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { prime } from './codec.mjs';
import { pack as vpack, unpack as vunpack, VMAGIC } from './vault.mjs';
import { dictIdOf } from './packet.mjs';

export const ENTRY = 'store';
const te = new TextEncoder(), td = new TextDecoder('utf-8', { fatal: true });
const fail = (why) => ({ ok: false, why });
const isLight = (b) => b.length >= VMAGIC.length && VMAGIC.every((m, i) => b[i] === m);
const reason = (e) => String((e && e.message) || e);

/** The dictionary at a URL, or null when it is not there (the store then speaks without one). */
export function loadDict(url) {
  try { return new Uint8Array(readFileSync(url)); } catch { return null; }
}

/** The dictionaries a comma-separated list of paths names (those that are not there are left out): the older ones a machine still holds. */
export function loadLegacy(spec) {
  return String(spec || '').split(',').map((p) => p.trim()).filter((p) => p !== '').map((p) => loadDict(p)).filter((d) => d !== null);
}

export const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

export function makeStore(dict, kit = { pack: vpack, unpack: vunpack }, legacy = []) {
  const id = dict instanceof Uint8Array && dict.length > 0 ? dictIdOf(dict) : 0;
  let primed = null;
  const model = () => (primed ??= prime(dict));
  const old = new Map((Array.isArray(legacy) ? legacy : []).filter((d) => d instanceof Uint8Array && d.length !== 0).map((d) => [dictIdOf(d), d]));
  const oldPrimed = new Map();
  const dictFor = (d) => {
    if (d === id) return model();
    if (!old.has(d)) return null;
    if (!oldPrimed.has(d)) oldPrimed.set(d, prime(old.get(d)));
    return oldPrimed.get(d);
  };

  function fromLight(buf) {
    if (!(buf instanceof Uint8Array)) return fail('not bytes');
    if (!isLight(buf)) return { ok: true, bytes: buf, format: 'plain' };
    try {
      const u = kit.unpack(buf, dictFor);
      if (!u.ok) return fail(u.why);
      if (u.entries.length !== 1 || u.entries[0].path !== ENTRY) return fail('a LIGHT vault, but not a store');
      return { ok: true, bytes: u.entries[0].bytes, format: 'light' };
    } catch (e) { return fail('could not decode: ' + reason(e)); }
  }

  function toLight(bytes) {
    if (!(bytes instanceof Uint8Array)) return fail('not bytes');
    try {
      const v = kit.pack([{ path: ENTRY, bytes }], id === 0 ? {} : { dictId: id, primed: model() });
      if (!v.ok) return fail(v.why);
      const back = fromLight(v.bytes);
      return back.ok && same(back.bytes, bytes) ? { ok: true, bytes: v.bytes } : fail('the LIGHT bytes did not read back the same, so nothing is written');
    } catch (e) { return fail('could not encode: ' + reason(e)); }
  }

  const parse = (bytes) => { try { return { ok: true, value: JSON.parse(td.decode(bytes)) }; } catch { return fail('not JSON'); } };
  const stringify = (value) => {
    try { const s = JSON.stringify(value); return typeof s === 'string' ? { ok: true, bytes: te.encode(s) } : fail('not JSON'); } catch { return fail('not JSON'); }
  };

  const pack = (value) => { const s = stringify(value); return s.ok ? toLight(s.bytes) : s; };
  const unpack = (buf) => { const b = fromLight(buf); if (!b.ok) return b; const p = parse(b.bytes); return p.ok ? { ok: true, value: p.value, format: b.format } : p; };

  function readBytes(path) {
    let raw;
    try { raw = new Uint8Array(readFileSync(path)); } catch (e) { return { ok: false, missing: !!e && e.code === 'ENOENT', why: 'could not read: ' + reason(e) }; }
    return fromLight(raw);
  }

  function writeBytes(path, bytes) {
    if (typeof path !== 'string' || path === '') return fail('no path');
    const l = toLight(bytes);
    if (!l.ok) return l;
    // LIGHT where it wins: a file LIGHT would make larger is kept as it is (bytes that begin like a vault are never left plain: they would be read as one)
    const plain = l.bytes.length >= bytes.length && !isLight(bytes);
    const data = plain ? bytes : l.bytes;
    const tmp = path + '.' + process.pid + '.tmp';
    try {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(tmp, data);
      renameSync(tmp, path);
    } catch (e) {
      try { rmSync(tmp, { force: true }); } catch { /* nothing more to clean */ }
      return fail('write failed: ' + reason(e));
    }
    return { ok: true, in: bytes.length, out: data.length, format: plain ? 'plain' : 'light' };
  }

  /** what bytes are: plain, or a LIGHT vault and the dictionary id it names (current: it is this store's own) */
  function inspectBytes(buf) {
    if (!(buf instanceof Uint8Array) || !isLight(buf) || buf.length < 9) return { format: 'plain' };
    const dictId = new DataView(buf.buffer, buf.byteOffset, buf.byteLength).getUint32(5);
    return { format: 'light', dictId, current: dictId === 0 || dictId === id };
  }

  /** re-encode one LIGHT file written under an older dictionary, under this one; the new file is read back and must equal the old one's bytes before it replaces it */
  function upgrade(path) {
    let raw;
    try { raw = new Uint8Array(readFileSync(path)); } catch (e) { return { ok: false, why: 'could not read: ' + reason(e) }; }
    const i = inspectBytes(raw);
    if (i.format !== 'light' || i.current) return { ok: true, changed: false, was: i.format };
    const b = fromLight(raw);
    if (!b.ok) return b;
    const w = writeBytes(path, b.bytes);
    if (!w.ok) return w;
    const back = readBytes(path);
    if (!back.ok) return fail('the upgraded file did not read back');
    if (!same(back.bytes, b.bytes)) return fail('the upgraded file did not read back the same');
    return { ok: true, changed: true, was: 'light', in: b.bytes.length, out: w.out };
  }

  function readStore(path, fallback) {
    const b = readBytes(path);
    if (!b.ok) return { ok: false, value: fallback, missing: b.missing === true, why: b.why };
    const p = parse(b.bytes);
    return p.ok ? { ok: true, value: p.value, format: b.format } : { ok: false, value: fallback, why: p.why };
  }
  const loadStore = (path, fallback) => readStore(path, fallback).value;
  const writeStore = (path, value) => { const s = stringify(value); return s.ok ? writeBytes(path, s.bytes) : s; };

  function readLines(path) {
    const b = readBytes(path);
    if (!b.ok) return { ok: false, value: [], missing: b.missing === true, why: b.why };
    let text;
    try { text = td.decode(b.bytes); } catch { return { ok: false, value: [], why: 'not text' }; }
    const value = [];
    let bad = 0;
    for (const line of text.split('\n')) {
      if (line.trim() === '') continue;
      try { value.push(JSON.parse(line)); } catch { bad++; }
    }
    return { ok: true, value, bad, format: b.format };
  }
  const linesOf = (records) => {
    if (!Array.isArray(records)) return fail('records is a list');
    const out = [];
    for (const r of records) { const s = stringify(r); if (!s.ok) return s; out.push(td.decode(s.bytes)); }
    return { ok: true, bytes: te.encode(out.map((l) => l + '\n').join('')) };
  };
  const writeLines = (path, records) => { const l = linesOf(records); return l.ok ? writeBytes(path, l.bytes) : l; };
  function appendLines(path, records) {
    const add = linesOf(records);
    if (!add.ok) return add;
    const cur = readBytes(path);
    if (!cur.ok && !cur.missing) return fail('the store is there but will not read, so nothing is appended: ' + cur.why);
    const old = cur.ok ? cur.bytes : new Uint8Array(0);
    const glue = old.length > 0 && old[old.length - 1] !== 10 ? 1 : 0;
    const all = new Uint8Array(old.length + glue + add.bytes.length);
    all.set(old, 0);
    if (glue === 1) all[old.length] = 10;
    all.set(add.bytes, old.length + glue);
    return writeBytes(path, all);
  }

  function loadJson(path) {
    const b = fromLight(new Uint8Array(readFileSync(path)));
    if (!b.ok) throw new Error('light-store: ' + path + ': ' + b.why);
    return JSON.parse(td.decode(b.bytes));
  }
  function saveJson(path, value) {
    const w = writeStore(path, value);
    if (!w.ok) throw new Error('light-store: ' + path + ': ' + w.why);
  }

  return { id, pack, unpack, packBytes: toLight, unpackBytes: fromLight, readBytes, writeBytes, inspectBytes, upgrade, readStore, loadStore, writeStore, readLines, writeLines, appendLines, loadJson, saveJson };
}

const S = makeStore(loadDict(new URL('./dict/v2.dict', import.meta.url)), undefined, loadLegacy(process.env.LIGHT_LEGACY_DICT));
export const STORE_ID = S.id;
export const { pack, unpack, packBytes, unpackBytes, readBytes, writeBytes, inspectBytes, upgrade, readStore, loadStore, writeStore, readLines, writeLines, appendLines, loadJson, saveJson } = S;
