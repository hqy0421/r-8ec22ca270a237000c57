import { activityDays, distributionByCollection, distributionNote, sampledSettings } from '../analysis/distribution.mjs';
import { footprint, payloadRatio, resourceWindows, transferPeaks } from '../analysis/resources.mjs';
import { formatBytes, formatMillis } from '../analysis/timing.mjs';
import { moduleLabel } from '../catalog/modules.mjs';
import { dataTable, el, observations, options, panel, paragraph, stat, wrappedField } from './elements.mjs';

function distributionDetail(group, runs) {
  const observationsBySetup = sampledSettings(runs, group);
  return el('div', { id: 'distribution-detail' },
    paragraph(distributionNote(group)),
    observations([
      ['最快启动', formatMillis(group.launch.min)],
      ['最慢启动', formatMillis(group.launch.max)],
      ['首次传输中位', formatBytes(group.network.median)],
    ]),
    dataTable(['等待对象', '追加时长', '附录资料', '记录', '记录号'], observationsBySetup.map(setting => [
      moduleLabel(setting.target), `${setting.extra} ms`,
      setting.appendix === 'missing' ? '缺席' : '齐备', String(setting.count), setting.ids.join('、'),
    ]), { caption: '会话观测的调整档位' }));
}

function distributionPanel(runs, scratch) {
  const groups = distributionByCollection(runs);
  if (!groups.length) return panel('会话观测', paragraph('完成试验后可查看按线路及资料分组的观测。'));
  const current = groups.find(group => group.key === scratch.group) ?? groups[0];
  const choose = el('select', { id: 'distribution-group' }, options(
    groups.map(group => ({ id: group.key, label: `${group.label} / ${group.collection}` })), current.key));
  const metrics = el('div');
  const summary = groups.map(group => [
    `${group.label} / ${group.collection}`,
    String(group.frequency.ready), String(group.frequency.failed), String(group.frequency.timeout),
    formatMillis(group.launch.median), formatBytes(group.network.median),
  ]);
  function render() {
    const group = groups.find(item => item.key === choose.value);
    if (group) {
      scratch.group = group.key;
      metrics.replaceChildren(distributionDetail(group, runs));
    }
  }
  choose.addEventListener('change', render);
  render();
  return panel('会话观测',
    dataTable(['线路和资料', '完成', '失败', '截止', '启动中位', '传输中位'], summary, { caption: '会话启动分布' }),
    wrappedField('观测组合', choose), metrics);
}

function rowFromResources(group) {
  const ratio = payloadRatio(group);
  return [
    group.key, String(group.count), String(group.known),
    formatBytes(group.transferred), formatBytes(group.encoded), formatBytes(group.decoded),
    ratio == null ? '—' : `${ratio}%`,
  ];
}

function resourcePanel(run) {
  if (!run?.resources.length) return panel('传输构成', paragraph('当前记录没有可汇总的资源。'));
  const result = footprint(run.resources);
  const time = resourceWindows(run.resources);
  const columns = ['组', '请求数', '有字节记录', '传输', '编码后', '解码后', '载荷比'];
  const top = transferPeaks(run.resources);
  return panel('传输构成',
    el('dl', { class: 'stat-grid' },
      stat('资源地址', result.overall.members.length), stat('请求时间跨度', formatMillis(time.requestedSpan)),
      stat('至少一项在传输', formatMillis(time.busySpan))),
    dataTable(columns, result.families.map(rowFromResources), { caption: '资源类别传输构成' }),
    el('details', {},
      el('summary', {}, '协议与较大请求'),
      dataTable(columns, result.protocols.map(rowFromResources), { caption: '网络协议传输构成' }),
      dataTable(['资源地址', '模块', '传输', '编码后', '解码后'], top.map(row => [
        row.path, row.label, formatBytes(row.transfer), formatBytes(row.encoded), formatBytes(row.decoded),
      ]), { caption: '传输量最高的请求' })));
}

function dayPanel(runs) {
  const rows = activityDays(runs);
  return panel('会话活动',
    rows.length ? dataTable(['UTC 日期', '完成首版', '已结束试验', '出现的线路'], rows.map(group => [
      group.date, String(group.successful), String(group.closed), group.scenarios.join('、'),
    ]), { caption: '会话记录日期' }) : paragraph('没有已结束试验。'));
}

export function analyticsView(runs, run, scratch) {
  return el('div', { class: 'stack' }, distributionPanel(runs, scratch), resourcePanel(run), dayPanel(runs));
}
