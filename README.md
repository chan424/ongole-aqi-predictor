# Ongole air by weather

Set the temperature, wind and rain, and see the air Ongole usually gets with them.

**Open it: https://chan424.github.io/ongole-aqi-predictor/**

It is a static page. There is nothing to install, no account and no key, and files you choose are read on your device and never uploaded.

## How it works

Ridge regression from weather and month to daily PM2.5, tested on the latest 365 days, which it had not seen.

Air quality comes from the Copernicus Atmosphere Monitoring Service (CAMS) global model and weather from ERA5 and forecast models, both through [Open-Meteo](https://open-meteo.com/) under CC BY 4.0. These are model values averaged over about 45 km, not monitor readings. For official bulletins use [CPCB](https://airquality.cpcb.gov.in/).

The daily history in `data/` was downloaded with `tools/fetch-data.mjs` in [chan424.github.io](https://github.com/chan424/chan424.github.io). It is a snapshot: each file states its first and last day.

## Run it yourself

```sh
python -m http.server 8000
```

Then open http://localhost:8000. Any static file server works.

## Tests

```sh
node --test "tests/**/*.test.mjs"
```

Node 22 or newer, no packages to install. The same tests run on every push.

## Where things are

| File | What it holds |
| --- | --- |
| `app.js` | This page |
| `core/` | AQI formula, statistics, charts and styles shared with the sister projects |
| `tests/` | Tests for the formulas and models |

`core/` is generated from [chan424.github.io](https://github.com/chan424/chan424.github.io). Change it there, so every project gets the fix.

## Licence

Code: [MIT](LICENSE). Data: CC BY 4.0, credit Open-Meteo and CAMS.
