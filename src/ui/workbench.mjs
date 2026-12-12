import { collections, getScenario, holdTargets, scenarios, setupDescription, telemetryLabel, telemetryModes } from '../catalog/scenarios.mjs';
import { statuses } from '../experiment/session.mjs';
import { formatMillis } from '../analysis/timing.mjs';
import { publicationDecision, publicationMetrics } from '../publication/decision.mjs';
import { button, dataTable, el, list, notice, numberField, panel, paragraph, selectField, stat } from './elements.mjs';

const asOptions = records => Object.entries(records).map(([id, record]) => ({ id, label: record.label }));

export function launchForm(settings, active, handlers) {
  const scenario = getScenario(settings.scenario);
  const fields = el('div', { class: 'form-grid' },
    selectField('scenario', '启动线路', asOptions(scenarios), settings.scenario),
    selectField('collection', '本地资料', asOptions(collections), settings.collection),
    selectField('adjustment', '追加等待的模块', asOptions(holdTargets), settings.adjustment),
    numberField('extraDelay', '追加等待（ms）', settings.extraDelay, 0, 1300),
    numberField('publicationLimit', '刊发预算（ms）', settings.publicationLimit, 40, 3000),
    numberField('deadline', '等待上限（ms）', settings.deadline, 100, 6500),
    selectField('telemetry', '采集范围', asOptions(telemetryModes), settings.telemetry,
      '精简采集只做首版必要测量，不逐模块记录和传递'),
  );
  if (settings.scenario === 'supplement') {
    fields.append(selectField('appendixSource', '附录资料', [
      { id: 'available', label: '资料齐备' },
      { id: 'missing', label: '资料缺席' },
    ], settings.appendixSource));
  }

  const form = el('form', { id: 'launch-form' },
    paragraph(scenario.description, 'scenario-description'),
    fields,
    list(scenario.hints, 'flow-hints'),
    el('div', { class: 'actions' },
      el('button', { id: 'launch', type: 'submit', class: 'primary', disabled: active }, '运行启动试验'),
      button('重跑线路', handlers.repeat, { id: 'repeat', disabled: active || !handlers.canRepeat })),
  );
  const values = () => Object.fromEntries(new FormData(form));
  form.addEventListener('change', event => {
    const supplied = values();
    if (event.target.name === 'scenario') delete supplied.adjustment;
    handlers.configure(supplied, event.target.name === 'scenario');
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    handlers.launch(values());
  });
  return panel('启动设定', form);
}

export function runHistory(runs, selected, choose, remove) {
  if (!runs.length) return panel('本机会话', paragraph('运行首个线路后，这里会保留试验记录。'));
  const rows = runs.map(run => [
    button(run.scenarioLabel, () => choose(run.id), {
      class: run.id === selected ? 'link selected-run' : 'link',
      dataset: { runChoice: run.id },
      'aria-pressed': String(run.id === selected),
    }),
    collections[run.settings.collection].label,
    telemetryLabel(run.settings),
    statuses[run.status],
    formatMillis(run.elapsed),
    run.createdAt.slice(11, 19),
    button('移除记录', () => remove(run.id), {
      class: 'link',
      disabled: run.status === 'loading',
      'aria-label': `移除 ${run.scenarioLabel} ${run.id.slice(0, 6)}`,
    }),
  ]);
  return panel('本机会话', dataTable(['线路', '资料', '采集', '结果', '启动', '记录时刻 (UTC)', '操作'], rows, {
    id: 'history-table',
    caption: '本机会话试验记录',
  }));
}

export function renderSummary(run, budget, active) {
  if (!run) return paragraph('从启动设定运行一条线路以生成现场文稿。');
  const gate = publicationDecision(run, budget);
  return el('div', { class: 'overview' },
    el('div', { class: 'run-header' },
      el('h2', {}, run.scenarioLabel),
      el('span', { id: 'run-state', class: `tag tag-${run.status}`, dataset: { state: run.status } }, statuses[run.status])),
    paragraph(setupDescription(run.settings), 'run-setup'),
    notice(gate.label, gate.allowed ? 'good' : run.status === 'loading' || active ? 'info' : 'caution', 'edition-status'),
    el('dl', { class: 'stat-grid' }, publicationMetrics(run).map(({ label, value }) => stat(label, value))),
  );
}

export function previewPanel() {
  return el('aside', { class: 'preview panel' },
    el('h2', {}, '现场出版预览'),
    paragraph('此窗展示上一次实际送入浏览器的组件，历史选择可在交接页复核。'),
    el('div', { id: 'frame-mount', class: 'preview-mount' }, paragraph('等待运行启动试验。')),
  );
}
