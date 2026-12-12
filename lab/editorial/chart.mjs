import { begin, finish, note, waitFor } from '../foundation/stage.mjs';
import { editionMetadata, ratedStations } from '../foundation/registry.mjs';
import { rangeOf, sparkline } from '../foundation/layout.mjs';

import { changeLabel, seriesFootnotes, stationSummary, timeSparkline } from './statistics.mjs';

const start = begin('chart');
await waitFor('chart');
const stations = ratedStations();
const unit = editionMetadata().unit;
const rows = stations.map(station => {
  const values = station.levels;
  const summary = stationSummary(station);
  const { min, max } = rangeOf(values);
  const contiguous = summary.series.points.every((point, index) => point.offset === index);
  return {
    title: station.label,
    detail: `${min} — ${max} · ${changeLabel(summary.change, unit)}`,
    value: values.at(-1).toFixed(1),
    points: contiguous ? sparkline(summary.series.points.map(point => point.level)) : timeSparkline(summary.series),
  };
});
note('chart', 'series-count', rows.length);

export const trend = {
  id: 'trend', title: '趋势分栏',
  description: '每条曲线按本栏站点自己的观测范围缩放。',
  rows: [...rows, ...seriesFootnotes(stations)],
};

finish('chart', start, { series: rows.length });
