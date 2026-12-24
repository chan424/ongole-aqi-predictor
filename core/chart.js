/** SVG charts with a crosshair, a table view and CSV export. Drawn at real pixel width. */
import { el, svg, fmt, saveCSV } from './ui.js';
import { ok, quantile } from './stats.js';
const tip = () => { let t = document.querySelector('.tip'); if (!t) { t = el('div', { class: 'tip', hidden: true }); document.body.append(t); } return t; };
function showTip(x, y, title, rows) { const t = tip(); t.replaceChildren(el('p', { text: title }), ...rows.map(([v, name, slot]) => el('p', {}, slot && el('i', { class: 'key s' + slot }), el('b', { text: v }), ' ' + (name || '')))); t.hidden = false; const w = t.offsetWidth, h = t.offsetHeight; t.style.left = Math.max(6, Math.min(innerWidth - w - 6, x + 14)) + 'px'; t.style.top = (y - h - 12 < 6 ? y + 16 : y - h - 12) + 'px'; }
const hideTip = () => { tip().hidden = true; };
export function ticks(lo, hi, n = 5) { if (!(hi > lo)) hi = lo + 1; const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= raw), out = []; for (let v = Math.ceil(lo / s - 1e-9) * s; v <= hi + s * 1e-6; v += s) out.push(+v.toFixed(10)); return out; }
const tick = (v) => v.toLocaleString('en-IN', { maximumFractionDigits: 2 });
function frame({ title, sub, legend, height = 260, table }, draw) {
  const plot = el('div', { class: 'plot' }), fig = el('figure', {}, el('figcaption', {}, el('h3', { text: title }), sub && el('p', { text: sub })));
  if (legend?.length > 1) fig.append(el('ul', { class: 'legend' }, legend.map(([n, slot, dot]) => el('li', {}, el('i', { class: `key s${slot}${dot ? ' dot' : ''}` }), n))));
  fig.append(plot);
  if (table) { const cap = 300, d = el('details', {}, el('summary', { text: 'Show the numbers' })); d.addEventListener('toggle', () => { if (!d.open || d.childNodes.length > 1) return; d.append(el('div', { class: 'scroll', tabindex: 0, role: 'region', 'aria-label': title }, el('table', {}, el('thead', {}, el('tr', {}, table.head.map((h) => el('th', { scope: 'col', text: h })))), el('tbody', {}, table.rows.slice(0, cap).map((r) => el('tr', {}, r.map((c) => el('td', { text: c == null ? '' : typeof c === 'number' ? tick(c) : c }))))))), table.rows.length > cap && el('p', { text: `First ${cap} of ${fmt(table.rows.length)} rows. Download for the rest.` }), el('button', { type: 'button', text: 'Download CSV', onclick: () => saveCSV(title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.csv', table.head, table.rows) })); }); fig.append(d); }
  let last = 0; const render = () => { const w = Math.round(plot.clientWidth); if (!w || w === last) return; last = w; const s = svg('svg', { width: w, height, viewBox: `0 0 ${w} ${height}`, role: 'img', 'aria-label': title + (sub ? '. ' + sub : '') }); draw(s, w, height); plot.replaceChildren(s); };
  new ResizeObserver(render).observe(plot); setTimeout(render); return fig; // the timer covers background tabs, where observers wait
}
function yAxis(s, w, L, R, y, ts) { for (const t of ts) s.append(svg('line', { x1: L, x2: w - R, y1: y(t), y2: y(t), class: 'grid' }), svg('text', { x: L - 8, y: y(t) + 4, 'text-anchor': 'end' }, tick(t))); }
function refLines(s, refs, L, w, R, y) { for (const r of refs) s.append(svg('line', { x1: L, x2: w - R, y1: y(r.value), y2: y(r.value), class: 'ref' }), svg('text', { x: w - R, y: y(r.value) - 5, 'text-anchor': 'end', class: 'reft' }, `${r.label} ${tick(r.value)}`)); }
export function lineChart({ title, sub, x, series, unit = '', refs = [], height, zero = true, digits = 0, fmtX = (v) => v }) {
  const all = series.flatMap((q) => q.values).filter(ok), hi = Math.max(...all, ...refs.map((r) => r.value)), lo = zero ? Math.min(0, ...all) : Math.min(...all);
  return frame({ title, sub: sub || unit, legend: series.map((q, i) => [q.name, q.slot || i + 1]), height, table: { head: ['Time', ...series.map((q) => q.name), ...refs.map((r) => r.label)], rows: x.map((t, i) => [t, ...series.map((q) => q.values[i] ?? null), ...refs.map((r) => r.value)]) } }, (s, w, h) => {
    const L = 46, R = 14, T = 14, B = 28, ts = ticks(lo, hi), top = Math.max(hi, ts.at(-1)), X = (i) => L + (i / Math.max(1, x.length - 1)) * (w - L - R), Y = (v) => T + (1 - (v - Math.min(lo, ts[0])) / (top - Math.min(lo, ts[0]) || 1)) * (h - T - B);
    yAxis(s, w, L, R, Y, ts); refLines(s, refs, L, w, R, Y);
    const n = Math.max(2, Math.min(7, Math.floor(w / 110))); for (let k = 0; k < n; k++) { const i = Math.round((k / (n - 1)) * (x.length - 1)); s.append(svg('text', { x: X(i), y: h - 8, 'text-anchor': k === 0 ? 'start' : k === n - 1 ? 'end' : 'middle' }, fmtX(x[i]))); }
    series.forEach((q, k) => { let d = '', pen = false; q.values.forEach((v, i) => { if (!ok(v)) { pen = false; return; } d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`; pen = true; }); s.append(svg('path', { d, class: `ln s${q.slot || k + 1}${q.faint ? ' faint' : ''}` })); });
    const hair = svg('line', { y1: T, y2: h - B, class: 'hair', visibility: 'hidden' }), dots = series.map((q, k) => svg('circle', { r: 4.5, class: `pt s${q.slot || k + 1}`, visibility: 'hidden' })), hit = svg('rect', { x: L, y: 0, width: w - L - R, height: h - B, fill: 'transparent', tabindex: 0, class: 'hit', 'aria-label': 'Use left and right arrow keys to read values' }); let at = x.length - 1;
    const show = (i, px, py) => { at = i; hair.setAttribute('x1', X(i)); hair.setAttribute('x2', X(i)); hair.setAttribute('visibility', 'visible'); series.forEach((q, k) => { const v = q.values[i]; dots[k].setAttribute('visibility', ok(v) ? 'visible' : 'hidden'); if (ok(v)) { dots[k].setAttribute('cx', X(i)); dots[k].setAttribute('cy', Y(v)); } }); const b = s.getBoundingClientRect(); showTip(px ?? b.left + X(i), py ?? b.top + 40, fmtX(x[i]), series.map((q, k) => [ok(q.values[i]) ? `${fmt(q.values[i], digits)} ${unit}` : 'no data', q.name, q.slot || k + 1])); };
    const off = () => { hair.setAttribute('visibility', 'hidden'); dots.forEach((d) => d.setAttribute('visibility', 'hidden')); hideTip(); };
    hit.addEventListener('pointermove', (e) => { const b = s.getBoundingClientRect(); show(Math.max(0, Math.min(x.length - 1, Math.round(((e.clientX - b.left - L) / (w - L - R)) * (x.length - 1)))), e.clientX, e.clientY); }); hit.addEventListener('pointerleave', off); hit.addEventListener('blur', off); hit.addEventListener('focus', () => show(at));
    hit.addEventListener('keydown', (e) => { const m = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (m) { e.preventDefault(); show(Math.max(0, Math.min(x.length - 1, at + m))); } });
    s.append(hair, ...dots, hit);
  });
}
/** Bars. `items` = [{label, value, slot?, color?, note?}] */
export function barChart({ title, sub, items, unit = '', digits = 0, refs = [], height }) {
  const v = items.map((i) => i.value).filter(ok), hi = Math.max(0, ...v, ...refs.map((r) => r.value)), lo = Math.min(0, ...v);
  return frame({ title, sub: sub || unit, height, table: { head: ['', unit || 'Value'], rows: items.map((i) => [i.label, i.value]) } }, (s, w, h) => {
    const L = 46, R = 14, T = 22, B = 30, ts = ticks(lo, hi), a = Math.min(lo, ts[0]), b = Math.max(hi, ts.at(-1)), Y = (q) => T + (1 - (q - a) / (b - a)) * (h - T - B), slot = (w - L - R) / items.length, bw = Math.min(24, slot - 2), every = Math.ceil(items.length / Math.max(1, Math.floor((w - L) / 44)));
    yAxis(s, w, L, R, Y, ts); refLines(s, refs, L, w, R, Y);
    items.forEach((it, i) => { const cx = L + slot * (i + 0.5); if (i % every === 0) s.append(svg('text', { x: cx, y: h - 9, 'text-anchor': 'middle' }, it.label)); if (!ok(it.value)) return; const y0 = Y(0), y1 = Y(it.value), up = it.value >= 0, r = Math.min(4, Math.abs(y0 - y1), bw / 2), x0 = cx - bw / 2, x1 = cx + bw / 2, k = up ? r : -r; const p = svg('path', { d: `M${x0} ${y0}L${x0} ${y1 + k}Q${x0} ${y1} ${x0 + r} ${y1}L${x1 - r} ${y1}Q${x1} ${y1} ${x1} ${y1 + k}L${x1} ${y0}Z`, class: `bar s${it.slot || 1}` }); if (it.color) p.style.fill = it.color;
      const hit = svg('rect', { x: L + slot * i, y: T, width: slot, height: h - T - B, fill: 'transparent', tabindex: items.length <= 40 ? 0 : null, 'aria-label': `${it.label}: ${fmt(it.value, digits)} ${unit}` }), on = (e) => { p.classList.add('on'); const bb = hit.getBoundingClientRect(); showTip(e.clientX || bb.left + slot / 2, e.clientY || bb.top + 20, it.label, [[`${fmt(it.value, digits)} ${unit}`, it.note || '']]); }, off = () => { p.classList.remove('on'); hideTip(); };
      hit.addEventListener('pointermove', on); hit.addEventListener('focus', on); hit.addEventListener('pointerleave', off); hit.addEventListener('blur', off); s.append(p); if (items.length <= 14 && slot > 34) s.append(svg('text', { x: cx, y: up ? y1 - 6 : y1 + 15, 'text-anchor': 'middle', class: 'val' }, fmt(it.value, digits))); s.append(hit); });
    s.append(svg('line', { x1: L, x2: w - R, y1: Y(0), y2: Y(0), class: 'axis' }));
  });
}
export function scatter({ title, sub, points, xLabel, yLabel, fit, height = 300, digits = 1 }) {
  const P = points.filter((p) => ok(p.x) && ok(p.y));
  return frame({ title, sub, height, table: { head: ['', xLabel, yLabel], rows: P.map((p) => [p.label || '', p.x, p.y]) } }, (s, w, h) => {
    const L = 50, R = 14, T = 26, B = 44, xs = P.map((p) => p.x), ys = P.map((p) => p.y), xt = ticks(Math.min(...xs), Math.max(...xs), Math.max(3, Math.floor(w / 110))), yt = ticks(Math.min(0, ...ys), Math.max(...ys)), xa = Math.min(xt[0], ...xs), xb = Math.max(xt.at(-1), ...xs), ya = yt[0], yb = Math.max(yt.at(-1), ...ys), X = (v) => L + ((v - xa) / (xb - xa || 1)) * (w - L - R), Y = (v) => T + (1 - (v - ya) / (yb - ya || 1)) * (h - T - B);
    yAxis(s, w, L, R, Y, yt); xt.forEach((t) => s.append(svg('text', { x: X(t), y: h - B + 16, 'text-anchor': 'middle' }, tick(t)))); s.append(svg('text', { x: w - R, y: h - 6, 'text-anchor': 'end', class: 'reft' }, xLabel), svg('text', { x: 4, y: 12, class: 'reft' }, yLabel));
    for (const p of P) s.append(svg('circle', { cx: X(p.x), cy: Y(p.y), r: P.length > 400 ? 2.5 : 4, class: `pt s1${P.length > 120 ? ' dense' : ''}` }));
    if (fit) { const clip = (x) => Math.max(ya, Math.min(yb, fit.intercept + fit.slope * x)); let d = ''; for (let i = 0; i <= 60; i++) { const x = xa + ((xb - xa) * i) / 60; d += `${i ? 'L' : 'M'}${X(x)} ${Y(clip(x))}`; } s.append(svg('path', { d, class: 'ln s2' })); }
    const ring = svg('circle', { r: 7, class: 'ring', visibility: 'hidden' }); s.append(ring); s.addEventListener('pointermove', (e) => { const b = s.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top; let q = null, bd = 900; for (const p of P) { const d = (X(p.x) - mx) ** 2 + (Y(p.y) - my) ** 2; if (d < bd) { bd = d; q = p; } } if (!q) { ring.setAttribute('visibility', 'hidden'); return hideTip(); } ring.setAttribute('cx', X(q.x)); ring.setAttribute('cy', Y(q.y)); ring.setAttribute('visibility', 'visible'); showTip(e.clientX, e.clientY, q.label || '', [[fmt(q.y, digits), yLabel], [fmt(q.x, digits), xLabel]]); }); s.addEventListener('pointerleave', () => { ring.setAttribute('visibility', 'hidden'); hideTip(); });
  });
}
/** Grid of cells shaded light to dark by value. */
export function heatGrid({ title, sub, rows, cols, values, unit = '', digits = 0 }) {
  const flat = values.flat().filter(ok), lo = quantile(flat, 0.02), hi = quantile(flat, 0.98);
  return frame({ title, sub: (sub ? sub + ' ' : '') + `Light is ${fmt(lo, digits)}, dark is ${fmt(hi, digits)} ${unit}.`, height: rows.length * 26 + 30, table: { head: ['', ...cols], rows: rows.map((r, i) => [r, ...values[i]]) } }, (s, w) => {
    const L = 46, cw = (w - L - 4) / cols.length, skip = Math.ceil(26 / cw); cols.forEach((c, j) => { if (j % skip === 0) s.append(svg('text', { x: L + cw * (j + 0.5), y: 14, 'text-anchor': 'middle' }, c)); });
    rows.forEach((r, i) => { s.append(svg('text', { x: L - 8, y: 24 + i * 26 + 17, 'text-anchor': 'end' }, r)); cols.forEach((c, j) => { const v = values[i][j], k = ok(v) ? Math.max(0, Math.min(6, Math.floor(((v - lo) / (hi - lo || 1)) * 7))) : 'x', q = svg('rect', { x: L + cw * j + 1, y: 24 + i * 26, width: Math.max(1, cw - 2), height: 24, rx: 3, class: 'cell q' + k }); q.addEventListener('pointermove', (e) => showTip(e.clientX, e.clientY, `${r}, ${c}`, [[ok(v) ? `${fmt(v, digits)} ${unit}` : 'no data', '']])); q.addEventListener('pointerleave', hideTip); s.append(q); }); });
  });
}
