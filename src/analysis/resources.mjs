import { moduleLabel } from '../catalog/modules.mjs';

function additive(total, value) {
  return (total ?? 0) + (value ?? 0);
}

function emptyCounter(key) {
  return {
    key,
    count: 0,
    known: 0,
    transferred: 0,
    encoded: 0,
    decoded: 0,
    earliest: null,
    latest: null,
    members: new Set(),
  };
}

function accumulate(row, item) {
  row.count += 1;
  if (item.transfer != null) row.known += 1;
  row.transferred = additive(row.transferred, item.transfer);
  row.encoded = additive(row.encoded, item.encoded);
  row.decoded = additive(row.decoded, item.decoded);
  if (item.start != null) row.earliest = Math.min(row.earliest ?? Infinity, item.start);
  if (item.end != null) row.latest = Math.max(row.latest ?? -Infinity, item.end);
  row.members.add(item.path);
  return row;
}

function listCounters(groups) {
  return [...groups.values()].map(row => ({ ...row, members: [...row.members] }))
    .sort((left, right) => right.transferred - left.transferred || left.key.localeCompare(right.key));
}

export function footprint(resources) {
  const protocols = new Map();
  const families = new Map();
  const totals = emptyCounter('all');
  for (const row of resources) {
    accumulate(totals, row);
    const protocol = row.protocol || '未登记';
    if (!protocols.has(protocol)) protocols.set(protocol, emptyCounter(protocol));
    accumulate(protocols.get(protocol), row);
    const family = row.id ? '初始化模块' : row.path.startsWith('/samples/') ? '观测资料' : '实验窗资源';
    if (!families.has(family)) families.set(family, emptyCounter(family));
    accumulate(families.get(family), row);
  }
  return {
    overall: { ...totals, members: [...totals.members] },
    protocols: listCounters(protocols),
    families: listCounters(families),
  };
}

export function payloadRatio(row) {
  if (!row || row.decoded <= 0 || row.encoded <= 0) return null;
  return Math.round((row.encoded / row.decoded) * 100);
}

export function transferPeaks(resources, limit = 5) {
  return resources
    .filter(item => item.transfer !== null)
    .sort((left, right) => right.transfer - left.transfer || left.path.localeCompare(right.path))
    .slice(0, limit)
    .map(item => ({
      path: item.path,
      transfer: item.transfer,
      encoded: item.encoded,
      decoded: item.decoded,
      label: item.id ? moduleLabel(item.id) : '资料或试验窗资源',
    }));
}

export function resourceWindows(resources) {
  const items = resources.filter(item => Number.isFinite(item.start) && Number.isFinite(item.end) && item.end >= item.start);
  if (!items.length) return { first: null, last: null, requestedSpan: null, busySpan: null };
  const ordered = items.toSorted((left, right) => left.start - right.start);
  const slices = [];
  for (const item of ordered) {
    const last = slices.at(-1);
    if (!last || last.end < item.start) slices.push({ start: item.start, end: item.end });
    else last.end = Math.max(last.end, item.end);
  }
  const first = slices[0].start;
  const last = slices.at(-1).end;
  return {
    first, last,
    requestedSpan: last - first,
    busySpan: slices.reduce((total, slice) => total + slice.end - slice.start, 0),
  };
}
