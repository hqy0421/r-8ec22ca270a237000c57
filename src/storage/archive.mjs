import { getScenario, settingsFor } from '../catalog/scenarios.mjs';
import { acceptTrace, normalizeResources } from '../experiment/trace.mjs';

import { storedEvents } from '../experiment/events.mjs';

const maxText = 4_000_000;
const settled = new Set(['ready', 'failed', 'timeout']);

function time(value) {
  return Number.isFinite(value) ? value : null;
}

function shortText(value, fallback = '') {
  return typeof value === 'string' ? value.slice(0, 700) : fallback;
}

function safeRow(row) {
  if (!row || typeof row.title !== 'string') return null;
  const result = {
    title: shortText(row.title), detail: shortText(row.detail),
    value: shortText(row.value),
  };
  if (Array.isArray(row.points)) {
    result.points = row.points.slice(0, 60)
      .filter(point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite));
  }
  return result;
}

function safeSection(section) {
  if (!section || !Array.isArray(section.columns) || typeof section.title !== 'string') return null;
  const columns = section.columns.slice(0, 8).filter(Array.isArray)
    .map(rows => rows.slice(0, 150).map(safeRow).filter(Boolean));
  return {
    id: shortText(section.id), title: shortText(section.title),
    description: shortText(section.description), columns,
    rowCount: columns.reduce((total, rows) => total + rows.length, 0),
  };
}

function safeColophon(colophon) {
  if (!colophon) return null;
  const items = (set, mapper) => Array.isArray(set) ? set.slice(0, 150).filter(Boolean).map(mapper) : [];
  return {
    observationUnit: shortText(colophon.observationUnit),
    editionPeriod: shortText(colophon.editionPeriod),
    attributes: items(colophon.attributes, value => shortText(value)),
    areas: items(colophon.areas, value => ({
      region: shortText(value.region),
      stations: items(value.stations, station => shortText(station)),
    })),
    coverage: items(colophon.coverage, value => ({
      station: shortText(value.station), value: shortText(value.value), note: shortText(value.note),
    })),
  };
}

function safePaper(paper) {
  if (!paper || typeof paper.title !== 'string' || !Array.isArray(paper.sections)) return null;
  return {
    kind: shortText(paper.kind), title: shortText(paper.title), subtitle: shortText(paper.subtitle),
    period: shortText(paper.period), caption: shortText(paper.caption), colophon: safeColophon(paper.colophon),
    readingCount: time(paper.readingCount) ?? 0,
    stationCount: time(paper.stationCount) ?? 0,
    sections: paper.sections.slice(0, 20).map(safeSection).filter(Boolean),
    readingCards: Array.isArray(paper.readingCards)
      ? paper.readingCards.slice(0, 80).filter(card => card && typeof card.id === 'string').map(card => ({
        id: shortText(card.id), station: shortText(card.station), count: time(card.count) ?? 0,
        latest: shortText(card.latest), region: shortText(card.region),
      }))
      : [],
  };
}

export function normalizeRun(raw) {
  if (!raw || typeof raw.id !== 'string' || !settled.has(raw.status) || !raw.settings) return null;
  const settings = settingsFor(raw.settings);
  const scenario = getScenario(settings.scenario);
  const createdAt = new Date(raw.createdAt);
  if (!Number.isFinite(createdAt.getTime())) return null;
  return {
    id: shortText(raw.id),
    createdAt: createdAt.toISOString(),
    scenarioLabel: scenario.label,
    settings, status: raw.status,
    elapsed: time(raw.elapsed), frameAt: time(raw.frameAt), interactionAt: time(raw.interactionAt),
    importStart: time(raw.importStart), timeOrigin: time(raw.timeOrigin),
    issue: shortText(raw.issue), paper: safePaper(raw.paper),
    trace: Array.isArray(raw.trace) ? storedEvents(raw.trace).map(acceptTrace).filter(Boolean) : [],
    resources: normalizeResources(raw.resources).slice(0, 500),
  };
}

export function archiveDocument(run) {
  if (!settled.has(run.status)) throw new Error('试验仍在进行');
  return {
    schema: 'module-init-lab/run',
    version: 1,
    created: new Date().toISOString(),
    source: {
      scenario: run.settings.scenario,
      collection: run.settings.collection,
      telemetry: run.settings?.telemetry === 'essential' ? 'essential' : 'detailed',
    },
    observation: {
      originalId: run.id,
      createdAt: run.createdAt,
      status: run.status,
      elapsed: run.elapsed,
      frameAt: run.frameAt,
      importStart: run.importStart,
      timeOrigin: run.timeOrigin,
      issue: run.issue,
      paper: run.paper,
      trace: run.trace,
      resources: run.resources,
    },
  };
}

export function archiveImport(text) {
  if (typeof text !== 'string' || text.length > maxText) throw new Error('交接记录过大');
  const document = JSON.parse(text);
  if (document?.schema !== 'module-init-lab/run' || document.version !== 1 || !document.source) {
    throw new Error('不是可读取的启动记录');
  }
  const run = normalizeRun({
    ...document.observation,
    settings: {
      scenario: document.source.scenario,
      collection: document.source.collection,
      telemetry: document.source.telemetry,
    },
    id: crypto.randomUUID(),
  });
  if (!run) throw new Error('启动记录缺少可读取的试验结果');
  return run;
}
