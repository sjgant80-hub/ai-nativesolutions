// Deterministic PRNG (mulberry32). No clock, no Math.random: same seed => same stream, every run.
export function rng(seed) {
  let a = Number.isFinite(seed) ? seed >>> 0 : 0;
  return function next() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
