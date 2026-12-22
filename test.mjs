// 実行: node test.mjs
import assert from 'node:assert/strict';
import { rainClass, trackTemp, tyre, flags, radio, normalize, status, nextClass } from './logic.js';

assert.deepEqual([0, 0.4, 0.5, 1.5, 4, 8].map(rainClass), [0, 1, 2, 3, 4, 5]);

assert.ok(trackTemp({ temp: 33, radiation: 800, wind: 2 }) > 50, '夏の晴天は路面50℃超');
assert.ok(trackTemp({ temp: 3 }) <= 1.01, '冬の晴れた夜は0℃付近');

assert.deepEqual([0, 1, 2, 3, 4, 5].map((c) => tyre(c, 18).short), ['M', 'M', 'I', 'I', 'W', 'W']);
assert.deepEqual([11.9, 12, 24.5, 25].map((t) => tyre(0, t).name), ['SOFT', 'MEDIUM', 'MEDIUM', 'HARD']);

const now = { time: '2026-12-20T12:30', temp: 18, feels: 18, hum: 60, cls: 0, code: 1, wind: 3, gust: 5, track: 20, prob: 10 };
const hour = (h, o = {}) => ({ time: `2026-12-20T${h}:00`, temp: 18, cls: 0, prob: 0, ...o });
const dry = [0, 0, 0].map(() => ({ cls: 0 }));

assert.deepEqual(flags(now, []), { red: [], yellow: [] });
assert.deepEqual(flags({ ...now, gust: 26 }, []).red, ['暴風']);

// 現在DRYなら、降水確率が高くてもドライタイヤのまま
const at = (o, q15 = dry) => status({ now: { ...now, ...o }, hours: [hour(12)], q15 });
// 確率が高くても予想雨量0なら雨接近にしない
assert.deepEqual([at({ prob: 100 }).sub, at({ prob: 100 }).tags[0][1]], ['DRY', '念のため']);
assert.deepEqual([at({ prob: 100, rain3h: 0.4 }).sub, at({ prob: 100, rain3h: 0.4 }).tags[0][1]], ['RAIN INCOMING', '折りたたみ']);
assert.equal(at({ prob: 49 }).tags[0][1], '不要');
assert.equal(at({}, [{ cls: 2 }]).peak, 2);
assert.equal(at({ cls: 1 }).sub, 'CLASS 1 · CROSSOVER');
assert.equal(at({ cls: 3 }).tags[0][1], '長傘');
assert.equal(at({ cls: 4 }).tyre.name, 'FULL WET');
assert.equal(at({ temp: 2, cls: 1 }).snow, true);
assert.equal(at({ temp: 2 }).snow, false);
assert.equal(at({ track: 1, prob: 60, rain3h: 0.4 }).tags[2][1], '凍結注意');
assert.equal(nextClass({ hours: [hour(12, { cls: 5 }), hour(13, { cls: 2 })], q15: dry }), 2);
assert.match(radio({ now, hours: [hour(12, { cls: 1, prob: 55 })], q15: dry }).text, /^1時間内 降水55%$/);

assert.equal(radio({ now, hours: [hour(12)], q15: dry }).head, 'TRACK IS CLEAR');
assert.match(radio({ now, hours: [hour(12)], q15: [{ cls: 0 }, { cls: 1 }] }).text, /約15分後 CLASS 1/);
assert.match(radio({ now, hours: [hour(12), hour(18, { cls: 2 })], q15: dry }).text, /^18時〜 CLASS 2$/);
assert.match(radio({ now: { ...now, cls: 1 }, hours: [hour(12)], q15: [{ cls: 1 }, { cls: 1 }, { cls: 0 }] }).text, /約30分で雨上がり/);

const times = ['2026-12-20T11:00', '2026-12-20T12:00', '2026-12-20T13:00'];
const col = (v) => times.map(() => v);
const n = normalize({
  current: { time: '2026-12-20T12:30', interval: 900, precipitation: 0.5, temperature_2m: 18, apparent_temperature: 17, relative_humidity_2m: 68, weather_code: 61, pressure_msl: 1012, wind_speed_10m: 4, wind_direction_10m: 20, wind_gusts_10m: 8, cloud_cover: 90, shortwave_radiation: 100, is_day: 1 },
  hourly: { time: times, temperature_2m: col(18), apparent_temperature: col(17), relative_humidity_2m: col(68), precipitation: [0, 0, 12], precipitation_probability: [0, 45, 70], weather_code: col(61), visibility: col(10000), pressure_msl: col(1012), wind_speed_10m: col(4), wind_gusts_10m: col(8), cloud_cover: col(90), shortwave_radiation: col(100), uv_index: col(2) },
  minutely_15: { time: ['2026-12-20T12:30'], precipitation: [0.5] },
  daily: { time: ['2026-12-20'], weather_code: [61], temperature_2m_max: [19], temperature_2m_min: [12], precipitation_probability_max: [70], sunrise: ['2026-12-20T06:46'], sunset: ['2026-12-20T16:31'] },
});
assert.equal(n.now.cls, 3, '15分値は4倍して mm/h にする');
assert.equal(n.hours[0].time, '2026-12-20T12:00');
assert.equal(n.now.prob, 70);
assert.equal(n.now.rain3h, 12);
assert.equal(n.days[0].cls, 5);

console.log('OK');

{
  const clearNoon = trackTemp({ temp: 25, radiation: 900, wind: 2, cloud: 0 }) - 25;
  assert(clearNoon > 15 && clearNoon < 25, 'clear noon +15..25 ' + clearNoon);
  assert(trackTemp({ temp: 25, radiation: 900, wind: 10, cloud: 0 }) < trackTemp({ temp: 25, radiation: 900, wind: 2, cloud: 0 }), 'wind cools');
  const night = trackTemp({ temp: 10, radiation: 0, wind: 0, cloud: 0 }) - 10;
  assert(night <= -1 && night >= -3.1, 'clear calm night -1..-3 ' + night);
  assert(trackTemp({ temp: 10, radiation: 0, wind: 0, cloud: 100 }) === 10, 'overcast night no cooling');
  const rain = trackTemp({ temp: 20, radiation: 800, wind: 2, cloud: 90, mmh: 2, hum: 95 });
  assert(rain <= 20 && rain > 17, 'rain ~ wet bulb ' + rain);
  console.log('trackTemp OK');
}
