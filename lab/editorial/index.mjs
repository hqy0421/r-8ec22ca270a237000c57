import { begin, configuration, finish, note } from '../foundation/stage.mjs';
import { ratedStations } from '../foundation/registry.mjs';

const start = begin('index');
const mode = new URL(import.meta.url).searchParams.get('layout') ?? 'directory';

function ordering(left, right) {
  if (mode === 'compact') return right.levels.at(-1) - left.levels.at(-1) || left.id.localeCompare(right.id);
  if (mode === 'detailed') return right.readings.length - left.readings.length || left.id.localeCompare(right.id);
  return left.label.localeCompare(right.label, 'zh-CN');
}

const ordered = ratedStations().sort(ordering);
const limit = mode === 'compact' ? 2 : ordered.length;

export const cards = ordered.slice(0, limit).map(station => ({
  id: station.id,
  station: station.label,
  count: station.readings.length,
  latest: station.readings.at(-1).day,
  region: station.region,
}));

export function indexSection(title) {
  return {
    id: mode,
    title,
    description: `${configuration().collectionTitle}中按此版式选取的站点。`,
    rows: cards.map(card => ({
      title: card.station,
      detail: card.region,
      value: `${card.count} 条 / ${card.latest}`,
    })),
  };
}

note('index', 'edition', { mode, url: import.meta.url, rows: cards.length });
finish('index', start, { mode, rows: cards.length });
