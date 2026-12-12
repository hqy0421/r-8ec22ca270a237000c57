import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getScenario, sameSetup, settingsFor, setupDescription } from '../src/catalog/scenarios.mjs';
import { closure } from '../src/catalog/modules.mjs';
import { topologyLevels } from '../src/analysis/topology.mjs';
import { resourceWindows } from '../src/analysis/resources.mjs';
import { ExperimentSession } from '../src/experiment/session.mjs';
import { acceptTrace, normalizeResources } from '../src/experiment/trace.mjs';
import { archiveDocument, archiveImport } from '../src/storage/archive.mjs';
import { readLibrary, saveLibrary } from '../src/storage/library.mjs';
import { writeRegister, readRegister } from '../src/storage/editions.mjs';
import { makeEdition, publicationDecision, editionText } from '../src/publication/decision.mjs';
import { moduleDisposition } from '../src/publication/plans.mjs';
import { registerIssue, toggledIssue, removeIssue, registerReceipt } from '../src/publication/register.mjs';
import { proofReadout } from '../src/publication/material.mjs';
import { coverageByStation } from '../lab/foundation/calendar.mjs';
import { stationSummary } from '../lab/editorial/statistics.mjs';

function readyRun() {
  return {
    id: '4000-a100',
    createdAt: '2026-11-30T10:30:00.000Z',
    elapsed: 91,
    status: 'ready',
    settings: settingsFor(),
    scenarioLabel: '观测图册',
    timeOrigin: 1,
    importStart: 25,
    trace: [],
    resources: [],
    paper: {
      kind: 'feature', title: '月刊', period: '试刊', subtitle: '',
      stationCount: 1, readingCount: 1, readingCards: [],
      sections: [{ id: 'digest', title: '摘要', description: '', columns: [[{ title: '北岸', value: '22' }]] }],
    },
  };
}

function memory() {
  const slots = new Map();
  return {
    getItem: key => slots.get(key),
    setItem: (key, value) => slots.set(key, value),
  };
}

test('settings retain supported extremes and safe defaults', () => {
  assert.deepEqual(settingsFor({ scenario: 'desk', collection: 'upland', deadline: '10', extraDelay: '15' }), {
    scenario: 'desk', collection: 'upland', adjustment: 'interaction', deadline: 100,
    extraDelay: 15, publicationLimit: 500, appendixSource: 'available', telemetry: 'detailed',
  });
});

test('collection scope only accepts the two supported modes', () => {
  assert.equal(settingsFor().telemetry, 'detailed');
  assert.equal(settingsFor({ telemetry: 'essential' }).telemetry, 'essential');
  assert.equal(settingsFor({ telemetry: 'sampled' }).telemetry, 'detailed');
  const essential = settingsFor({ telemetry: 'essential' });
  assert.equal(sameSetup(essential, settingsFor({ telemetry: 'essential' })), true);
  assert.equal(sameSetup(essential, settingsFor({ telemetry: 'detailed' })), false);
  assert.match(setupDescription(essential), /精简采集/);
});

test('essential runs still pass the budget gate but refuse per-module disposition', () => {
  const run = readyRun();
  run.settings = settingsFor({ telemetry: 'essential' });
  assert.equal(publicationDecision(run, 500).allowed, true);
  assert.equal(makeEdition(run).source.telemetry, 'essential');
  assert.equal(moduleDisposition(run).allowed, false);
  assert.match(moduleDisposition(run).reason, /精简采集/);
  run.settings = settingsFor({ telemetry: 'detailed' });
  assert.equal(moduleDisposition(run).allowed, true);
  assert.equal(makeEdition(run).source.telemetry, 'detailed');
});

test('the archived startup record carries the collection scope', () => {
  const run = readyRun();
  run.settings = settingsFor({ telemetry: 'essential' });
  const document = archiveDocument(run);
  assert.equal(document.source.telemetry, 'essential');
  assert.equal(archiveImport(JSON.stringify(document)).settings.telemetry, 'essential');
  const legacy = archiveDocument(readyRun());
  delete legacy.source.telemetry;
  assert.equal(archiveImport(JSON.stringify(legacy)).settings.telemetry, 'detailed');
});

test('static topology is finite when the proof and legend reference each other', () => {
  const folio = getScenario('folio');
  assert.ok(closure('folio').includes('legend'));
  assert.ok(closure('folio').includes('proof'));
  assert.ok(topologyLevels(folio.graph).levels.flat().includes('stage'));
  assert.equal(closure('atlas').includes('appendix'), false);
});

test('captured resources keep query strings and reject entries from other origins', () => {
  const assets = normalizeResources([
    { path: '/lab/editorial/index.mjs?layout=compact', start: 2, end: 4, transfer: 400 },
    { path: '/lab/editorial/index.mjs?layout=detailed', start: 3, end: 5, transfer: 420 },
    { path: '//example.invalid/file.mjs', start: 1, end: 3 },
  ]);
  assert.deepEqual(assets.map(item => item.id), ['index', 'index']);
  assert.notEqual(assets[0].path, assets[1].path);
  assert.deepEqual(resourceWindows(assets), { first: 2, last: 5, requestedSpan: 3, busySpan: 3 });
  assert.equal(acceptTrace({ id: 'unknown', type: 'begin', at: 3 }), null);
});

test('actual issue rows survive the archive exchange', () => {
  const run = readyRun();
  const record = archiveImport(JSON.stringify(archiveDocument(run)));
  assert.notEqual(record.id, run.id);
  assert.equal(record.status, 'ready');
  assert.deepEqual(record.paper.sections[0].columns[0][0], { title: '北岸', detail: '', value: '22' });
});

test('the current library persists a completed sample and settings', () => {
  const library = new ExperimentSession();
  const run = readyRun();
  const storage = memory();
  library.import(run);
  library.configure({ scenario: 'desk', collection: 'upland' });
  assert.equal(saveLibrary(library, storage), '');
  const opened = readLibrary(storage).data;
  assert.equal(opened.selected, run.id);
  assert.equal(opened.runs[0].paper.title, run.paper.title);
  assert.equal(opened.settings.scenario, 'desk');
});

test('editor budget gates actual content and the ledger holds signed material', () => {
  const run = readyRun();
  assert.equal(publicationDecision(run, 90).code, 'budget');
  assert.equal(publicationDecision(run, 91).allowed, true);
  const edition = makeEdition(run);
  assert.match(editionText(edition), /北岸/);
  const storage = memory();
  const registered = registerIssue([], edition);
  const retained = toggledIssue(registered.register, run.id);
  assert.equal(writeRegister(retained, storage), '');
  assert.equal(removeIssue(readRegister(storage).register, run.id).length, 1);
  assert.deepEqual(proofReadout(edition).outline.map(item => [item.title, item.start]), [['摘要', 1]]);
  assert.equal(registerReceipt(retained, [run]).editions[0].grade, 'matched');
});

test('gaps and station statistics describe actual days and levels', () => {
  const readings = [
    { day: '2026-11-21', level: 3, quality: 'regular' },
    { day: '2026-11-23', level: 9, quality: '现场复核' },
    { day: '2026-11-23', level: 5, quality: 'regular' },
  ];
  assert.equal(coverageByStation(readings, '2026-11-21', '2026-11-23').missing, 1);
  const result = stationSummary({ levels: [3, 9, 5], readings });
  assert.equal(result.midpoint, 5);
  assert.equal(result.series.points[1].level, 7);
  assert.equal(result.series.marked, 1);
});
