import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../core/aqi.js';
import * as S from '../core/stats.js';
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} is not within ${e} of ${b}`);
test('sub-index hits every CPCB PM2.5 and PM10 boundary', () => {
  for (const [c, i] of [[0, 0], [30, 50], [60, 100], [90, 200], [120, 300], [250, 400], [380, 500], [900, 500]]) assert.equal(A.subIndex('pm25', c), i);
  for (const [c, i] of [[50, 50], [100, 100], [250, 200], [350, 300], [430, 400]]) assert.equal(A.subIndex('pm10', c), i);
  for (const bad of [null, NaN, -1, '5', undefined]) assert.equal(A.subIndex('pm25', bad), null);
  assert.equal(A.subIndex('constructor', 5), null);
});
test('sub-index never goes down as pollution rises', () => { for (const k of Object.keys(A.POLLUTANTS)) { let p = -1; for (let c = 0; c < 1500; c += 0.5) { const v = A.subIndex(k, c); assert.ok(v >= p); p = v; } } });
test('overall AQI needs three pollutants including PM and reports the worst', () => {
  assert.equal(A.overall({ pm25: 80, no2: 10 }).aqi, null);
  assert.equal(A.overall({ co: 1, no2: 10, o3: 10 }).aqi, null);
  const r = A.overall({ pm25: 90, pm10: 100, no2: 20 }); assert.equal(r.aqi, 200); assert.equal(r.main, 'pm25');
  assert.equal(A.category(200).name, 'Moderate'); assert.equal(A.category(201).name, 'Poor'); assert.equal(A.category(null), null);
});
test('haze: contrast falls with distance and pollution', () => { assert.ok(A.contrastAt(5, 20) > A.contrastAt(5, 100)); near(A.contrastAt(A.visibilityKm(60), 60), 0.02, 1e-3); });
test('line, correlation and quantiles', () => {
  const x = [1, 2, 3, 4, null], y = [3, 5, 7, 9, 1], f = S.line(x, y); near(f.slope, 2); near(f.intercept, 1); near(f.r2, 1); near(S.pearson(x, y), 1);
  assert.equal(S.median([3, 1, null, 2]), 2); assert.equal(S.line([1, 1], [2, 3]), null); assert.equal(S.mean([null]), null);
});
test('seasonal trend finds a planted slope and ignores the seasons', () => {
  const rows = []; for (let y = 2018; y < 2026; y++) for (let m = 1; m <= 12; m++) rows.push({ year: y, month: m, value: 60 + 30 * Math.cos(m / 2) - 2 * (y - 2018) });
  const t = S.seasonalTrend(rows); near(t.slope, -2, 1e-9); assert.ok(t.p < 0.001);
  assert.ok(S.seasonalTrend(rows.map((r) => ({ ...r, value: r.value + 2 * (r.year - 2018) }))).p > 0.9);
});
test('ridge recovers known weights and beats the mean', () => {
  const r = S.rng(3), X = Array.from({ length: 300 }, () => [r() * 10, r() * 5]), y = X.map(([a, b]) => 4 + 2 * a - 3 * b), m = S.ridge(X, y, 0.001);
  near(m.predict([5, 2]), 8, 0.01); assert.throws(() => S.ridge([[1, 1], [2, 2], [3, 3]], [1, 2, 3], 0));
});
test('bootstrap interval covers the difference and is repeatable', () => {
  const r = S.rng(5), a = Array.from({ length: 200 }, () => 50 + r() * 10), b = Array.from({ length: 200 }, () => 30 + r() * 10), d = S.diffCI(a, b);
  assert.ok(d.lo < d.diff && d.diff < d.hi); near(d.diff, 20, 1.5); assert.deepEqual(d, S.diffCI(a, b)); assert.equal(S.diffCI([1], [2]), null);
});
test('distance, interpolation and hotspots', () => {
  near(S.km({ lat: 17.385, lon: 78.4867 }, { lat: 15.5057, lon: 80.0499 }), 267, 4);
  const p = [{ lat: 0, lon: 0, value: 10 }, { lat: 0, lon: 1, value: 20 }]; assert.equal(S.idw(p, p[0]), 10); near(S.idw(p, { lat: 0, lon: 0.5 }), 15, 1e-9);
  const g = []; for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) g.push({ lat: i / 100, lon: j / 100, value: i < 3 && j < 3 ? 100 : 40 + ((i * 7 + j * 3) % 5) });
  const z = S.giStar(g, 1.6); assert.ok(z[0].z > 2.58); assert.ok(z[99].z < 1.96); assert.ok(S.giStar(g.map((q) => ({ ...q, value: 5 })), 2).every((q) => q.z === 0));
});
test('CSV reader handles quotes, BOM, CRLF and hostile headers', () => {
  const r = S.parseCSV('\uFEFFName,Value,__proto__\r\n"a, ""b""",5,x\r\n\r\nc,,y'); assert.equal(r.length, 2); assert.equal(r[0].name, 'a, "b"'); assert.equal({}.x, undefined);
  assert.equal(S.num(r[1].value), null); assert.equal(S.num('7.5'), 7.5); assert.equal(S.num('abc'), null);
  assert.throws(() => S.parseCSV('a,b')); assert.throws(() => S.parseCSV('a\n1\n2\n3', { maxRows: 2 })); assert.throws(() => S.columns(r, { z: ['pm25'] }), /pm25/);
});
test('CSV writer defuses formulas but keeps negative numbers', () => { assert.equal(S.csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"'); assert.equal(S.csvCell(-3), '-3'); assert.equal(S.csvCell('+1'), "'+1"); });
test('decay rate from a clean exponential', () => { const t = Array.from({ length: 31 }, (_, i) => i), d = S.decay(t, t.map((m) => 15 + 200 * Math.exp((-3 * m) / 60)), 15); near(d.rate, 3, 1e-6); near(d.start, 215, 1e-6); assert.equal(S.decay([1, 2], [3, 4]), null); });
