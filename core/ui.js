/** Page building blocks. Text always goes in through textContent, never as HTML. */
import { contrastAt, visibilityKm, category, overall } from './aqi.js';
import { air, nowIndex, windowed } from './data.js';
import { toCSV } from './stats.js';
const NS = 'http://www.w3.org/2000/svg';
export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'value') n.value = v; else n.setAttribute(k, v === true ? '' : v); }
  n.append(...kids.flat().filter((x) => x != null && x !== false)); return n;
}
export function svg(tag, attrs = {}, ...kids) { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v); n.append(...kids.flat().filter((x) => x != null)); return n; }
export const fmt = (x, d = 0) => (x == null || !Number.isFinite(x) ? 'no data' : x.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d }));
export const signed = (x, d = 1) => (x == null ? 'no data' : (x > 0 ? '+' : x < 0 ? '−' : '') + fmt(Math.abs(x), d));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthName = (m) => MON[m - 1];
export const day = (iso) => `${+iso.slice(8, 10)} ${MON[+iso.slice(5, 7) - 1]}` + (iso.length > 10 ? ` ${iso.slice(11, 16)}` : ` ${iso.slice(0, 4)}`);
export const main = () => document.querySelector('main');
export const section = (title, intro, ...kids) => el('section', {}, el('h2', { text: title }), intro && el('p', { class: 'intro', text: intro }), ...kids);
export const facts = (rows) => el('dl', { class: 'facts' }, rows.map(([k, v, note]) => el('div', {}, el('dt', { text: k }), el('dd', { text: v }), note && el('p', { text: note }))));
export const note = (text, kind = '') => el('p', { class: 'note ' + kind, text });
export function select(label, options, value, onpick) { const s = el('select', { onchange: () => onpick(s.value) }, options.map(([v, t]) => el('option', { value: v, text: t, selected: v === value }))); return el('label', { class: 'field' }, el('span', { text: label }), s); }
export function number(label, value, { min, max, step = 1, unit = '' }, oninput) { const i = el('input', { type: 'number', value, min, max, step, inputmode: 'decimal' }); i.addEventListener('input', () => { const n = Number(i.value), good = i.value !== '' && Number.isFinite(n) && n >= min && n <= max; i.setAttribute('aria-invalid', String(!good)); if (good) oninput(n); }); return el('label', { class: 'field' }, el('span', { text: unit ? `${label} (${unit})` : label }), i); }
export const button = (text, onclick, kind = '') => el('button', { type: 'button', class: kind, onclick, text });
export const controls = (...k) => el('div', { class: 'controls' }, ...k);
/** Runs work inside a region: keeps the old view dimmed while loading, and explains failures with a retry. */
export async function load(region, work) {
  const turn = (region._turn = (region._turn || 0) + 1); region.classList.add('busy'); region.setAttribute('aria-busy', 'true'); if (!region.childNodes.length) region.append(note('Loading data…'));
  let kids; try { kids = await work(); } catch (e) { console.warn(e); kids = [el('div', { class: 'problem', role: 'alert' }, el('p', { text: e?.message || 'Something went wrong.' }), button('Try again', () => load(region, work)))]; }
  if (turn !== region._turn) return; region.replaceChildren(...[kids].flat().filter(Boolean)); region.classList.remove('busy'); region.removeAttribute('aria-busy');
}
export function download(name, content, type = 'text/csv;charset=utf-8') { const u = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type })), a = el('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
export const saveCSV = (name, head, rows) => download(name, toCSV(head, rows));
/** A CSV picker. The file is read in this browser and is not uploaded. */
export function csvPicker(label, onText, { maxMB = 10 } = {}) {
  const msg = el('p', { class: 'filemsg', role: 'status' }), i = el('input', { type: 'file', accept: '.csv,text/csv' });
  i.addEventListener('change', async () => { const f = i.files[0]; if (!f) return; try { if (f.size > maxMB * 1048576) throw new Error(`This file is larger than ${maxMB} MB. Split it and try again.`); await onText(await f.text(), f.name); msg.textContent = `Using ${f.name}. It stays on this device.`; msg.className = 'filemsg'; } catch (e) { msg.textContent = e.message; msg.className = 'filemsg bad'; } i.value = ''; });
  return el('div', { class: 'picker' }, el('label', { class: 'field' }, el('span', { text: label }), i), msg);
}
const ridge = (seed, base, amp) => { let d = `M0 220`; for (let x = 0; x <= 1200; x += 12) d += `L${x} ${(base - amp * (0.5 * Math.sin(x / 97 + seed) + 0.3 * Math.sin(x / 41 + seed * 2.3) + 0.2 * Math.sin(x / 17 + seed * 3.1))).toFixed(1)}`; return d + 'L1200 220Z'; };
const town = () => { let d = 'M0 220', x = 0, i = 0; while (x < 1200) { const w = 22 + ((i * 37) % 34), h = 22 + ((i * 53) % 46) + (i % 9 === 4 ? 26 : 0); d += `L${x} ${212 - h}L${x + w} ${212 - h}`; if (i % 5 === 2) d += `L${x + w} ${196 - h}L${x + w + 7} ${196 - h}L${x + w + 7} ${212 - h}`; x += w + (i % 5 === 2 ? 7 : 0); i++; } return d + 'L1200 220Z'; };
const LAYERS = [[15, ridge(1.2, 78, 34)], [6, ridge(4.1, 118, 26)], [2, ridge(7.7, 150, 16)], [0.3, town()]];
/** The skyline. Each layer keeps exactly the contrast that air with this much PM2.5 leaves at its distance. */
export function skyline(pm25) {
  const s = svg('svg', { viewBox: '0 0 1200 220', preserveAspectRatio: 'xMidYMax slice', class: 'skyline', role: 'img', 'aria-label': `Drawing of a skyline. At ${fmt(pm25)} µg/m³ of PM2.5, hills are visible to about ${fmt(visibilityKm(pm25))} km.` });
  for (const [km, d] of LAYERS) s.append(svg('path', { d, class: 'ridge', opacity: contrastAt(km, pm25).toFixed(3) })); return s;
}
/** Live reading for a place, painted into the page header. */
export async function sky(place) {
  const h = document.querySelector('.sky'); if (!h) return null; let box = h.querySelector('.reading'); if (!box) { box = el('div', { class: 'reading', role: 'status' }); h.append(box); }
  const paint = (pm) => { h.querySelector('.skyline')?.remove(); h.prepend(skyline(pm)); h.style.setProperty('--haze', String(Math.min(1, pm / 180).toFixed(3))); };
  try {
    const a = await air(place), i = nowIndex(a.time), w = windowed(a, i), o = overall(w), pm = a.pm25[i] ?? w.pm25 ?? 0, c = category(o.aqi); paint(pm);
    const chip = el('i', { class: 'chip' }); if (c) chip.style.background = c.color;
    box.replaceChildren(el('p', { class: 'big' }, String(o.aqi ?? 'no data')), el('div', {}, el('p', { class: 'cat' }, chip, c ? c.name : 'Not enough data'), el('p', { text: `AQI estimate for ${place.name}. PM2.5 now ${fmt(pm)} µg/m³, so hills fade out at about ${fmt(visibilityKm(pm))} km.` })));
    return { a, i, w, o, c };
  } catch (e) { console.warn(e); paint(40); box.replaceChildren(el('p', { text: 'Live reading unavailable. ' + e.message })); return null; }
}
