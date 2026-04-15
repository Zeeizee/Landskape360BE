/**
 * Parse TTL strings like 15m, 7d, 12h into milliseconds.
 * @param {string} str
 */
export function parseDurationMs(str) {
  if (!str || typeof str !== 'string') {
    return 7 * 24 * 60 * 60 * 1000;
  }
  const m = /^(\d+)(ms|s|m|h|d)$/i.exec(str.trim());
  if (!m) return 7 * 24 * 60 * 60 * 1000;
  const n = Number(m[1]);
  const u = m[2].toLowerCase();
  const table = { ms: 1, s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return n * (table[u] ?? 86_400_000);
}
