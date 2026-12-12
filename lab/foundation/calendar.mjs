const dayLength = 86400000;
const pattern = /^\d{4}-\d{2}-\d{2}$/;

function validDay(value) {
  if (typeof value !== 'string' || !pattern.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
    ? date
    : null;
}

export function assertDay(value) {
  if (!validDay(value)) throw new Error('观测日期无效');
  return value;
}

export function daysBetween(start, end) {
  const left = validDay(start);
  const right = validDay(end);
  if (!left || !right) return null;
  return (right.getTime() - left.getTime()) / dayLength;
}

export function plotDate(value) {
  const date = validDay(value);
  if (!date) return '日期未登记';
  return `${date.getUTCMonth() + 1} 月 ${date.getUTCDate()} 日`;
}

export function collectionCalendar(readings) {
  const dates = [...new Set(readings.map(reading => reading.day))]
    .filter(validDay)
    .sort();
  const schedule = new Map();
  for (const reading of readings) {
    const day = schedule.get(reading.day) ?? new Set();
    day.add(reading.station);
    schedule.set(reading.day, day);
  }
  const distances = dates.slice(1).map((date, index) => daysBetween(dates[index], date));
  const biggestGap = distances.length ? Math.max(...distances) : 0;
  return {
    begin: dates[0] ?? '',
    end: dates.at(-1) ?? '',
    days: dates.length,
    totalDays: dates.length ? daysBetween(dates[0], dates.at(-1)) + 1 : 0,
    biggestGap,
    schedule,
  };
}

export function stationsOn(calendar, day) {
  return [...(calendar.schedule.get(day) ?? [])];
}

export function calendarCaption(calendar) {
  if (!calendar.days) return '本期无有效日期';
  if (calendar.days === 1) return `${calendar.begin}单日刊`;
  return `${calendar.begin} 至 ${calendar.end} · ${calendar.days} 个观测日`;
}

export function coverageByStation(readings, opening, closing) {
  const period = daysBetween(opening, closing);
  const ordered = [...new Set(readings.map(reading => reading.day))].filter(validDay).sort();
  const missing = Number.isFinite(period) ? Math.max(0, period + 1 - ordered.length) : 0;
  const gaps = [];
  for (const [index, day] of ordered.slice(1).entries()) {
    const previous = ordered[index];
    const interval = daysBetween(previous, day);
    if (interval > 1) gaps.push({ begin: previous, end: day, days: interval - 1 });
  }
  return {
    first: ordered[0] ?? '',
    last: ordered.at(-1) ?? '',
    sampledDays: ordered.length,
    missing,
    gaps,
  };
}

export function periodChips(calendar, stationCount) {
  if (!calendar.days) return [];
  const firstCount = stationsOn(calendar, calendar.begin).length;
  const lastCount = stationsOn(calendar, calendar.end).length;
  const chips = [`${calendar.days} 个有记录日期`];
  if (calendar.biggestGap > 1) chips.push(`最大观测间隔 ${calendar.biggestGap} 天`);
  if (firstCount < stationCount || lastCount < stationCount) chips.push(`边界覆盖 ${firstCount} / ${lastCount} 站`);
  return chips;
}
