import { LANGS } from './i18n.js';
import { normalize, rainClass, tyre, className, trackTemp, flags, radio, codeInfo, status, nextClass, I18N, tr } from './logic.js';

const SHIBUYA = { name: 'SHIBUYA, TOKYO', lat: 35.66, lon: 139.7 };
// APK の配布先。GitHub Releases に置いたら、このURLを差し替える
const APK_URL = 'https://github.com/yamakou27321/pitwall-weather/releases/download/v1.0/PITWALL_v1.0.apk';
const APK_NAME = 'PITWALL_v1.0.apk';
const isApp = !!window.Capacitor?.isNativePlatform?.();

const CIRCUITS = [
  ['SUZUKA', '鈴鹿', 34.84, 136.54], ['MELBOURNE', 'メルボルン', -37.85, 144.97], ['SHANGHAI', '上海', 31.34, 121.22],
  ['SAKHIR', 'バーレーン', 26.03, 50.51], ['JEDDAH', 'ジェッダ', 21.63, 39.1], ['MIAMI', 'マイアミ', 25.96, -80.24],
  ['MONTREAL', 'モントリオール', 45.5, -73.52], ['MONACO', 'モナコ', 43.73, 7.42], ['BARCELONA', 'バルセロナ', 41.57, 2.26],
  ['SPIELBERG', 'シュピールベルク', 47.22, 14.76], ['SILVERSTONE', 'シルバーストン', 52.07, -1.02], ['SPA', 'スパ・フランコルシャン', 50.44, 5.97],
  ['HUNGARORING', 'ハンガロリンク', 47.58, 19.25], ['ZANDVOORT', 'ザントフォールト', 52.39, 4.54], ['MONZA', 'モンツァ', 45.62, 9.28],
  ['MADRID', 'マドリード', 40.47, -3.62], ['BAKU', 'バクー', 40.37, 49.85], ['SINGAPORE', 'シンガポール', 1.29, 103.86],
  ['AUSTIN', 'オースティン', 30.13, -97.64], ['MEXICO CITY', 'メキシコシティ', 19.4, -99.09], ['INTERLAGOS', 'インテルラゴス', -23.7, -46.7],
  ['LAS VEGAS', 'ラスベガス', 36.11, -115.17], ['LUSAIL', 'ルサイル', 25.49, 51.45], ['YAS MARINA', 'ヤス・マリーナ', 24.47, 54.6],
].map(([name, ja, lat, lon]) => ({ name, area: ja, lat, lon }));

// チームの色はおおよその値（ロゴは使わない）。3つ目はアクセント色の上に載せる文字色
const TEAMS = {
  mclaren: ['McLAREN', '#ff8000', '#47c7fc', '#111'], ferrari: ['FERRARI', '#e8002d', '#ffd100', '#fff'],
  redbull: ['RED BULL', '#3671c6', '#cc1e4a', '#fff'], mercedes: ['MERCEDES', '#27f4d2', '#8d949c', '#111'],
  aston: ['ASTON MARTIN', '#229971', '#cedc00', '#111'], alpine: ['ALPINE', '#0093cc', '#ff87bc', '#111'],
  williams: ['WILLIAMS', '#00a0de', '#041e42', '#111'], racingbulls: ['RACING BULLS', '#6692ff', '#f0f0f0', '#111'],
  haas: ['HAAS', '#e6002b', '#dee1e2', '#fff'], audi: ['AUDI', '#f50537', '#9a9b9c', '#fff'],
  cadillac: ['CADILLAC', '#f0f0f0', '#6b7078', '#111'],
};

const store = {
  get(k, fallback) { try { return JSON.parse(localStorage.getItem('pw.' + k)) ?? fallback; } catch { return fallback; } },
  // 容量超過・プライベートモードで投げるため握りつぶす（メモリ上の状態は維持）
  set(k, v) { try { localStorage.setItem('pw.' + k, JSON.stringify(v)); } catch { /* shortcut: 保存失敗は無視、再起動で初期値に戻る */ } },
};

const isPlace = (p) => p && typeof p === 'object' && Number.isFinite(p.lat) && Number.isFinite(p.lon) && typeof p.name === 'string';
const savedList = store.get('saved', [SHIBUYA]);
const state = {
  view: 'live',
  useGps: store.get('useGps', false),
  selected: isPlace(store.get('selected', null)) ? store.get('selected', null) : SHIBUYA,
  saved: Array.isArray(savedList) && savedList.filter(isPlace).length ? savedList.filter(isPlace) : [SHIBUYA],
  notify: store.get('notify', false),
  lang: LANGS.some(([k]) => k === store.get('lang', '')) ? store.get('lang', '') : (LANGS.find(([k]) => navigator.language?.startsWith(k))?.[0] ?? 'en'),
  team: store.get('team', ''),
  data: null, place: null, error: '', seq: 0, lastKey: '',
};

