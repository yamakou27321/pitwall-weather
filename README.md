# PITWALL WEATHER

**F1 pit-wall style weather app** — live Rain Class, air & track temperature telemetry, and a world circuit map. Unofficial fan project.

**Live:** https://pitwall-weather.pages.dev &nbsp;·&nbsp; **Android APK:** [v1.0 release](https://github.com/yamakou27321/pitwall-weather/releases/tag/v1.0)

[![PITWALL WEATHER](ogp.png)](https://pitwall-weather.pages.dev)

## Features

- **Rain Class 0–5** from precipitation (mm/h), with road-risk call-outs and tyre-style radio messages
- **Air / track temperature telemetry**, 6-hour and 24-hour tables, 7-day outlook
- **World circuits** — 24 circuits plus a tap-to-check world map
- **Installable** — PWA (Add to Home Screen) and Android APK
- 6 languages: 日本語, English, Русский, 한국어, Deutsch, Italiano
- No API key, no account. Settings stay in your browser (`localStorage`)

Weather data: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0). Map: OpenStreetMap contributors.
Rain Class thresholds are this app's own scale, not an official FIA/F1 classification.

## Develop

```
python -m http.server 8765   # or start.bat
npm test
npm run build                # tests + copy to dist/
```

Static site, no bundler. Deploy `dist/` (Cloudflare Pages: build `npm run build`, output `dist`).

---

## 日本語

**PITWALL WEATHER** は、F1のピットウォール風に天気を見るための非公式ファンアプリです。

- 降水量(mm/h)ベースの **Rain Class 0〜5** 判定と路面リスク
- 気温・路面温度のテレメトリー、6時間／24時間／7日間の予報
- 世界24か所のサーキットと、タップで天気を見られる世界地図
- PWA（ホーム画面に追加）と Android APK に対応
- 登録地域・言語設定は端末のブラウザ内に保存

公開URL: https://pitwall-weather.pages.dev
