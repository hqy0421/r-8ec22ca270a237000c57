import { moduleForPath, modules } from '../catalog/modules.mjs';

const eventTypes = new Set(['begin', 'end', 'note', 'module-error']);

export function relative(value, zero) {
  return Number.isFinite(value) && Number.isFinite(zero)
    ? Math.round((value - zero) * 100) / 100
    : null;
}

export function acceptTrace(event) {
  if (!event || !eventTypes.has(event.type) || !modules.has(event.id) || !Number.isFinite(event.at)) return null;
  const entry = { id: event.id, type: event.type, at: event.at };
  if (event.type === 'end' && Number.isFinite(event.elapsed)) {
    entry.elapsed = Math.max(0, event.elapsed);
    entry.metrics = event.metrics ?? {};
  }
  if (event.type === 'module-error') entry.reason = String(event.reason ?? '模块未完成');
  if (event.type === 'note') {
    entry.name = String(event.name ?? '');
    entry.value = event.value;
  }
  return entry;
}

function resourceGroup(item) {
  if (!item?.path || !item.path.startsWith('/')) return null;
  const url = new URL(item.path, 'http://localhost');
  if (url.origin !== 'http://localhost') return null;
  const module = moduleForPath(url.pathname);
  return {
    id: module?.id ?? null,
    path: `${url.pathname}${url.search}`,
    pathname: url.pathname,
    initiator: String(item.initiator || ''),
    start: number(item.start),
    request: number(item.request),
    response: number(item.response),
    end: number(item.end),
    transfer: number(item.transfer),
    encoded: number(item.encoded),
    decoded: number(item.decoded),
    protocol: String(item.protocol || ''),
  };
}

function number(value) {
  return Number.isFinite(value) && value >= 0 ? value : null;
}

export function normalizeResources(collection) {
  if (!Array.isArray(collection)) return [];
  const accepted = collection.map(resourceGroup).filter(Boolean);
  return accepted.sort((left, right) => (left.start ?? Infinity) - (right.start ?? Infinity));
}

export function condensedModules(events, resources, zero) {
  const lookup = new Map();
  function row(id) {
    if (!lookup.has(id)) lookup.set(id, {
      id,
      started: null,
      finished: null,
      elapsed: null,
      state: 'requested',
      marks: 0,
      notes: [],
      resources: [],
    });
    return lookup.get(id);
  }

  for (const resource of resources) {
    if (resource.id) row(resource.id).resources.push(resource);
  }
  for (const event of events) {
    const module = row(event.id);
    if (event.type === 'begin') {
      module.marks += 1;
      module.started ??= relative(event.at, zero);
      module.state = 'running';
    }
    if (event.type === 'end') {
      module.finished = relative(event.at, zero);
      module.elapsed = event.elapsed ?? null;
      module.metrics = event.metrics;
      module.state = 'complete';
    }
    if (event.type === 'module-error') {
      module.state = 'error';
      module.error = event.reason;
    }
    if (event.type === 'note') module.notes.push({ ...event, at: relative(event.at, zero) });
  }
  return [...lookup.values()].sort((left, right) => (left.started ?? Infinity) - (right.started ?? Infinity));
}