I18N.lang = state.lang;
const $ = (s) => document.querySelector(s);
const main = $('#main');
const dialog = $('#dialog');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const hhmm = (t) => t.slice(11, 16);
const deg = (v) => Math.round(v);
const compass = (d) => ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'][Math.round(d / 22.5) % 16];
const samePlace = (a, b) => a.lat === b.lat && a.lon === b.lon;

const PATHS = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  cloud: '<path d="M7 18h11a4 4 0 0 0 .5-8A6 6 0 0 0 7 9a4.5 4.5 0 0 0 0 9z"/>',
  rain: '<path d="M7 14h11a4 4 0 0 0 .5-8A6 6 0 0 0 7 5a4.5 4.5 0 0 0 0 9z"/><path d="M8 17l-1 3M13 17l-1 3M18 17l-1 3"/>',
  snow: '<path d="M7 14h11a4 4 0 0 0 .5-8A6 6 0 0 0 7 5a4.5 4.5 0 0 0 0 9z"/><path d="M8 18h.01M12 20h.01M16 18h.01" stroke-width="3"/>',
  thunder: '<path d="M7 14h11a4 4 0 0 0 .5-8A6 6 0 0 0 7 5a4.5 4.5 0 0 0 0 9z"/><path d="M13 14l-3 5h4l-2 4"/>',
  fog: '<path d="M4 8h16M3 12h18M5 16h14M8 20h8"/>',
  gear: '<circle cx="12" cy="12" r="3.5"/><path d="M12 2l1 3 3-1 1 3 3 1-1 3 3 1-3 1 1 3-3 1-1 3-3-1-1 3-1-3-3 1-1-3-3-1 1-3-3-1 3-1-1-3 3-1 1-3 3 1z"/>',
  live: '<circle cx="12" cy="12" r="2"/><path d="M7.5 16.5a6 6 0 0 1 0-9M16.5 7.5a6 6 0 0 1 0 9M5 19a10 10 0 0 1 0-14M19 5a10 10 0 0 1 0 14"/>',
  calendar: '<path d="M4 6h16v15H4zM4 10h16M8 3v5M16 3v5M8 14h2M14 14h2M8 17h2"/>',
  track: '<path d="M5 6a2 2 0 1 1 0-.1M7 6h6c3 0 3 5 0 5h-2c-3 0-3 6 0 6h6M19 17a2 2 0 1 1 0 .1"/>',
};
const icon = (name, size = 24) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;

const badge = (t) => `<i class="cmp" style="--c:${t.color}" title="${t.name}">${t.short}</i>`;
const tyreSvg = (color, size) => `<svg class="tyresvg" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#1b1f27" stroke="#ffffff26" stroke-width="1"/><circle class="ring" cx="24" cy="24" r="15" fill="none" stroke="${color}" stroke-width="4.5" stroke-dasharray="27.4 4"/><circle cx="24" cy="24" r="8" fill="#9aa0ab"/><circle cx="24" cy="24" r="3" fill="#1b1f27"/></svg>`;
const TYRE_NOTE = { SOFT: 'COLD', MEDIUM: 'MILD', HARD: 'HOT', INTER: 'RAIN', WET: 'HEAVY RAIN' };

function applyTeam() {
  const root = document.documentElement;
  const team = TEAMS[state.team];
  root.toggleAttribute('data-team', !!team);
  const [, c1, c2, on] = team ?? [];
  for (const [k, v] of [['--accent', c1], ['--accent2', c2], ['--on-accent', on]]) {
    if (team) root.style.setProperty(k, v);
    else root.style.removeProperty(k);
  }
}

// ---------- データ取得 ----------
const HOURLY = 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,precipitation_probability,weather_code,visibility,pressure_msl,wind_speed_10m,wind_gusts_10m,cloud_cover,shortwave_radiation,uv_index,is_day';

async function getJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const fetchForecast = ({ lat, lon }) => getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&timezone=auto&wind_speed_unit=ms&forecast_days=7&forecast_minutely_15=9`
  + '&current=dew_point_2m,temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,cloud_cover,shortwave_radiation,is_day'
  + `&hourly=${HOURLY}&minutely_15=precipitation&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset`);

async function currentPlace() {
  try {
    const pos = await new Promise((ok, ng) => navigator.geolocation.getCurrentPosition(ok, ng, { timeout: 8000, maximumAge: 600000 }));
    // 約1kmに丸めてから外部に送る
    const lat = +pos.coords.latitude.toFixed(2), lon = +pos.coords.longitude.toFixed(2);
    let name = tr('現在地', 'Current location');
    try {
      const g = await getJSON(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=${state.lang}`);
      name = g.locality || g.city || name;
    } catch { /* 地名が取れなくても天気は出す */ }
    return { name, lat, lon, sub: 'CURRENT LOCATION' };
  } catch {
    return { ...state.selected, sub: tr('GPS取得失敗', 'GPS failed') };
  }
}

