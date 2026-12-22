// 天気データを「レースの言葉」に翻訳する純粋関数（DOM に依存しない）

// 表示言語。tr(日本語, English) で文言を選ぶ
import { DICT } from './i18n.js';
export const I18N = { lang: 'ja' };
export const tr = (ja, en, ...a) =>
  (I18N.lang === 'ja' ? ja : DICT[I18N.lang]?.[en] ?? en).replace(/\{(\d)\}/g, (_, i) => a[i]);

// 雨クラスは降水量(mm/h)だけで決める。降水確率は混ぜない
export const rainClass = (mmh) =>
  !(mmh > 0) ? 0 : mmh < 0.5 ? 1 : mmh < 1.5 ? 2 : mmh < 4 ? 3 : mmh < 8 ? 4 : 5;

export const className = (c) => (c ? `CLASS ${c}` : 'DRY');

// 路面温度の物理推定（アスファルト、日向、舗装の熱容量による遅れは無視）
// 昼: 吸収した日射 / 熱伝達（風で増える）→ 晴天・弱風で気温+約20°C、強風で+10°C前後
// 夜: 放射冷却（快晴・無風で-3°C、風があると-1°C台）。昼夜は日射量でなめらかに切替
// 雨: 路面は濡れて湿球温度付近に収束（日射の影響は小さい）
const HEAT_ABSORB = 0.85, H_BASE = 30, H_WIND = 4;
export function wetBulb(t, rh) { // Stull (2011)
  return t * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) + Math.atan(t + rh) - Math.atan(rh - 1.676331)
    + 0.00391838 * rh ** 1.5 * Math.atan(0.023101 * rh) - 4.686035;
}
export function trackTemp({ temp, radiation = 0, wind = 0, cloud = 0, mmh = 0, hum }) {
  const h = H_BASE + H_WIND * wind;
  const heat = Math.min(25, (HEAT_ABSORB * Math.max(0, radiation)) / h);
  if (mmh >= 0.1) {
    const base = hum == null ? temp - 0.7 : Math.min(temp, wetBulb(temp, hum));
    return Math.min(temp, base + heat * 0.1);
  }
  const night = Math.max(0, 1 - Math.max(0, radiation) / 100);
  const cool = (1 - cloud / 100) * (1 + 2 / (1 + 0.4 * wind));
  return temp + heat - night * cool;
}

export const TYRES = {
  SOFT: { name: 'SOFT', compound: 'C5 SOFT', short: 'S', color: '#ff1e00', range: 'AIR <12°C' },
  MEDIUM: { name: 'MEDIUM', compound: 'C3 MEDIUM', short: 'M', color: '#ffd700', range: 'AIR 12–25°C' },
  HARD: { name: 'HARD', compound: 'C1 HARD', short: 'H', color: '#ffffff', range: 'AIR ≥25°C' },
  INTER: { name: 'INTERMEDIATE', compound: 'INTERMEDIATE', short: 'I', color: '#39b54a', range: 'PRECIP 0.5–4.0 mm/h' },
  WET: { name: 'FULL WET', compound: 'FULL WET', short: 'W', color: '#0067ff', range: 'PRECIP ≥4.0 mm/h' },
};

// CLASS 1 はスリックで走れるので気温で選ぶ。2以上は雨用
export const tyre = (cls, temp) => TYRES[cls >= 4 ? 'WET' : cls >= 2 ? 'INTER' : temp < 12 ? 'SOFT' : temp < 25 ? 'MEDIUM' : 'HARD'];

export const nextClass = ({ hours, q15 }) =>
  Math.max(0, ...hours.slice(1, 4).map((h) => h.cls), ...q15.map((q) => q.cls));

