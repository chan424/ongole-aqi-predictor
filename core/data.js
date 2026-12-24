/** Live and bundled data. Responses are treated as untrusted: only numbers and dates are read. */
import { ok } from './stats.js';
const AIR = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const WX = 'https://api.open-meteo.com/v1/forecast';
const FIELDS = { pm25: 'pm2_5', pm10: 'pm10', no2: 'nitrogen_dioxide', o3: 'ozone', co: 'carbon_monoxide', so2: 'sulphur_dioxide' };
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
async function getJSON(url, { ttl = 0 } = {}) {
  const key = 'air:' + url;
  if (ttl) try { const c = JSON.parse(localStorage.getItem(key)); if (c && Date.now() - c.t < ttl) return c.d; } catch { /* storage may be off */ }
  let r;
  try { r = await fetch(url, { signal: AbortSignal.timeout(15000), credentials: 'omit', referrerPolicy: 'no-referrer' }); }
  catch { throw new Error('Could not reach the air quality service. Check your connection, then try again.'); }
  if (r.status === 429) throw new Error('The free air quality service is busy. Wait a minute, then try again.');
  if (!r.ok) throw new Error(`The air quality service answered with error ${r.status}. Try again later.`);
  const d = await r.json();
  if (ttl) try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d })); } catch { try { Object.keys(localStorage).filter((k) => k.startsWith('air:')).forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ } }
  return d;
}
const series = (h, name, scale = 1) => (Array.isArray(h?.[name]) ? h[name].map((v) => (ok(v) ? v * scale : null)) : []);
function shape(raw) {
  const time = Array.isArray(raw?.hourly?.time) ? raw.hourly.time : [];
  if (!time.length || !time.every((t) => TIME.test(t))) throw new Error('The air quality service sent an answer this page does not understand.');
  const o = { time }; for (const [k, f] of Object.entries(FIELDS)) o[k] = series(raw.hourly, f, k === 'co' ? 0.001 : 1); // CO arrives in µg/m³
  return o;
}
const coord = (n, max) => { if (!ok(n) || Math.abs(n) > max) throw new Error('That location is not valid.'); return n.toFixed(3); };
/** Hourly air quality around now for one or many places. Times are India Standard Time. */
export async function air(places, { past = 7, ahead = 1 } = {}) {
  const many = Array.isArray(places), list = many ? places : [places];
  const u = `${AIR}?latitude=${list.map((p) => coord(p.lat, 90))}&longitude=${list.map((p) => coord(p.lon, 180))}&hourly=${Object.values(FIELDS)}&past_days=${past}&forecast_days=${ahead}&timezone=Asia%2FKolkata`;
  const raw = await getJSON(u, { ttl: 20 * 6e4 }), out = (Array.isArray(raw) ? raw : [raw]).map(shape);
  if (out.length !== list.length) throw new Error('The air quality service left out some places. Try again.');
  return many ? out : out[0];
}
export async function weather(p, { past = 7, ahead = 4 } = {}) {
  const f = { rain: 'precipitation_sum', temp: 'temperature_2m_mean', rh: 'relative_humidity_2m_mean', wind: 'wind_speed_10m_mean' };
  const raw = await getJSON(`${WX}?latitude=${coord(p.lat, 90)}&longitude=${coord(p.lon, 180)}&daily=${Object.values(f)}&past_days=${past}&forecast_days=${ahead}&timezone=Asia%2FKolkata`, { ttl: 60 * 6e4 });
  const o = { time: raw?.daily?.time || [] }; for (const k in f) o[k] = series(raw.daily, f[k]); return o;
}
export async function history(id) {
  if (!/^[a-z]+$/.test(id)) throw new Error('Unknown city.');
  const r = await fetch(new URL(`../data/${id}.json`, import.meta.url)); if (!r.ok) throw new Error('The saved history for this city did not load. Reload the page.');
  const d = await r.json(), t0 = Date.parse(d.start + 'T00:00:00Z');
  d.time = d.pm25.map((_, i) => new Date(t0 + i * 864e5).toISOString().slice(0, 10)); return d;
}
/** Index of the hour that is happening now in India. */
export function nowIndex(time) { const n = new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 13) + ':00'; let i = -1; time.forEach((t, k) => { if (t <= n) i = k; }); return i; }
/** Averages over the CPCB windows ending at hour i: 8 h for ozone and CO, 24 h for the rest. */
export function windowed(a, i) { const o = {}; for (const k of Object.keys(FIELDS)) { const n = k === 'o3' || k === 'co' ? 8 : 24, v = a[k].slice(Math.max(0, i - n + 1), i + 1).filter(ok); o[k] = v.length >= n * 0.66 ? v.reduce((s, x) => s + x, 0) / v.length : null; } return o; }
export function monthly(h, key) { const m = new Map(); h.time.forEach((t, i) => { const k = t.slice(0, 7); if (!m.has(k)) m.set(k, []); if (ok(h[key][i])) m.get(k).push(h[key][i]); }); return [...m].map(([k, v]) => ({ key: k, year: +k.slice(0, 4), month: +k.slice(5), value: v.length >= 20 ? v.reduce((s, x) => s + x, 0) / v.length : null })); }
