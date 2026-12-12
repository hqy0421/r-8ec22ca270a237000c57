import { collections, scenarios } from '../catalog/scenarios.mjs';
import { launchMetrics } from './timing.mjs';

function midpoint(sorted) {
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function describe(entries) {
  const sorted = entries.filter(Number.isFinite).sort((left, right) => left - right);
  if (!sorted.length) return { count: 0, min: null, median: null, max: null };
  return {
    count: sorted.length,
    min: sorted[0],
    median: midpoint(sorted),
    max: sorted.at(-1),
  };
}

function groupFor(groups, run) {
  const key = `${run.settings.scenario}:${run.settings.collection}`;
  if (!groups.has(key)) {
    groups.set(key, {
      key,
      label: scenarios[run.settings.scenario].label,
      collection: collections[run.settings.collection].label,
      records: [],
      elapsed: [],
      transferred: [],
      states: { ready: 0, failed: 0, timeout: 0 },
    });
  }
  return groups.get(key);
}

export function distributionByCollection(runs) {
  const groups = new Map();
  for (const run of runs) {
    if (run.status === 'loading') continue;
    const row = groupFor(groups, run);
    row.states[run.status] += 1;
    row.records.push(run.id);
    if (run.status === 'ready') {
      row.elapsed.push(run.elapsed);
      row.transferred.push(launchMetrics(run).transfer);
    }
  }
  return [...groups.values()].map(row => ({
    key: row.key,
    label: row.label,
    collection: row.collection,
    records: row.records,
    frequency: row.states,
    launch: describe(row.elapsed),
    network: describe(row.transferred),
  }));
}

export function activityDays(runs) {
  const dates = new Map();
  for (const run of runs) {
    if (run.status === 'loading') continue;
    const date = run.createdAt.slice(0, 10);
    const item = dates.get(date) ?? { date, successful: 0, closed: 0, scenarios: new Set() };
    item.closed += 1;
    if (run.status === 'ready') item.successful += 1;
    item.scenarios.add(run.scenarioLabel);
    dates.set(date, item);
  }
  return [...dates.values()]
    .sort((left, right) => right.date.localeCompare(left.date))
    .map(item => ({ ...item, scenarios: [...item.scenarios] }));
}

export function sampledSettings(runs, group) {
  const seen = new Map();
  for (const run of runs) {
    if (run.status === 'loading' || !group.records.includes(run.id)) continue;
    const settings = run.settings;
    const key = [settings.adjustment, settings.extraDelay, settings.appendixSource].join(':');
    const setting = seen.get(key) ?? {
      target: settings.adjustment, extra: settings.extraDelay, appendix: settings.appendixSource,
      count: 0, ids: [],
    };
    setting.count += 1;
    setting.ids.push(run.id.slice(0, 6));
    seen.set(key, setting);
  }
  return [...seen.values()];
}

export function distributionNote(group) {
  if (!group.launch.count) return '这组尚无完成首版的记录。';
  if (group.launch.count === 1) return '这组只有一次完成首版的记录。';
  return `共有 ${group.launch.count} 次完成首版，覆盖 ${group.records.length} 条会话记录。`;
}