async function load() {
  const seq = ++state.seq;
  state.error = '';
  try {
    const place = state.useGps ? await currentPlace() : state.selected;
    const data = normalize(await fetchForecast(place));
    if (seq !== state.seq) return;
    state.place = place;
    state.data = data;
    notifyIfNeeded();
  } catch (e) {
    if (seq !== state.seq) return;
    state.error = tr('取得失敗（{0}）', 'Load failed ({0})', e.message);
  }
  render();
}

function reloadFor(view = 'live') {
  state.data = null;
  state.place = null;
  state.view = view;
  render();
  load();
}

function select({ name, area, lat, lon }, view = 'live') {
  state.selected = { name, area, lat, lon };
  state.useGps = false;
  store.set('selected', state.selected);
  store.set('useGps', false);
  dialog.close();
  reloadFor(view);
}

// 登録地域を順に切り替える（dir: 1=次, -1=前）
function go(dir) {
  const n = state.saved.length;
  if (n < 2) return;
  const i = state.useGps ? -1 : state.saved.findIndex((p) => samePlace(p, state.selected));
  select(state.saved[i < 0 ? (dir > 0 ? 0 : n - 1) : (i + dir + n) % n], state.view);
}

function notifyIfNeeded() {
  const r = radio(state.data);
  const key = `${state.place.name}:${r.key}`;
  if (state.notify && r.urgent && key !== state.lastKey && window.Notification?.permission === 'granted') {
    new Notification(`TEAM RADIO — ${r.head}`, { body: `${state.place.name}: ${r.text}`, tag: 'pitwall' });
  }
  state.lastKey = key;
}

// ---------- 画面 ----------
const num = (v, key) => (Number.isFinite(+v) && v !== '' ? `<em class="num" data-count="${v}" data-key="${key}" data-dec="${String(v).split('.')[1]?.length ?? 0}">${v}</em>` : v);
const metric = (label, value, unit, extra = '') => `<div><dt>${label}</dt><dd>${num(value, label)}<small>${unit}</small></dd><span>${extra}</span></div>`;

function radioCard() {
  const r = radio(state.data);
  return `<section class="card radio"><h2>TEAM RADIO</h2><b>${r.head}</b><p>${r.text}</p></section>`;
}


// 全行に予想クラスとタイヤを出し、タイヤが変わる行を強調する
const dayLabel = (d) => new Date(d + 'T00:00').toLocaleDateString(state.lang === 'en' ? 'en-US' : state.lang, { month: 'numeric', day: 'numeric', weekday: 'short' });

function hourTable(rows, withTrack) {
  const { now } = state.data;
  let prev = tyre(now.cls, now.temp);
  let day = '';
  const body = rows.map((h) => {
    const t = tyre(h.cls, h.temp);
    const pit = t !== prev;
    prev = t;
    const d = h.time.slice(0, 10);
    const sep = d !== day && day ? `<tr class="day"><td colspan="${withTrack ? 7 : 6}">${dayLabel(d)}</td></tr>` : '';
    day = d;
    return `${sep}<tr${pit ? ' class="pit"' : ''}><th>${hhmm(h.time)}</th>
      <td>${icon(codeInfo(h.code, h.isDay).icon, 16)}</td><td>${deg(h.temp)}°</td>${withTrack ? `<td>${deg(h.track)}°</td>` : ''}
      <td${h.prob >= 50 ? ' class="hot"' : ''}>${h.prob}%</td><td>${h.mm.toFixed(1)}</td><td>${badge(t)}</td></tr>`;
  }).join('');
  return `<table class="hours"><thead><tr><th>TIME</th><th>SKY</th><th>AIR</th>${withTrack ? '<th>TRK</th>' : ''}<th>PROB</th><th>mm</th><th>TYRE</th></tr></thead><tbody>${body}</tbody></table>`;
}

// 塗りが現在、▲が3時間以内のピーク
function classScale(now, peak) {
  const color = ['#fff', '#39b54a', '#39b54a', '#39b54a', '#0067ff', '#0067ff'];
  const limit = ['0', '&lt;0.5', '&lt;1.5', '&lt;4.0', '&lt;8.0', '8.0+'];
  return `<div class="scale">
    <p>RAIN CLASS <b>NOW C${now}</b> <b>PEAK(3H): CLASS ${peak}</b></p>
    <ol aria-hidden="true">${color.map((c, i) =>
      `<li class="${i === now ? 'now' : ''} ${i === peak ? 'peak' : ''}" style="--c:${c}">${i || 'DRY'}<small>${limit[i]}</small></li>`).join('')}</ol></div>`;
}

const REFERENCE = [['DRY', '0', '—'], ['1', '0.1–0.5', '15–25'], ['2', '0.5–1.5', '25–35'], ['3', '1.5–4.0', '35–45'], ['4', '4.0–8.0', '45–55'], ['5', '8.0+', '55+']];

