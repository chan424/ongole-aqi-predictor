/** India's National Air Quality Index (CPCB, 2014). Units: µg/m³, except CO in mg/m³. */
const INDEX = [[0, 50], [51, 100], [101, 200], [201, 300], [301, 400], [401, 500]];
// Upper concentration of each category. The last one is where the index reaches 500.
const LIMITS = {
  pm25: [30, 60, 90, 120, 250, 380],
  pm10: [50, 100, 250, 350, 430, 510],
  no2: [40, 80, 180, 280, 400, 520],
  o3: [50, 100, 168, 208, 748, 1288],
  co: [1, 2, 10, 17, 34, 51],
  so2: [40, 80, 380, 800, 1600, 2400],
};
export const POLLUTANTS = Object.freeze({
  pm25: { name: 'PM2.5', unit: 'µg/m³', hours: 24 }, pm10: { name: 'PM10', unit: 'µg/m³', hours: 24 },
  no2: { name: 'NO₂', unit: 'µg/m³', hours: 24 }, o3: { name: 'Ozone', unit: 'µg/m³', hours: 8 },
  co: { name: 'CO', unit: 'mg/m³', hours: 8 }, so2: { name: 'SO₂', unit: 'µg/m³', hours: 24 },
});
export const CATEGORIES = Object.freeze([
  { name: 'Good', max: 50, color: '#2e9e4f', advice: 'Fine for everyone. Go outside.' },
  { name: 'Satisfactory', max: 100, color: '#8dbb3c', advice: 'Fine for most people. Very sensitive people may feel minor discomfort.' },
  { name: 'Moderate', max: 200, color: '#e8b500', advice: 'People with asthma, lung or heart disease, children and older adults should take long outdoor exercise easier.' },
  { name: 'Poor', max: 300, color: '#ee7d22', advice: 'Shorten outdoor exercise. People with asthma should keep their inhaler close.' },
  { name: 'Very poor', max: 400, color: '#d6382d', advice: 'Avoid outdoor exercise. Keep windows shut at peak hours and wear an N95 mask outside.' },
  { name: 'Severe', max: 500, color: '#8c1d2f', advice: 'Stay indoors if you can. Healthy people can be affected too.' },
]);
export function subIndex(pollutant, c) {
  const lim = Object.hasOwn(LIMITS, pollutant) ? LIMITS[pollutant] : null;
  if (!lim || typeof c !== 'number' || !Number.isFinite(c) || c < 0) return null;
  for (let i = 0; i < 6; i++) {
    if (c <= lim[i]) {
      const lo = i ? lim[i - 1] : 0, a = i ? INDEX[i][0] - 1 : 0;
      return Math.round(a + ((c - lo) / (lim[i] - lo)) * (INDEX[i][1] - a));
    }
  }
  return 500;
}
export const category = (aqi) => (aqi == null ? null : CATEGORIES.find((c) => aqi <= c.max) || CATEGORIES[5]);
/** Overall AQI is the worst sub-index. CPCB needs three pollutants, one of them PM. */
export function overall(conc) {
  const subs = Object.keys(LIMITS).map((k) => ({ key: k, value: subIndex(k, conc[k]) })).filter((s) => s.value != null);
  if (subs.length < 3 || !subs.some((s) => s.key === 'pm25' || s.key === 'pm10')) return { aqi: null, main: null, subs };
  const top = subs.reduce((a, b) => (b.value > a.value ? b : a));
  return { aqi: top.value, main: top.key, subs };
}
/** Share of contrast left at `km` for a PM2.5 level (Koschmieder; about 4 m²/g dry extinction). */
export const contrastAt = (km, pm25) => Math.exp(-(0.012 + 0.004 * Math.max(0, pm25)) * km);
export const visibilityKm = (pm25) => 3.912 / (0.012 + 0.004 * Math.max(0, pm25));
