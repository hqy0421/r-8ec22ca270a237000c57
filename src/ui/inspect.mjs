import { getScenario, isEssentialScope } from '../catalog/scenarios.mjs';
import { journalSummary } from '../experiment/events.mjs';
import { moduleLabel } from '../catalog/modules.mjs';
import { branchCosts, edgeRows, graphLeaves, moduleNeighbors, structuralPath, topologyLevels } from '../analysis/topology.mjs';
import {
  formatBytes, formatMillis, journalRows, launchMetrics, observationSpan, requestRows, stageRows,
} from '../analysis/timing.mjs';
import { button, dataTable, el, list, notice, observations, panel, paragraph, stat } from './elements.mjs';

const states = { requested: '有请求', running: '执行中', complete: '已完成', error: '异常' };
const eventNames = { begin: '开始', end: '结束', note: '阶段记录', 'module-error': '模块异常' };

function graphic(row, frame) {
  const strip = el('div', { class: 'trace-track', 'aria-hidden': 'true' });
  if (!Number.isFinite(row.started) || !Number.isFinite(row.finished)) return strip;
  const span = frame.end - frame.start;
  const bar = el('span', { class: 'trace-bar' });
  bar.style.left = `${100 * (row.started - frame.start) / span}%`;
  bar.style.width = `${Math.max(0.6, 100 * (row.finished - row.started) / span)}%`;
  strip.append(bar);
  return strip;
}

function moduleTable(run, choose) {
  const rows = stageRows(run);
  if (!rows.length) return paragraph('本次试验没有模块时序。');
  const frame = observationSpan(run);
  const trs = rows.map(row => [
    button(row.label, () => choose(row.id), { class: 'link', dataset: { moduleRow: row.id } }),
    states[row.state],
    formatMillis(row.started),
    formatMillis(row.finished),
    formatMillis(row.elapsed),
    String(row.requestCount),
    graphic(row, frame),
  ]);
  return dataTable(['模块', '结果', '开始', '结束', '记录用时', '请求', '时间带'], trs, {
    id: 'module-timing',
    caption: '模块初始化时序',
  });
}

function graphPanel(scenario) {
  const { levels, unplaced } = topologyLevels(scenario.graph);
  const line = structuralPath(scenario.entry, scenario.graph).map(moduleLabel).join(' → ');
  const rows = edgeRows(scenario.graph).map(row => [
    row.title, row.owner, row.requires.join('、') || '—', row.requestedBy.join('、') || '—',
  ]);
  return panel('静态启动拓扑',
    observations([
      ['静态最长线路', el('span', { id: 'structural-path' }, line)],
      ['基础叶节点', graphLeaves(scenario.graph).map(module => module.label).join('、')],
      ['已排层', levels.length ? levels.map((level, index) => `${index + 1}. ${level.map(moduleLabel).join('、')}`).join(' / ') : '—'],
    ]),
    unplaced.length
      ? notice(`未排层：${unplaced.map(moduleLabel).join('、')}`, 'caution', 'unplaced')
      : paragraph('静态模块均已排层。', 'unplaced'),
    dataTable(['模块', '职责', '静态依赖', '被谁依赖'], rows, { id: 'graph-table', caption: '启动拓扑依赖表' }),
  );
}

function moduleInfo(run, scenario, id) {
  if (!id) return paragraph('选择一个模块查看上下游和已登记的附注。', 'module-detail');
  const row = stageRows(run).find(item => item.id === id);
  if (!row) return paragraph('所选模块当前没有记录。', 'module-detail');
  const neighbors = moduleNeighbors(scenario.graph, id);
  return el('div', { id: 'module-detail', class: 'module-detail' },
    el('h3', {}, row.label),
    observations([
      ['静态依赖', neighbors?.direct.map(item => item.label).join('、') || '—'],
      ['直接消费者', neighbors?.consumers.map(item => item.label).join('、') || '—'],
      ['记录的开始与结束', `${formatMillis(row.started)} / ${formatMillis(row.finished)}`],
      ['执行记录', String(row.marks)],
      ['实际请求', row.resources.map(item => item.path).join('、') || '—'],
    ]),
    row.notes.length ? list(row.notes.map(note =>
      `${note.name} · ${formatMillis(note.at)} · ${JSON.stringify(note.value)}`), 'module-notes') : null,
  );
}

function billPanel(scenario, run) {
  const rows = branchCosts(scenario.entry, run.resources).map(bill => [
    bill.name,
    bill.members.map(moduleLabel).join('、'),
    String(bill.observed),
    formatBytes(bill.bytes),
  ]);
  return panel('分栏费量',
    dataTable(['入口分栏', '随栏模块', '已观测模块', '分栏传输量'], rows, { id: 'branch-bill', caption: '分栏费量明细' }),
  );
}

function networkPanel(run) {
  const requests = requestRows(run);
  const data = requests.map(request => [
    request.path, request.initiator, formatMillis(request.start), formatMillis(request.end), formatBytes(request.transfer),
  ]);
  return panel('浏览器请求',
    requests.length
      ? dataTable(['路径', '发起', '开始', '响应结束', '传输'], data, { id: 'requests', caption: '浏览器资源时序' })
      : paragraph('这次记录没有浏览器 Resource Timing。'),
  );
}

function journalPanel(run) {
  const data = journalRows(run);
  const counts = journalSummary(data);
  return panel('初始化日志',
    data.length ? el('dl', { class: 'stat-grid' }, counts.map(item => stat(item.label, item.count))) : null,
    data.length ? el('details', {},
      el('summary', { id: 'journal-summary' }, `${data.length} 条模块事件`),
      dataTable(['时间', '模块', '类型', '附注'], data.map(event => [
        formatMillis(event.relativeAt), event.label, eventNames[event.type],
        event.reason ?? event.name ?? '',
      ]), { id: 'journal-table', caption: '初始化事件序列' }))
      : paragraph('这次记录没有模块事件。'),
  );
}

export function inspectView(run, fallbackScenario, selectedModule) {
  const scenario = getScenario(run?.settings.scenario ?? fallbackScenario);
  const graph = graphPanel(scenario);
  if (!run) return el('div', { class: 'stack' }, graph, panel('模块时序', paragraph('运行试验后查看时间带。')));
  const layout = el('div', { class: 'stack' });
  let details = moduleInfo(run, scenario, selectedModule);
  const timing = launchMetrics(run);
  const choose = id => {
    const replacement = moduleInfo(run, scenario, id);
    details.replaceWith(replacement);
    details = replacement;
  };
  layout.append(graph,
    panel('模块时序',
      isEssentialScope(run.settings)
        ? notice('本次为精简采集，只做首版必要测量，没有逐模块开始与结束记录。改回详细采集重新试验后，可在此重新定位单模块问题。', 'info', 'inspect-scope')
        : null,
      el('dl', { class: 'stat-grid' }, stat('模块', timing.observed), stat('请求', timing.requestCount),
        stat('路径', timing.distinctPaths), stat('传输', formatBytes(timing.transfer))),
      moduleTable(run, choose),
      details,
    ),
    billPanel(scenario, run),
    networkPanel(run),
    journalPanel(run),
  );
  return layout;
}