const VIEWS = {
  live() {
    const { now, hours } = state.data;
    const s = status(state.data);
    document.documentElement.style.setProperty("--orb", s.tyre.color);
    const f = flags(now, hours.slice(1));
    const info = codeInfo(now.code, now.isDay);
    const trend = now.ptrend >= 1 ? '↗' : now.ptrend <= -1 ? '↘' : '→';
    return `
    <section class="card call">
      <div class="hero">
        <div class="now">
          <div class="sky">${icon(info.icon, 18)} ${info.label}</div>
          <div class="temp">${num(deg(now.temp), 'temp')}<sup>°</sup></div>
          <div class="sky">FEELS ${deg(now.feels)}° · ${now.mmh.toFixed(1)} mm/h${s.snow ? '<b class="alert">SLEET / SNOW RISK</b>' : ''}</div>
        </div>
        <div class="tyre" style="--c:${s.tyre.color}"><small>${TYRE_NOTE[s.tyre.name]}</small>${tyreSvg(s.tyre.color, 64)}<b>${s.tyre.name}</b></div>
      </div>
      <ul class="tags">${s.tags.map(([k, v, on]) => `<li class="${on ? 'on' : ''}"><small>${k}</small>${v}</li>`).join('')}
        ${[...f.red, ...f.yellow].map((w) => `<li class="on"><small>${tr('警告', 'ALERT')}</small>${w}</li>`).join('')}</ul>
      ${classScale(now.cls, s.peak)}
    </section>
    <section class="card grid"><dl class="metrics">
      ${metric('AIR TEMP', now.temp.toFixed(1), '°C', `FEELS ${now.feels.toFixed(1)}`)}
      ${metric('TRACK (EST.)', now.track.toFixed(1), '°C', `Δ AIR ${(now.track - now.temp).toFixed(1)}`)}
      ${metric('DEW POINT', now.dew?.toFixed(1) ?? '—', '°C', now.dew == null ? '' : `SPREAD ${(now.temp - now.dew).toFixed(1)}`)}
      ${metric('PRECIP RATE', now.mmh.toFixed(1), 'mm/h', `CLASS ${now.cls}`)}
      ${metric('RAIN RISK 3H', now.prob, '%', `Σ ${now.rain3h.toFixed(1)} mm`)}
      ${metric('WIND', now.wind.toFixed(1), 'm/s', `${compass(now.dir)} · GUST ${now.gust.toFixed(1)}`)}
      ${metric('HUMIDITY', now.hum, '%')}
      ${metric('PRESSURE', deg(now.pressure), 'hPa', `3H ${trend} ${now.ptrend >= 0 ? '+' : ''}${now.ptrend.toFixed(1)}`)}
      ${metric('CLOUD', now.cloud, '%', `UV ${now.uv.toFixed(1)}`)}
    </dl></section>
    <section class="card"><h2>NEXT 6 HOURS</h2>${hourTable(hours.slice(1, 7), false)}</section>
    ${radioCard()}
    <details class="card ref"><summary>RAIN CLASS REFERENCE</summary><table><thead><tr><th>CLASS</th><th>mm/h</th><th>dBZ</th></tr></thead>
      <tbody>${REFERENCE.map((r) => `<tr>${r.map((v) => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></details>`;
  },

  forecast() {
    const { hours, days } = state.data;
    return `<section class="card"><h2>NEXT 24 HOURS</h2>${hourTable(hours.slice(1, 25), true)}</section>
    <section class="card"><h2>7 DAYS</h2><ul class="days">${days.map((d) => {
      const date = new Date(`${d.date}T12:00`);
      const t = tyre(d.cls, d.max);
      const day = date.getDay();
      return `<li>
        <b class="${day === 0 || day === 6 ? 'weekend' : ''}">${date.getMonth() + 1}/${date.getDate()} ${['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][day]}</b>
        ${icon(codeInfo(d.code).icon, 22)}
        <span class="num">${deg(d.max)}°<small>${deg(d.min)}°</small></span>
        <span class="num">${d.prob}%<small>${className(d.cls)}</small></span>${badge(t)}</li>`;
    }).join('')}</ul></section>`;
  },

  apk() {
    return `<section class="card apk"><h2>ANDROID APP</h2>
      <p class="lead">${tr('Android版（.apk）をインストールして、ホーム画面から1タップで起動。', 'Install the Android app (.apk) and launch it from your home screen.')}</p>
      <h3>${tr('Web版との違い', 'APK vs. web')}</h3>
      <ul class="points">
        <li><b>${tr('ネイティブ動作', 'Native feel')}</b>${tr('ブラウザの制限を受けず、起動が速い', 'Runs outside the browser, launches fast')}</li>
        <li><b>${tr('正式なアプリアイコン', 'Real app icon')}</b>${tr('ホーム画面に登録。通知・ウィジェットは今後対応予定', 'On your home screen. Notifications and widgets planned')}</li>
        <li><b>${tr('オフラインに強い', 'Better offline')}</b>${tr('画面データをアプリ内に保持', 'App files are bundled with the app')}</li>
      </ul>
      <a class="btn dl" href="${APK_URL}" download>Download ${APK_NAME}</a>
      <h3>${tr('インストール手順', 'How to install')}</h3>
      <ol class="steps">
        <li>${tr('上のボタンで .apk をダウンロード', 'Download the .apk with the button above')}</li>
        <li>${tr('「不明なアプリのインストール」を、ブラウザに対して許可', 'Allow "Install unknown apps" for your browser')}</li>
        <li>${tr('ダウンロードした .apk を開いて「インストール」', 'Open the downloaded .apk and tap Install')}</li>
      </ol>
      <p class="note">${tr('非公式アプリ。提供元不明のアプリなので、配布元が信頼できる場合のみ入れてください。', 'Unofficial app. Only install from a source you trust.')}</p>
    </section>`;
  },

  circuits() {
    return `<section class="card"><h2>WORLD MAP</h2><div id="map" class="map"><p class="loading">…</p></div><p class="note">${tr('地図をタップでその場所の天気', 'Tap the map for local weather')}</p></section>
    <section class="card"><h2>CIRCUITS</h2><ul class="list">${CIRCUITS.map((p, i) =>
      `<li><button data-circuit="${i}"><b>${p.name}</b><small>${state.lang === 'ja' ? p.area : ''}</small><span data-mini="${i}">…</span></button></li>`).join('')}</ul></section>`;
  },
};

// サーキット一覧の小さなコンディション表示
async function fillMini() {
  try {
    const res = await getJSON('https://api.open-meteo.com/v1/forecast?timezone=auto&wind_speed_unit=ms'
      + `&latitude=${CIRCUITS.map((p) => p.lat)}&longitude=${CIRCUITS.map((p) => p.lon)}`
      + '&current=temperature_2m,precipitation,weather_code,shortwave_radiation,wind_speed_10m,cloud_cover,is_day');
    res.forEach((r, i) => {
      const el = main.querySelector(`[data-mini="${i}"]`);
      if (!el) return;
      const c = r.current;
      const mmh = c.precipitation * (3600 / c.interval);
      const track = trackTemp({ temp: c.temperature_2m, radiation: c.shortwave_radiation, wind: c.wind_speed_10m, cloud: c.cloud_cover, mmh });
      el.innerHTML = `${icon(codeInfo(c.weather_code, !!c.is_day).icon, 18)} ${className(rainClass(mmh))} · AIR ${deg(c.temperature_2m)}° · TRACK ${deg(track)}°`;
    });
  } catch {
    main.querySelectorAll('[data-mini]').forEach((el) => { el.textContent = tr('取得失敗', 'Failed'); });
  }
}

// 世界地図: タップした地点の天気を出す。Leaflet は地図を開いた時だけ読み込む
let leafletReady;
const loadLeaflet = () => leafletReady ??= new Promise((ok, ng) => {
  const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css' });
  const js = Object.assign(document.createElement('script'), { src: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js', onload: ok, onerror: () => { leafletReady = null; ng(); } });
  document.head.append(css, js);
});

async function initMap() {
  const el = $('#map');
  if (!el) return;
  try { await loadLeaflet(); } catch { el.textContent = tr('地図を読み込めません', 'Map unavailable'); return; }
  if (!el.isConnected) return;
  el.textContent = '';
  const map = L.map(el, { worldCopyJump: true, attributionControl: true }).setView([state.place?.lat ?? 30, state.place?.lon ?? 20], 2);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 10, className: 'dark-tiles', attribution: '© OpenStreetMap' }).addTo(map);
  CIRCUITS.forEach((p) => L.circleMarker([p.lat, p.lon], { radius: 4, color: '#f2f4f8', weight: 1, fillOpacity: .6 }).addTo(map));
  map.on('click', async (e) => {
    const { lat, lng } = e.latlng;
    const lon = ((lng + 540) % 360) - 180;
    const pop = L.popup().setLatLng(e.latlng).setContent('…').openOn(map);
    try {
      const r = await getJSON(`https://api.open-meteo.com/v1/forecast?timezone=auto&wind_speed_unit=ms&latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=temperature_2m,precipitation,weather_code,shortwave_radiation,wind_speed_10m,cloud_cover,is_day`);
      const c = r.current, mmh = c.precipitation * (3600 / c.interval);
      const track = trackTemp({ temp: c.temperature_2m, radiation: c.shortwave_radiation, wind: c.wind_speed_10m, cloud: c.cloud_cover, mmh });
      const t = tyre(rainClass(mmh), c.temperature_2m);
      pop.setContent(`<div class="pop"><div class="pop-main"><span class="pop-temp">${deg(c.temperature_2m)}°</span><span class="pop-tyre" style="--c:${t.color}">${t.short} · ${t.name}</span></div>
        <div class="pop-sky">${icon(codeInfo(c.weather_code, !!c.is_day).icon, 16)} ${codeInfo(c.weather_code, !!c.is_day).label} · ${className(rainClass(mmh))}</div>
        <div class="pop-sub">TRACK ${deg(track)}° · ${lat.toFixed(1)}°, ${lon.toFixed(1)}°</div></div>`);
    } catch { pop.setContent(tr('取得失敗', 'Failed')); }
  });
}

