import { begin, finish } from './stage.mjs';
import { collection } from './feed.mjs';
import { calendarCaption, collectionCalendar } from './calendar.mjs';
import { coverageNotes, generateColophon } from '../editorial/footnotes.mjs';

const start = begin('registry');
const index = new Map(collection.stations.map(station => [station.id, { ...station, readings: [] }]));
for (const reading of collection.readings) index.get(reading.station).readings.push(reading);
for (const bucket of index.values()) {
  bucket.readings.sort((left, right) => left.day.localeCompare(right.day));
  bucket.levels = Object.freeze(bucket.readings.map(reading => reading.level));
  Object.freeze(bucket.readings);
  Object.freeze(bucket);
}

export const stationIndex = index;

export function ratedStations() {
  return [...stationIndex.values()].filter(station => station.levels.length);
}

export function peakStation() {
  const ranked = ratedStations()
    .map(station => ({
      station,
      peak: Math.max(...station.levels),
    }))
    .sort((left, right) => right.peak - left.peak || left.station.id.localeCompare(right.station.id));
  return ranked[0] ?? null;
}

export function editionMetadata() {
  const calendar = collectionCalendar(collection.readings);
  return {
    title: collection.title,
    subtitle: collection.subtitle,
    unit: collection.unit,
    period: calendarCaption(calendar),
    colophon: generateColophon(collection),
    coverage: coverageNotes([...stationIndex.values()], collection.readings),
    stationCount: collection.stations.length,
    readingCount: collection.readings.length,
  };
}

finish('registry', start, { indexed: stationIndex.size });
