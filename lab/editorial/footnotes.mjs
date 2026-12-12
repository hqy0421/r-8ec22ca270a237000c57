import { collectionCalendar, coverageByStation, periodChips, plotDate } from '../foundation/calendar.mjs';

function regionGroups(stations) {
  const regions = new Map();
  for (const station of stations) {
    const group = regions.get(station.region) ?? [];
    group.push(station);
    regions.set(station.region, group);
  }
  return regions;
}

export function generateColophon(collection) {
  const calendar = collectionCalendar(collection.readings);
  const properties = periodChips(calendar, collection.stations.length);
  const byArea = [...regionGroups(collection.stations)].map(([area, stations]) => ({
    region: area,
    stations: stations.map(station => station.label).sort((left, right) => left.localeCompare(right, 'zh-CN')),
  }));
  return {
    unit: collection.unit,
    editionPeriod: calendar.days ? `${plotDate(calendar.begin)} — ${plotDate(calendar.end)}` : '同期无日期',
    properties,
    byArea,
  };
}

export function coverageNotes(stations, readings) {
  const calendar = collectionCalendar(readings);
  if (!calendar.days) return [];
  return stations.map(station => {
    const coverage = coverageByStation(station.readings, calendar.begin, calendar.end);
    const value = `${coverage.sampledDays} 个观测日`;
    if (!coverage.first) return { station: station.label, value, note: '本期无记录' };
    const detail = [`${plotDate(coverage.first)} 至 ${plotDate(coverage.last)}`];
    if (coverage.gaps.length) {
      const largest = [...coverage.gaps].sort((left, right) => right.days - left.days)[0];
      detail.push(`较长空档在 ${plotDate(largest.begin)} 与 ${plotDate(largest.end)} 之间`);
    }
    return { station: station.label, value, note: detail.join(' · ') };
  });
}

export function editionFooter(metadata, sections) {
  const byArea = metadata.colophon?.byArea ?? [];
  const sectionCount = sections.reduce((total, section) => total + section.rowCount, 0);
  const coverage = metadata.coverage ?? [];
  return {
    observationUnit: metadata.colophon?.unit ?? '',
    editionPeriod: metadata.colophon?.editionPeriod ?? '',
    coverage,
    areas: byArea,
    attributes: [
      ...(metadata.colophon?.properties ?? []),
      `各栏共排入 ${sectionCount} 行`,
    ],
  };
}

export function footerLines(footer) {
  if (!footer) return [];
  const lines = [footer.editionPeriod, footer.observationUnit ? `观测单位：${footer.observationUnit}` : ''];
  for (const item of footer.areas ?? []) lines.push(`${item.region}：${item.stations.join('、')}`);
  for (const coverage of footer.coverage ?? []) lines.push(`${coverage.station} · ${coverage.value} · ${coverage.note}`);
  lines.push(...(footer.attributes ?? []));
  return lines.filter(Boolean);
}