function render() {
  document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-current', b.dataset.view === state.view));
  document.documentElement.lang = state.lang;
  $('.iconbtn[data-action=settings]').setAttribute('aria-label', tr('設定（地域の選択）', 'Settings'));
  $('.iconbtn.help').setAttribute('aria-label', tr('使い方', 'Help'));
  $('#place').textContent = state.place?.name ?? '—';
  $('#placeSub').textContent = state.place?.sub ?? '';
  const at = state.useGps ? -1 : state.saved.findIndex((p) => samePlace(p, state.selected));
  $('#dots').innerHTML = state.saved.length > 1 ? state.saved.map((_, i) => `<i class="${i === at ? 'on' : ''}"></i>`).join('') : '';
  const error = state.error ? `<div class="card error" role="alert">${esc(state.error)} <button class="btn" data-action="reload">${tr('再試行', 'Retry')}</button></div>` : '';
  if (state.view === 'circuits') {
    main.innerHTML = error + VIEWS.circuits();
    fillMini();
    initMap();
  } else {
    main.innerHTML = error + (state.data ? VIEWS[state.view]() : state.error ? '' : '<p class="loading">CONNECTING TO PIT WALL…</p>');
  }
  motion();
  main.insertAdjacentHTML('beforeend', `<footer>Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> (CC BY 4.0) · ${tr('非公式アプリ', 'Unofficial app')}${isApp ? '' : ` · <a href="#" data-view="apk">${tr('Android版 (.apk) はコチラ', 'Get the Android app (.apk)')}</a>`}</footer>`);
}

