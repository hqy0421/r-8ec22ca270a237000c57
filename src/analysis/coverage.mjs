import { moduleLabel, modules } from '../catalog/modules.mjs';
import { relative } from '../experiment/trace.mjs';

function rowFor(store, id) {
  if (!store.has(id)) {
    store.set(id, {
      id,
      label: moduleLabel(id),
      owner: modules.get(id)?.owner ?? '未知',
      planned: false,
      requested: false,
      starts: 0,
      ends: 0,
      errors: 0,
      earliest: null,
      latest: null,
    });
  }
  return store.get(id);
}

function observationState(row) {
  if (row.errors) return '模块异常';
  if (row.ends) return '有完成记录';
  if (row.starts) return '只有开始记录';
  if (row.requested) return '只有请求记录';
  return '没有观测记录';
}

function gatherEvidence(graph, run) {
  const store = new Map();
  for (const module of graph) rowFor(store, module.id).planned = true;
  for (const resource of run.resources) {
    if (!resource.id) continue;
    rowFor(store, resource.id).requested = true;
  }
  for (const event of run.trace) {
    const row = rowFor(store, event.id);
    if (event.type === 'begin') row.starts += 1;
    if (event.type === 'end') row.ends += 1;
    if (event.type === 'module-error') row.errors += 1;
    const at = relative(event.at, run.importStart);
    if (at !== null) {
      row.earliest = Math.min(row.earliest ?? Infinity, at);
      row.latest = Math.max(row.latest ?? -Infinity, at);
    }
  }
  return [...store.values()];
}

export function observationCoverage(graph, run) {
  const records = gatherEvidence(graph, run);
  return {
    records: records.map(row => ({ ...row, result: observationState(row) })),
    counts: {
      planned: records.filter(row => row.planned).length,
      supplemental: records.filter(row => !row.planned).length,
      requested: records.filter(row => row.requested).length,
      marked: records.filter(row => row.starts || row.ends || row.errors).length,
      completed: records.filter(row => row.ends > 0).length,
    },
  };
}

export function ownerGroups(records) {
  const groups = new Map();
  for (const row of records) {
    const group = groups.get(row.owner) ?? { owner: row.owner, planned: 0, observed: 0, complete: 0 };
    if (row.planned) group.planned += 1;
    if (row.requested || row.starts || row.ends || row.errors) group.observed += 1;
    if (row.ends) group.complete += 1;
    groups.set(row.owner, group);
  }
  return [...groups.values()];
}

export function evidenceMilestones(run) {
  const notes = run.trace.filter(event => event.type === 'note' || event.type === 'module-error');
  return {
    first: notes.length ? relative(notes[0].at, run.importStart) : null,
    last: notes.length ? relative(notes.at(-1).at, run.importStart) : null,
    notes: notes.length,
    error: run.trace.find(event => event.type === 'module-error')?.reason ?? '',
  };
}

export function publicationObservations(paper) {
  if (!paper) return [];
  return paper.sections.map(section => ({
    id: section.id,
    title: section.title,
    columns: section.columns.length,
    rows: section.columns.reduce((total, column) => total + column.length, 0),
    graphicRows: section.columns.flat().filter(row => row.points?.length > 0).length,
  }));
}
