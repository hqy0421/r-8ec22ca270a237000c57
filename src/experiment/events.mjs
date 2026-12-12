const storageLimit = 1500;

function validator(at, zero) {
  return Number.isFinite(at) && Number.isFinite(zero) && at >= zero;
}

export function baseTimes(run) {
  return {
    root: validator(run.elapsed, 0) ? run.elapsed : null,
    frame: validator(run.frameAt, 0) ? run.frameAt : null,
    directory: validator(run.interactionAt, 0) ? run.interactionAt : null,
  };
}

export function storedEvents(raw) {
  return raw.slice(0, storageLimit);
}

export function journalSummary(entries) {
  const kinds = { begin: 0, end: 0, note: 0, 'module-error': 0 };
  for (const entry of entries) {
    if (Object.hasOwn(kinds, entry.type)) kinds[entry.type] += 1;
  }
  return [
    { label: '开始', count: kinds.begin },
    { label: '结束', count: kinds.end },
    { label: '阶段记录', count: kinds.note },
    { label: '异常', count: kinds['module-error'] },
  ];
}
