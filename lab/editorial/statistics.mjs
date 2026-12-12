import { daysBetween } from '../foundation/calendar.mjs';
import { rounded } from '../foundation/layout.mjs';

export function quantile(sorted, rate) {
  if (!sorted.length) return null;
  const index = (sorted.length - 1) * rate;
  const floor = Math.floor(index);
  const weight = index - floor;
  const lower = sorted[floor];
  return weight ? lower + (sorted[floor + 1] - lower) * weight : lower;
}

export function stationSeries(station) {
  const first = station.readings[0];
  const last = station.readings.at(-1);
  const perDay = new Map();
  for (const reading of station.readings) {
    const readings = perDay.get(reading.day) ?? [];
    readings.push(reading.level);
    perDay.set(reading.day, readings);
  }
  const points = [...perDay].map(([day, values]) => ({
    day,
    offset: daysBetween(first.day, day),
    level: values.reduce((sum, value) => sum + value, 0) / values.length,
  }));
  return {
    start: first.day,
    end: last.day,
    days: points.length,
    points,
    marked: station.readings.filter(reading => reading.quality !== 'regular').length,
  };
}

export function stationSummary(station) {
  const values = [...station.levels].sort((left, right) => left - right);
  const series = stationSeries(station);
  const total = values.reduce((sum, value) => sum + value, 0);
  return {
    mean: total / values.length,
    midpoint: quantile(values, 0.5),
    lowBand: quantile(values, 0.25),
    highBand: quantile(values, 0.75),
    count: values.length,
    change: series.points.at(-1).level - series.points[0].level,
    series,
  };
}

export function changeLabel(change, unit) {
  const number = rounded(change);
  if (number === 0) return '首末持平';
  return `首末${number < 0 ? '下降' : '上升'} ${Math.abs(number)} ${unit}`;
}

export function qualityLabels(summary) {
  const labels = [`中位 ${rounded(summary.midpoint)}`];
  if (summary.count > 2) labels.push(`中段 ${rounded(summary.lowBand)}—${rounded(summary.highBand)}`);
  if (summary.series.marked) labels.push(`${summary.series.marked} 条附注`);
  return labels;
}

export function rateDescription(series) {
  if (series.days < 2) return '仅有单日读数';
  const intervals = series.points.slice(1).map((point, index) => point.offset - series.points[index].offset);
  const max = Math.max(...intervals);
  if (max > 1) return `${series.days} 天有记录，最大间隔 ${max} 天`;
  return `${series.days} 个连续观测日`;
}

export function timeSparkline(series, width = 120, height = 26) {
  const levels = series.points.map(point => point.level);
  const low = Math.min(...levels);
  const high = Math.max(...levels);
  const range = high - low;
  const duration = Math.max(1, series.points.at(-1).offset);
  return series.points.map(point => {
    const x = point.offset * (width - 2) / duration + 1;
    const y = range ? height - ((point.level - low) * (height - 4) / range + 2) : height / 2;
    return [Math.round(x), Math.round(y)];
  });
}

export function seriesFootnotes(stations) {
  const result = new Map();
  for (const station of stations) {
    const series = stationSeries(station);
    const signature = rateDescription(series);
    const group = result.get(signature) ?? [];
    group.push(station.label);
    result.set(signature, group);
  }
  return [...result].map(([detail, labels]) => ({ title: labels.join('、'), detail }));
}
