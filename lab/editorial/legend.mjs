import { begin, finish } from '../foundation/stage.mjs';
import { proofLabel } from './proof.mjs';

const started = begin('legend');

export function legendText(region) {
  return `${region} / ${proofLabel(region)}`;
}

export function legendRows(stations) {
  return [...new Set(stations.map(station => station.region))]
    .sort((left, right) => left.localeCompare(right, 'zh-CN'))
    .map(region => ({ title: region, value: legendText(region) }));
}

finish('legend', started, { printable: true });