// ---------- モーション ----------
const prevNums = new Map();
let staggerKey = '';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function motion() {
  if (calm()) return;
  const key = `${state.view}|${state.place?.name}|${!!state.data}`;
  if (key !== staggerKey && state.data) {
    staggerKey = key;
    [...main.querySelectorAll('.card, .metrics > div')].forEach((el, i) => { el.style.setProperty('--i', Math.min(i, 14)); el.classList.add('rise'); });
  }
  main.querySelectorAll('[data-count]').forEach((el) => {
    const to = +el.dataset.count, k = el.dataset.key, dec = +el.dataset.dec;
    const from = prevNums.get(k) ?? 0;
    prevNums.set(k, to);
    if (from === to) return;
    el.textContent = from.toFixed(dec);
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / 700);
      el.textContent = (from + (to - from) * (1 - (1 - p) ** 3)).toFixed(dec);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

// ---------- 設定 ----------
let results = [];

const VIS = {
  gauge: `<svg viewBox="0 0 160 96" class="vis" aria-hidden="true">
    <path d="M24 82A56 56 0 0 1 136 82" fill="none" stroke="#ffffff1f" stroke-width="7" stroke-linecap="round"/>
    <path d="M24 82A56 56 0 0 1 136 82" fill="none" stroke="var(--accent)" stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="100" class="garc"/>
    ${[0, 1, 2, 3, 4, 5].map((n) => { const t = Math.PI * (1 - n / 5), x = 80 + 66 * Math.cos(t), y = 82 - 66 * Math.sin(t); return `<text x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}" text-anchor="middle" font-size="9" fill="#8a94a6" font-weight="600">${n}</text>`; }).join('')}
    <g class="needle"><path d="M80 82L80 36" stroke="#f2f4f8" stroke-width="2.5" stroke-linecap="round"/><circle cx="80" cy="82" r="5" fill="#f2f4f8"/></g></svg>`,
  pin: `<svg viewBox="0 0 160 96" class="vis" aria-hidden="true">
    <ellipse cx="80" cy="82" rx="10" ry="3.5" fill="none" stroke="var(--accent)" stroke-width="1.5" class="rip r1"/>
    <ellipse cx="80" cy="82" rx="10" ry="3.5" fill="none" stroke="var(--accent)" stroke-width="1.5" class="rip r2"/>
    <path d="M118 70c10-10 20-6 24 2M20 62c14 6 26-8 40 0" fill="none" stroke="#ffffff33" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round"/>
    <g class="pinbob"><path d="M80 12c-13 0-22 9-22 21 0 16 22 37 22 37s22-21 22-37c0-12-9-21-22-21z" fill="#ffffff14" stroke="#f2f4f8" stroke-width="2"/><circle cx="80" cy="33" r="7.5" fill="var(--accent)"/></g></svg>`,
  phone: `<svg viewBox="0 0 160 96" class="vis" aria-hidden="true">
    <rect x="56" y="6" width="48" height="86" rx="11" fill="#ffffff0f" stroke="#f2f4f8" stroke-width="2"/>
    <rect x="72" y="11" width="16" height="3.5" rx="1.7" fill="#ffffff55"/>
    ${[[64, 24], [82, 24], [64, 42], [82, 42], [64, 60]].map(([x, y]) => `<rect x="${x}" y="${y}" width="14" height="14" rx="4" fill="#ffffff22"/>`).join('')}
    <rect x="82" y="60" width="14" height="14" rx="4" fill="var(--accent)" class="appt"/></svg>`,
};
const ph = (s) => (s.includes('|') ? s.split('|').map((x) => `<span class="ph">${x}</span>`).join('') : s);
const tourSteps = () => [
  ['gauge', 'RAIN CLASS 0–5', tr('降水量(mm/h)基準|の雨強度判定', 'Rain intensity by precipitation (mm/h)'), tr('リアルタイムの降水・|路面リスクを即時表示', 'Live rain and road-risk readout')],
  ['pin', 'MY LOCATIONS', tr('都市・サーキットを|検索、ブックマーク', 'Search cities and circuits, bookmark'), tr('端末のブラウザ内に|自動保存', 'Saved automatically in this browser')],
  ['phone', 'INSTALL AS APP', tr('「ホーム画面に追加」で|フルスクリーン化', 'Browser menu › Add to Home Screen = full-screen app'), tr('Android: |下部リンクからAPKも入手可', 'Android: APK via the footer link')],
];
let tourAt = 0;
function tour(i = 0, dir = 0) {
  const S = tourSteps(), [v, h, a, b] = S[i], last = i === S.length - 1;
  store.set('tutorial_seen', true);
  tourAt = i;
  dialog.className = 'tourdlg';
  dialog.innerHTML = `
    <div class="dlg-head"><h2>STEP ${i + 1}/${S.length}</h2><button data-action="close" aria-label="${tr('閉じる', 'Close')}">✕</button></div>
    <div class="tourbody ${dir > 0 ? 'in-r' : dir < 0 ? 'in-l' : ''}">${VIS[v]}<h3>${h}</h3><p>${ph(a)}</p><p class="sub">${ph(b)}</p></div>
    <div class="dots tourdots">${S.map((_, n) => `<button data-action="tour" data-step="${n}" aria-label="STEP ${n + 1}" class="${n === i ? 'on' : ''}"></button>`).join('')}</div>
    <button class="tourbtn" data-action="${last ? 'close' : 'tour'}" data-step="${i + 1}">${last ? tr('開始', 'START') : tr('次へ', 'NEXT')}</button>`;
  if (!dialog.open) dialog.showModal();
}
function tourGo(i) {
  const body = dialog.querySelector('.tourbody');
  if (!body || body.classList.contains('out') || i === tourAt || i < 0 || i >= tourSteps().length) return;
  const dir = i > tourAt ? 1 : -1;
  body.classList.add('out', dir > 0 ? 'out-l' : 'out-r');
  setTimeout(() => tour(i, dir), 150);
}
let tdx;
dialog.addEventListener('touchstart', (e) => { tdx = dialog.classList.contains('tourdlg') && e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
dialog.addEventListener('touchend', (e) => {
  if (!tdx) return;
  const dx = e.changedTouches[0].clientX - tdx.clientX, dy = e.changedTouches[0].clientY - tdx.clientY;
  tdx = null;
  if (Math.abs(dx) > 40 && Math.abs(dx) > 1.5 * Math.abs(dy)) tourGo(tourAt + (dx < 0 ? 1 : -1));
});

function settings() {
  dialog.className = '';
  const supported = 'Notification' in window;
  dialog.innerHTML = `
    <div class="dlg-head"><h2>SETTINGS</h2><button data-action="close" aria-label="${tr('閉じる', 'Close')}">✕</button></div>
    <h3>LOCATION</h3>
    <ul class="list">${state.saved.map((p, i) => `<li>
      <button data-saved="${i}" aria-current="${!state.useGps && samePlace(p, state.selected)}"><b>${esc(p.name)}</b><small>${esc(p.area ?? '')}</small></button>
      <button class="remove" data-remove="${i}" aria-label="${tr('{0}を削除', 'Remove {0}', esc(p.name))}">✕</button></li>`).join('')}</ul>
    <form id="searchForm"><input name="q" type="search" placeholder="${tr('地域検索', 'Search place')}" aria-label="${tr('地域検索', 'Search place')}" required><button class="btn">${tr('検索', 'Search')}</button></form>
    <ul class="list" id="results"></ul>
    <label class="row"><input type="checkbox" id="useGps" ${state.useGps ? 'checked' : ''}> ${tr('現在地（GPS）', 'Current location (GPS)')}</label>
    <h3>TEAM COLOR</h3>
    <div class="teams">${[['', 'DEFAULT', '#e10600', '#e10600'], ...Object.entries(TEAMS).map(([k, v]) => [k, ...v])].map(([k, name, c1, c2]) =>
      `<button data-team="${k}" aria-pressed="${k === state.team}"><i style="background:linear-gradient(135deg,${c1},${c2})"></i>${name}</button>`).join('')}</div>
    <h3>${tr('言語', 'LANGUAGE')}</h3>
    <select id="lang" class="select" aria-label="LANGUAGE">${LANGS.map(([k, n]) => `<option value="${k}" ${k === state.lang ? 'selected' : ''}>${n}</option>`).join('')}</select>
    <h3>NOTIFICATION</h3>
    <label class="row"><input type="checkbox" id="notify" ${state.notify && supported && Notification.permission === 'granted' ? 'checked' : ''} ${supported ? '' : 'disabled'}> ${tr('RADIO 通知', 'Radio alerts')}</label>
    <p class="note">${tr('アプリを閉じると通知されません', 'Not delivered when the app is closed')}</p>
    <button class="btn" data-action="reload">${tr('今すぐ更新', 'Refresh')}</button>`;
  if (!dialog.open) dialog.showModal();
}

async function search(q) {
  const out = dialog.querySelector('#results');
  out.textContent = tr('検索中…', 'Searching…');
  try {
    // 日本語の地名は「市」を付けないと主要都市が出ないことがある
    const names = /[^\x00-\x7f]/.test(q) && !/[市区町村]$/.test(q) ? [q, `${q}市`] : [q];
    const found = await Promise.all(names.map((n) => getJSON(`https://geocoding-api.open-meteo.com/v1/search?language=${state.lang}&count=8&name=${encodeURIComponent(n)}`)));
    results = found.flatMap((f) => f.results ?? [])
      .sort((a, b) => (b.population ?? 0) - (a.population ?? 0))
      .map((r) => ({ name: r.name, area: [r.admin1, r.country].filter(Boolean).join(' / '), lat: r.latitude, lon: r.longitude }));
    out.innerHTML = results.length
      ? results.map((r, i) => `<li><button data-result="${i}"><b>${esc(r.name)}</b><small>${esc(r.area)}</small></button></li>`).join('')
      : `<li>${tr('該当なし', 'No results')}</li>`;
  } catch {
    out.textContent = tr('検索失敗', 'Search failed');
  }
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('button, a[data-view]');
  if (!el) return;
  if (el.tagName === 'A') e.preventDefault();
  const d = el.dataset;
  if (d.view) { state.view = d.view; render(); scrollTo(0, 0); }
  else if (d.action === 'settings') settings();
  else if (d.action === 'help') tour();
  else if (d.action === 'tour') tourGo(+d.step);
  else if ('team' in d) {
    state.team = d.team;
    store.set('team', d.team);
    applyTeam();
    dialog.querySelectorAll('[data-team]').forEach((b) => b.setAttribute('aria-pressed', b === el));
  }
  else if (d.action === 'close') dialog.close();
  else if (d.action === 'reload') { dialog.close(); load(); }
  else if (d.saved) select(state.saved[d.saved]);
  else if (d.circuit) select(CIRCUITS[d.circuit]);
  else if (d.result) {
    const place = results[d.result];
    if (!state.saved.some((p) => samePlace(p, place))) store.set('saved', state.saved = [...state.saved, place]);
    select(place);
  }
  else if (d.remove) {
    state.saved.splice(d.remove, 1);
    store.set('saved', state.saved);
    settings();
  }
});

