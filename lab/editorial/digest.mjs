import { begin, finish, waitFor } from '../foundation/stage.mjs';
import { editionMetadata, peakStation, ratedStations } from '../foundation/registry.mjs';

import { qualityLabels, stationSummary } from './statistics.mjs';

const start = begin('digest');
await waitFor('digest');
export const digestMetadata = editionMetadata();
const metadata = digestMetadata;
const peak = peakStation();

function seasonalRow(station) {
  const summary = stationSummary(station);
  return {
    title: station.label,
    detail: [station.region, `${summary.count} 条`, ...qualityLabels(summary)].join(' · '),
    value: `${summary.mean.toFixed(1)} ${metadata.unit}`,
  };
}

const rows = ratedStations()
  .sort((left, right) => left.label.localeCompare(right.label, 'zh-CN'))
  .map(seasonalRow);

export const digest = Object.freeze({
  id: 'digest', title: '观测摘要',
  description: peak ? `${peak.station.label}出现最高观测值 ${peak.peak} ${metadata.unit}。` : '没有有效观测值。',
  rows,
});

finish('digest', start, { rows: rows.length });