// 画面の結論（タイヤ・サブ表示・インジケーター）はここだけで決める
export function status(data) {
  const { cls, prob, temp, track, hum, vis } = data.now;
  const incoming = !cls && (nextClass(data) > 0 || (prob >= 50 && data.now.rain3h > 0));
  const snow = temp <= 2 && (cls > 0 || incoming);
  const ice = track <= 2 && (cls > 0 || incoming || hum >= 80);
  const tags = [
    [tr('傘', 'UMBRELLA'), cls >= 4 ? tr('長傘＋防水', 'Full rain gear') : cls >= 2 ? tr('長傘', 'Umbrella') : cls || incoming ? tr('折りたたみ', 'Compact') : prob >= 50 ? tr('念のため', 'Just in case') : tr('不要', 'None'), cls || incoming],
    [tr('服装', 'DRESS'), temp < 5 ? tr('防寒', 'Heavy coat') : temp < 12 ? tr('コート', 'Coat') : temp < 18 ? tr('羽織り', 'Light jacket') : temp < 25 ? tr('軽装', 'Light') : tr('暑さ対策', 'Beat the heat'), temp < 5 || temp >= 30],
    [tr('路面', 'ROAD'), ice ? tr('凍結注意', 'Icy') : cls >= 2 ? tr('濡れ', 'Wet') : cls ? tr('湿り', 'Damp') : tr('ドライ', 'Dry'), ice || cls >= 2],
    [tr('視界', 'VIEW'), vis < 1000 ? tr('霧', 'Fog') : vis < 3000 ? tr('霞み', 'Haze') : tr('良好', 'Clear'), vis < 3000],
  ];
  const sub = cls === 1 ? 'CLASS 1 · CROSSOVER' : cls ? `CLASS ${cls}` : incoming ? 'RAIN INCOMING' : 'DRY';
  return { tyre: tyre(cls, temp), sub, tags, snow, peak: Math.max(cls, nextClass(data)) };
}

const isSnow = (code) => (code >= 71 && code <= 77) || code === 85 || code === 86;

export function codeInfo(code, isDay = true) {
  if (code >= 95) return { icon: 'thunder', label: 'THUNDER' };
  if (isSnow(code)) return { icon: 'snow', label: 'SNOW' };
  if (code >= 51) return { icon: 'rain', label: 'RAIN' };
  if (code >= 45) return { icon: 'fog', label: 'FOG' };
  if (code >= 3) return { icon: 'cloud', label: 'CLOUDY' };
  return { icon: isDay ? 'sun' : 'moon', label: 'CLEAR' };
}

// 今後 n 時間で一番大きい気温低下
export const tempDrop = (now, upcoming, n = 8) =>
  now.temp - Math.min(now.temp, ...upcoming.slice(0, n).map((h) => h.temp));

export function flags(now, upcoming) {
  const red = [];
  if (now.cls >= 5) red.push(tr('激しい雨', 'Heavy rain'));
  if (now.gust >= 25) red.push(tr('暴風', 'Storm winds'));
  if (now.temp >= 35) red.push(tr('猛暑', 'Extreme heat'));
  const yellow = [];
  if (now.gust >= 15 || now.wind >= 10) yellow.push(tr('強風', 'Strong wind'));
  if (now.code >= 95) yellow.push(tr('雷', 'Thunder'));
  if (isSnow(now.code)) yellow.push(tr('雪', 'Snow'));
  if (now.track <= 1 && (now.hum >= 80 || now.prob >= 30)) yellow.push(tr('路面凍結の恐れ', 'Ice risk'));
  if (tempDrop(now, upcoming) >= 6) yellow.push(tr('気温の急低下', 'Sharp temp drop'));
  return { red, yellow };
}

const box = (cls) => (cls >= 5 ? 'RED FLAG' : cls === 4 ? 'BOX FOR WETS' : cls >= 2 ? 'BOX FOR INTERS' : 'DRIZZLE');

