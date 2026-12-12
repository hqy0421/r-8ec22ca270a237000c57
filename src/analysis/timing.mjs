import { moduleLabel } from '../catalog/modules.mjs';
import { condensedModules, relative } from '../experiment/trace.mjs';

export function formatMillis(number) {
  return Number.isFinite(number) ? `${number.toFixed(1)} ms` : '—';
}

export function formatBytes(number) {
  if (!Number.isFinite(number)) return '—';
  return number >= 1024 ? `${(number / 1024).toFixed(1)} KiB` : `${number} B`;
}

export function launchMetrics(run) {
  const rows = condensedModules(run.trace, run.resources, run.importStart);
  const completions = rows.filter(module => module.state === 'complete');
  const transfer = run.resources.reduce((total, item) => total + (item.transfer ?? 0), 0);
  return {
    rows,
    elapsed: run.elapsed,
    observed: rows.length,
    complete: completions.length,
    failures: rows.filter(module => module.state === 'error').length,
    transfer,
    distinctPaths: new Set(run.resources.map(resource => resource.pathname)).size,
    requestCount: run.resources.length,
    slowest: [...completions].sort((left, right) => (right.elapsed ?? 0) - (left.elapsed ?? 0))[0] ?? null,
  };
}

export function stageRows(run) {
  return launchMetrics(run).rows.map(row => ({
    ...row,
    label: moduleLabel(row.id),
    requestCount: row.resources.length,
    fetchedAt: row.resources.length ? relative(row.resources.at(-1).end, run.importStart) : null,
  }));
}

export function requestRows(run) {
  return run.resources.map(resource => ({
    ...resource,
    label: resource.id ? moduleLabel(resource.id) : '实验资料',
    start: relative(resource.start, run.importStart),
    end: relative(resource.end, run.importStart),
    duration: resource.end != null && resource.start != null ? resource.end - resource.start : null,
  }));
}

export function observationSpan(run) {
  const events = stageRows(run);
  const starts = events.flatMap(item => [item.started, item.fetchedAt]).filter(Number.isFinite);
  const ends = events.flatMap(item => [item.finished, item.fetchedAt, item.started]).filter(Number.isFinite);
  return {
    start: Math.min(0, ...starts),
    end: Math.max(1, run.elapsed ?? 0, ...ends),
  };
}

export function journalRows(run) {
  return run.trace.map(event => ({
    ...event,
    label: moduleLabel(event.id),
    relativeAt: relative(event.at, run.importStart),
  }));
}
