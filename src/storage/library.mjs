import { settingsFor } from '../catalog/scenarios.mjs';
import { normalizeRun } from './archive.mjs';

const key = 'module-init-lab/session/v1';

export function readLibrary(storage = localStorage) {
  try {
    const text = storage.getItem(key);
    if (!text) return { data: null, issue: '' };
    const doc = JSON.parse(text);
    if (doc?.version !== 1 || !Array.isArray(doc.runs)) throw new Error('档案格式不受支持');
    const known = new Set();
    const runs = [];
    for (const raw of doc.runs.slice(0, 24)) {
      const run = normalizeRun(raw);
      if (!run || known.has(run.id)) continue;
      known.add(run.id);
      runs.push(run);
    }
    return {
      data: {
        runs,
        settings: settingsFor(doc.settings),
        selected: known.has(doc.selected) ? doc.selected : runs[0]?.id,
      },
      issue: '',
    };
  } catch (error) {
    return { data: null, issue: error instanceof Error ? error.message : '本机档案读取失败' };
  }
}

export function saveLibrary(session, storage = localStorage) {
  try {
    storage.setItem(key, JSON.stringify({ version: 1, ...session.stored() }));
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : '本机档案暂时不可写';
  }
}

export function downloadText(filename, content, media = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: media });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = filename;
  link.href = url;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function downloadJson(filename, document) {
  downloadText(filename, `${JSON.stringify(document, null, 2)}\n`, 'application/json;charset=utf-8');
}