document.addEventListener('submit', (e) => {
  if (e.target.id !== 'searchForm') return;
  e.preventDefault();
  const q = new FormData(e.target).get('q').trim();
  if (q) search(q);
});

document.addEventListener('change', async (e) => {
  if (e.target.id === 'lang') {
    state.lang = I18N.lang = e.target.value;
    store.set('lang', state.lang);
    render();
    settings();
    return;
  }
  if (e.target.id === 'useGps') {
    state.useGps = e.target.checked;
    store.set('useGps', state.useGps);
    dialog.close();
    reloadFor();
  }
  if (e.target.id === 'notify') {
    if (e.target.checked && (await Notification.requestPermission()) !== 'granted') e.target.checked = false;
    state.notify = e.target.checked;
    store.set('notify', state.notify);
  }
});

let touch;
main.addEventListener('touchstart', (e) => { touch = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
main.addEventListener('touchend', (e) => {
  if (!touch || state.view === 'circuits') return;
  const dx = e.changedTouches[0].clientX - touch.clientX, dy = e.changedTouches[0].clientY - touch.clientY;
  touch = null;
  if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(dy)) go(dx < 0 ? 1 : -1);
});
document.addEventListener('keydown', (e) => {
  if (dialog.open || e.target.closest('input') || state.view === 'circuits') return;
  if (e.key === 'ArrowLeft') go(-1);
  if (e.key === 'ArrowRight') go(1);
});

$('.iconbtn[data-action=settings]').innerHTML = icon('gear', 26);
['live', 'calendar', 'track'].forEach((name, i) => $('.bottom').children[i].insertAdjacentHTML('afterbegin', icon(name)));

setInterval(load, 10 * 60 * 1000);
applyTeam();
render();
load();
if (!store.get('tutorial_seen', false)) tour();

if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !isApp) navigator.serviceWorker.register('sw.js').catch(() => {});
