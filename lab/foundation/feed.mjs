import { begin, configuration, fail, finish, note, now, waitFor } from './stage.mjs';

import { assertDay } from './calendar.mjs';

const start = begin('feed');
const settings = configuration();
await waitFor('feed');
const requestedAt = now();
const response = await fetch(settings.collectionPath);
if (!response.ok) {
  fail('feed', `观测资料返回 ${response.status}`);
  throw new Error('观测资料读取失败');
}

function parseReading(candidate) {
  if (!candidate || !Number.isFinite(candidate.level) || typeof candidate.station !== 'string') {
    throw new Error('无效的观测记录');
  }
  return {
    station: candidate.station,
    day: assertDay(candidate.day),
    level: candidate.level,
    quality: candidate.quality ?? 'regular',
  };
}

function parseCollection(data) {
  if (!data || !Array.isArray(data.stations) || !Array.isArray(data.readings)) {
    throw new Error('观测资料缺少站点或者记录');
  }
  const stationIds = new Set();
  const stations = data.stations.map(station => {
    if (stationIds.has(station.id)) throw new Error('含重复站点');
    stationIds.add(station.id);
    return Object.freeze({ id: station.id, label: station.label, region: station.region });
  });
  const readings = data.readings.map(parseReading);
  if (readings.some(reading => !stationIds.has(reading.station))) throw new Error('记录含未知站点');
  return Object.freeze({
    title: data.title,
    subtitle: data.subtitle,
    unit: data.unit,
    stations: Object.freeze(stations),
    readings: Object.freeze(readings),
  });
}

export const collection = parseCollection(await response.json());
note('feed', 'collection-request', { requestedAt, receivedAt: now(), collection: settings.collection });
finish('feed', start, { readings: collection.readings.length, stations: collection.stations.length });
