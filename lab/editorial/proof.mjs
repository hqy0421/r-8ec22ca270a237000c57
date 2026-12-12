import { begin, finish } from '../foundation/stage.mjs';
import { legendRows } from './legend.mjs';

const started = begin('proof');

export function proofLabel(region) {
  return `校样 ${[...region].length} 格`;
}

export function proofSection(stations) {
  const rows = legendRows(stations);
  return { id: 'proof', title: '校样图例', description: '按观测区划核过的印版图例。', rows };
}

finish('proof', started, { printable: true });
