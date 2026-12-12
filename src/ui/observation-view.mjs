import { getScenario, isEssentialScope } from '../catalog/scenarios.mjs';
import { evidenceMilestones, observationCoverage, ownerGroups, publicationObservations } from '../analysis/coverage.mjs';
import { baseTimes } from '../experiment/events.mjs';
import { formatMillis } from '../analysis/timing.mjs';
import { dataTable, el, notice, observations, options, panel, paragraph, stat, wrappedField } from './elements.mjs';

const visibilityOptions = [
  { id: 'all', label: '全部模块' },
  { id: 'planned', label: '有静态登记' },
  { id: 'supplemental', label: '静态登记之外' },
  { id: 'without-marks', label: '没有执行记录' },
];

function visibleRows(rows, filterId) {
  if (filterId === 'planned') return rows.filter(row => row.planned);
  if (filterId === 'supplemental') return rows.filter(row => !row.planned);
  if (filterId === 'without-marks') return rows.filter(row => !row.starts && !row.ends && !row.errors);
  return rows;
}

function coverageDetails(records, scratch) {
  const filter = el('select', { id: 'observation-filter' }, options(visibilityOptions, scratch.filter ?? 'all'));
  const output = el('div');
  function render() {
    scratch.filter = filter.value;
    const rows = visibleRows(records, filter.value);
    output.replaceChildren(rows.length
      ? dataTable(['登记名', '归属', '静态', '请求记录', '执行记录', '最晚事件'], rows.map(row => [
        row.label, row.owner, row.planned ? '有' : '无',
        row.requested ? '有' : '无', row.result, formatMillis(row.latest),
      ]), { id: 'coverage-table', caption: '各模块观测覆盖' })
      : paragraph('这项条件下没有记录。'));
  }
  filter.addEventListener('change', render);
  render();
  return el('div', {}, wrappedField('筛选观测范围', filter), output);
}

function recordedScope(run, scratch) {
  const scenario = getScenario(run.settings.scenario);
  const report = observationCoverage(scenario.graph, run);
  const { counts, records } = report;
  const groups = ownerGroups(records);
  return panel('覆盖范围',
    isEssentialScope(run.settings)
      ? notice('本次为精简采集，没有逐模块记录请求与执行证据，不能据它核对单模块覆盖。改回详细采集重新试验后可恢复覆盖核对。', 'info', 'coverage-scope')
      : null,
    el('dl', { class: 'stat-grid' },
      stat('静态登记', counts.planned), stat('静态登记之外', counts.supplemental), stat('有请求', counts.requested),
      stat('有执行记录', counts.marked), stat('有完成记录', counts.completed)),
    coverageDetails(records, scratch),
    el('details', {},
      el('summary', {}, '按生产职责汇总'),
      dataTable(['归属', '静态登记', '实际有记录', '完成'], groups.map(group => [
        group.owner, String(group.planned), String(group.observed), String(group.complete),
      ]), { caption: '生产职责观察覆盖' })));
}

function milestonesPanel(run) {
  const result = evidenceMilestones(run);
  const times = baseTimes(run);
  return panel('观测事件',
    result.error ? notice(result.error, 'caution') : null,
    observations([
      ['组件返回', formatMillis(times.root)],
      ['帧回调', formatMillis(times.frame)],
      ['目录挂接记录', formatMillis(times.directory)],
      ['首条附注', formatMillis(result.first)],
      ['最后附注', formatMillis(result.last)],
      ['附注与异常', String(result.notes)],
    ]));
}

function documentPanel(run) {
  const rows = publicationObservations(run.paper);
  if (!rows.length) return panel('生成内容', paragraph('这条记录没有形成可核对的文稿。'));
  return panel('生成内容',
    paragraph(run.paper.title),
    dataTable(['分栏', '印版列', '行数', '带曲线的行'], rows.map(row => [
      row.title, String(row.columns), String(row.rows), String(row.graphicRows),
    ]), { caption: '本次浏览器生成内容结构' }));
}

export function observationView(run, scratch) {
  if (!run) return panel('证据覆盖', paragraph('选择已运行的线路，查看浏览器证据范围及文稿结构。'));
  return el('div', { class: 'stack' }, recordedScope(run, scratch), milestonesPanel(run), documentPanel(run));
}
