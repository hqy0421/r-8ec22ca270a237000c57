import { begin, configuration, fail, finish, waitFor } from '../foundation/stage.mjs';
import { ratedStations } from '../foundation/registry.mjs';

const start = begin('appendix');
await waitFor('appendix');
if (configuration().appendixSource === 'missing') {
  fail('appendix', '扩展附录资料缺席');
  throw new Error('扩展附录资料缺席');
}

const rows = ratedStations().flatMap(station =>
  station.readings
    .filter(reading => reading.quality !== 'regular')
    .map(reading => ({ title: station.label, detail: reading.day, value: reading.quality })));

export const appendix = {
  id: 'appendix',
  title: '扩展附录',
  description: '仅列在整理阶段有特记的读数。',
  rows,
};

finish('appendix', start, { rows: rows.length });