// チームラジオ。urgent は通知対象、key は同じ内容の再通知を防ぐ
export function radio({ now, hours, q15 }) {
  const upcoming = hours.slice(1);
  const msg = (head, text, urgent, key) => ({ head, text, urgent, key });
  if (now.cls) {
    const i = q15.findIndex((q, idx) => idx > 0 && q.cls === 0);
    return i > 0
      ? msg('TRACK DRYING', tr('約{0}分で雨上がり', 'Rain ends in ~{0} min', i * 15), true, 'stop')
      : msg(box(now.cls), tr('CLASS {0} 継続', 'CLASS {0} ongoing', now.cls), true, `wet${now.cls}`);
  }
  const i = q15.findIndex((q) => q.cls > 0);
  if (i >= 0) {
    const when = i ? tr('約{0}分後', 'In ~{0} min', i * 15) : tr('まもなく', 'Imminent');
    return msg(box(q15[i].cls), `${when} CLASS ${q15[i].cls}`, true, `soon${q15[i].cls}`);
  }
  // 今の1時間は降水確率だけで見る（雨量は過ぎた1時間の値のため）
  const n = hours.slice(0, 12).findIndex((h, idx) => (idx && h.cls > 0) || h.prob >= 50);
  if (n >= 0) {
    const later = hours[n];
    const hh = Number(later.time.slice(11, 13));
    const when = n ? tr('{0}時〜', 'From {0}:00', hh) : tr('1時間内', 'Within 1h');
    const cls = n ? later.cls : 0;
    const what = cls ? `CLASS ${cls}` : tr('降水{0}%', '{0}% rain', later.prob);
    return msg(cls >= 5 ? 'RED FLAG' : 'RAIN LATER', `${when} ${what}`, false, `later${later.time}`);
  }
  if (tempDrop(now, upcoming) >= 6) {
    return msg('TEMP DROPPING', tr('気温急降下 / 上着携行', 'Temp dropping / Bring a jacket'), true, `drop${now.time.slice(0, 10)}`);
  }
  return msg('TRACK IS CLEAR', tr('今後12時間、雨なし', 'No rain for 12 hours'), false, 'clear');
}

// Open-Meteo の応答を画面用の形にそろえる
export function normalize(api) {
  const c = api.current, h = api.hourly, m = api.minutely_15, d = api.daily;
  const all = h.time.map((time, i) => {
    const row = {
      time, temp: h.temperature_2m[i], feels: h.apparent_temperature[i], hum: h.relative_humidity_2m[i],
      mm: h.precipitation[i] ?? 0, prob: h.precipitation_probability[i] ?? 0, code: h.weather_code[i],
      vis: h.visibility[i], pressure: h.pressure_msl[i], wind: h.wind_speed_10m[i], gust: h.wind_gusts_10m[i],
      uv: h.uv_index[i] ?? 0, isDay: h.is_day?.[i] !== 0,
    };
    row.cls = rainClass(row.mm);
    row.track = trackTemp({
      temp: row.temp, radiation: h.shortwave_radiation[i], wind: row.wind, cloud: h.cloud_cover[i], mmh: row.mm, hum: row.hum,
    });
    return row;
  });
  const at = Math.max(0, all.findIndex((r) => r.time.slice(0, 13) === c.time.slice(0, 13)));
  const hours = all.slice(at, at + 25);
  const mmh = c.precipitation * (3600 / c.interval);
  const now = {
    time: c.time, temp: c.temperature_2m, feels: c.apparent_temperature, hum: c.relative_humidity_2m,
    mmh, cls: rainClass(mmh), code: c.weather_code, pressure: c.pressure_msl, wind: c.wind_speed_10m,
    dir: c.wind_direction_10m, gust: c.wind_gusts_10m, isDay: !!c.is_day,
    track: trackTemp({
      temp: c.temperature_2m, radiation: c.shortwave_radiation, wind: c.wind_speed_10m, cloud: c.cloud_cover, mmh, hum: c.relative_humidity_2m,
    }),
    prob: Math.max(...hours.slice(0, 4).map((r) => r.prob)),
    uv: hours[0].uv, vis: hours[0].vis, dew: c.dew_point_2m, cloud: c.cloud_cover,
    rain3h: hours.slice(1, 4).reduce((sum, r) => sum + r.mm, 0),
    // 3時間先の予報との差
    ptrend: (hours[3]?.pressure ?? c.pressure_msl) - c.pressure_msl,
  };
  const q15 = m.time.map((time, i) => {
    const rate = (m.precipitation[i] ?? 0) * 4;
    return { time, mmh: rate, cls: rainClass(rate) };
  });
  const days = d.time.map((date, i) => ({
    date, code: d.weather_code[i], max: d.temperature_2m_max[i], min: d.temperature_2m_min[i],
    prob: d.precipitation_probability_max[i] ?? 0, sunrise: d.sunrise[i], sunset: d.sunset[i],
    cls: Math.max(0, ...all.filter((r) => r.time.startsWith(date)).map((r) => r.cls)),
  }));
  return { now, hours, q15, days };
}
