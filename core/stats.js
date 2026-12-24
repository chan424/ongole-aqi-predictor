/** Small, dependency-free statistics. Every function ignores null and NaN where it can. */
export const ok = (x) => typeof x === 'number' && Number.isFinite(x);
export const clean = (a) => a.filter(ok);
export const mean = (a) => { const v = clean(a); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
export const sd = (a) => { const v = clean(a); if (v.length < 2) return null; const m = mean(v); return Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1)); };
export function quantile(a, q) { const v = clean(a).sort((x, y) => x - y); if (!v.length) return null; const p = (v.length - 1) * q, i = Math.floor(p); return v[i] + (p - i) * ((v[i + 1] ?? v[i]) - v[i]); }
export const median = (a) => quantile(a, 0.5);
export const pairs = (x, y) => x.map((v, i) => [v, y[i]]).filter(([a, b]) => ok(a) && ok(b));
export function pearson(x, y) {
  const p = pairs(x, y); if (p.length < 3) return null;
  const mx = mean(p.map((d) => d[0])), my = mean(p.map((d) => d[1])); let a = 0, b = 0, c = 0;
  for (const [u, v] of p) { a += (u - mx) * (v - my); b += (u - mx) ** 2; c += (v - my) ** 2; }
  return b && c ? a / Math.sqrt(b * c) : null;
}
export function line(x, y) {
  const p = pairs(x, y); if (p.length < 2) return null;
  const mx = mean(p.map((d) => d[0])), my = mean(p.map((d) => d[1])); let a = 0, b = 0, s = 0, t = 0;
  for (const [u, v] of p) { a += (u - mx) * (v - my); b += (u - mx) ** 2; }
  if (!b) return null;
  const slope = a / b, intercept = my - slope * mx;
  for (const [u, v] of p) { s += (v - intercept - slope * u) ** 2; t += (v - my) ** 2; }
  return { slope, intercept, r2: t ? 1 - s / t : 1, n: p.length, se: p.length > 2 ? Math.sqrt(s / (p.length - 2) / b) : null };
}
export const rolling = (a, n, min = Math.ceil(n * 0.66)) => a.map((_, i) => { const v = clean(a.slice(Math.max(0, i - n + 1), i + 1)); return v.length >= min ? mean(v) : null; });
/** Seeded generator, so resampling gives the same answer every time. */
export function rng(seed = 1) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Difference in means (a − b) with a 95% block-bootstrap interval; blocks respect day-to-day memory. */
export function diffCI(a, b, { block = 7, runs = 600, seed = 7 } = {}) {
  a = clean(a); b = clean(b); if (a.length < block * 2 || b.length < block * 2) return null;
  const r = rng(seed), draw = (v) => { let s = 0, n = 0; while (n < v.length) { const st = Math.floor(r() * (v.length - block + 1)); for (let k = 0; k < block && n < v.length; k++, n++) s += v[st + k]; } return s / n; };
  const d = Array.from({ length: runs }, () => draw(a) - draw(b));
  return { diff: mean(a) - mean(b), lo: quantile(d, 0.025), hi: quantile(d, 0.975) };
}
const phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
/** Seasonal Mann-Kendall test and Sen slope per year. `rows` = [{year, month, value}] monthly means. */
export function seasonalTrend(rows) {
  let S = 0, V = 0; const slopes = [];
  for (let m = 1; m <= 12; m++) {
    const v = rows.filter((r) => r.month === m && ok(r.value)).sort((a, b) => a.year - b.year), n = v.length;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { S += Math.sign(v[j].value - v[i].value); slopes.push((v[j].value - v[i].value) / (v[j].year - v[i].year)); }
    V += (n * (n - 1) * (2 * n + 5)) / 18;
  }
  if (!slopes.length || !V) return null;
  const z = S === 0 ? 0 : (S - Math.sign(S)) / Math.sqrt(V);
  return { slope: median(slopes), p: Math.min(1, 2 * (1 - phi(Math.abs(z)))), S, z, pairs: slopes.length };
}
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) throw new Error('These inputs do not vary enough to fit a model.');
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
/** Ridge regression on standardised inputs. The intercept is not penalised. */
export function ridge(X, y, lambda = 1) {
  const n = X.length, k = X[0].length, mu = [], sg = [];
  for (let j = 0; j < k; j++) { const c = X.map((r) => r[j]); mu.push(mean(c)); sg.push(sd(c) || 1); }
  const Z = X.map((r) => r.map((v, j) => (v - mu[j]) / sg[j])), my = mean(y);
  const A = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => { let s = i === j ? lambda : 0; for (let r = 0; r < n; r++) s += Z[r][i] * Z[r][j]; return s; }));
  const w = solve(A, Array.from({ length: k }, (_, i) => { let s = 0; for (let r = 0; r < n; r++) s += Z[r][i] * (y[r] - my); return s; }));
  return { weights: w, predict: (x) => my + x.reduce((s, v, j) => s + w[j] * ((v - mu[j]) / sg[j]), 0) };
}
export const rmse = (a, b) => { const p = pairs(a, b); return p.length ? Math.sqrt(mean(p.map(([u, v]) => (u - v) ** 2))) : null; };
export const mae = (a, b) => { const p = pairs(a, b); return p.length ? mean(p.map(([u, v]) => Math.abs(u - v))) : null; };
export function km(a, b) { const R = Math.PI / 180, x = (b.lon - a.lon) * R * Math.cos(((a.lat + b.lat) / 2) * R), y = (b.lat - a.lat) * R; return 6371 * Math.hypot(x, y); }
/** Inverse-distance weighted estimate at a point. */
export function idw(pts, at, power = 2) { let s = 0, w = 0; for (const p of pts) { const d = km(p, at); if (d < 0.001) return p.value; const k = 1 / d ** power; s += k * p.value; w += k; } return w ? s / w : null; }
/** Leave-one-out error of the interpolation: how wrong it is where we can check. */
export const idwError = (pts, power) => (pts.length < 4 ? null : rmse(pts.map((p) => p.value), pts.map((p, i) => idw(pts.filter((_, j) => j !== i), p, power))));
/** Getis-Ord Gi*: z-scores for clusters of high or low values within `radius` km. */
export function giStar(pts, radius) {
  const n = pts.length, v = pts.map((p) => p.value), m = mean(v), s = Math.sqrt(mean(v.map((x) => x * x)) - m * m);
  return pts.map((p) => { let w = 0, sum = 0; for (const q of pts) if (km(p, q) <= radius) { w++; sum += q.value; } const den = s * Math.sqrt((n * w - w * w) / (n - 1)); return { ...p, neighbours: w - 1, z: den > 1e-9 ? (sum - m * w) / den : 0 }; });
}
export function parseCSV(text, { maxRows = 100000 } = {}) {
  const rows = []; let row = [], cell = '', q = false; text = text.replace(/^\uFEFF/, '');
  const push = () => { row.push(cell.trim()); cell = ''; }, end = () => { push(); if (row.some((c) => c !== '')) rows.push(row); row = []; if (rows.length > maxRows + 1) throw new Error(`This file has more than ${maxRows.toLocaleString('en-IN')} rows. Split it and try again.`); };
  for (let i = 0; i < text.length; i++) { const c = text[i]; if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"') q = true; else if (c === ',') push(); else if (c === '\n') end(); else if (c !== '\r') cell += c; }
  if (cell !== '' || row.length) end();
  if (rows.length < 2) throw new Error('This file needs a header row and at least one row of data.');
  const head = rows[0].map((h) => h.toLowerCase());
  return rows.slice(1).map((r) => { const o = Object.create(null); head.forEach((h, i) => { o[h] = r[i] ?? ''; }); return o; });
}
export const num = (s) => { if (s == null || String(s).trim() === '') return null; const n = Number(s); return Number.isFinite(n) ? n : null; };
/** Reads chosen columns as numbers. `need` = {key: [accepted header names]}. */
export function columns(rows, need, optional = {}) {
  const have = Object.keys(rows[0] || {}), find = (names) => names.find((n) => have.includes(n)), out = {};
  for (const [k, names] of Object.entries(need)) { const h = find(names); if (!h) throw new Error(`Missing a column named "${names[0]}". Found: ${have.join(', ').slice(0, 120)}.`); out[k] = rows.map((r) => r[h]); }
  for (const [k, names] of Object.entries(optional)) { const h = find(names); out[k] = h ? rows.map((r) => r[h]) : null; }
  return out;
}
/** Quotes a CSV cell and defuses spreadsheet formulas in text cells. */
export const csvCell = (v) => { if (v == null) return ''; let s = String(v); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export const toCSV = (head, rows) => [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
/** First-order decay rate per hour from timed readings above a background level. */
export function decay(minutes, conc, background = 0) {
  const p = pairs(minutes, conc).filter(([, c]) => c - background > 0.5); if (p.length < 5) return null;
  const f = line(p.map((d) => d[0] / 60), p.map((d) => Math.log(d[1] - background)));
  return f && { rate: -f.slope, r2: f.r2, n: f.n, se: f.se, start: Math.exp(f.intercept) + background };
}
