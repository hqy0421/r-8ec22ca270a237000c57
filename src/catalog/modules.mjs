const definitions = [
  ['stage', '/lab/foundation/stage.mjs', '实验时钟', '基础', [], 'startup'],
  ['layout', '/lab/foundation/layout.mjs', '排版坐标', '基础', [], 'startup'],
  ['calendar', '/lab/foundation/calendar.mjs', '观测日程', '基础', [], 'startup'],
  ['metrics', '/lab/editorial/statistics.mjs', '序列统计', '编辑', ['calendar', 'layout'], 'startup'],
  ['footnotes', '/lab/editorial/footnotes.mjs', '刊物附记', '编辑', ['calendar'], 'startup'],
  ['feed', '/lab/foundation/feed.mjs', '接收观测记录', '基础', ['stage', 'calendar'], 'startup'],
  ['registry', '/lab/foundation/registry.mjs', '共用资料索引', '基础', ['feed', 'stage', 'calendar', 'footnotes'], 'startup'],
  ['index', '/lab/editorial/index.mjs', '站点版式索引', '编辑', ['registry', 'stage'], 'startup'],
  ['digest', '/lab/editorial/digest.mjs', '摘要分栏', '编辑', ['registry', 'stage', 'metrics'], 'startup'],
  ['chart', '/lab/editorial/chart.mjs', '趋势分栏', '编辑', ['registry', 'layout', 'stage', 'metrics'], 'startup'],
  ['sheet', '/lab/editorial/sheet.mjs', '版面组件', '编辑', ['layout', 'stage', 'footnotes'], 'startup'],
  ['legend', '/lab/editorial/legend.mjs', '双栏图例', '编辑', ['proof', 'stage'], 'startup'],
  ['proof', '/lab/editorial/proof.mjs', '双栏校样', '编辑', ['legend', 'stage'], 'startup'],
  ['appendix', '/lab/editorial/appendix.mjs', '扩展附录', '编辑', ['registry', 'stage'], 'supplement'],
  ['interaction', '/lab/editorial/interaction.mjs', '目录试读', '编辑', ['stage'], 'interaction'],
  ['atlas', '/lab/entries/atlas.mjs', '观测图册入口', '入口', ['digest', 'chart', 'sheet', 'stage'], 'startup'],
  ['folio', '/lab/entries/folio.mjs', '双栏期刊入口', '入口', ['proof', 'digest', 'sheet', 'registry', 'stage'], 'startup'],
  ['supplement', '/lab/entries/supplement.mjs', '附录号入口', '入口', ['digest', 'sheet', 'appendix', 'stage'], 'startup'],
  ['desk', '/lab/entries/desk.mjs', '交互目录入口', '入口', ['index', 'digest', 'sheet', 'stage'], 'startup'],
  ['editions', '/lab/entries/editions.mjs', '并版索引入口', '入口', ['index', 'digest', 'sheet', 'stage'], 'startup'],
];

export const modules = new Map(definitions.map(([id, path, label, owner, dependencies, role]) => [
  id, Object.freeze({ id, path, label, owner, dependencies: Object.freeze(dependencies), role }),
]));

export function moduleForPath(path) {
  for (const module of modules.values()) {
    if (module.path === path) return module;
  }
  return null;
}

export function closure(root, directory = modules) {
  const pending = [root];
  const found = new Set();
  while (pending.length) {
    const id = pending.pop();
    if (found.has(id)) continue;
    const module = directory.get(id);
    if (!module) throw new Error(`未知模块 ${id}`);
    found.add(id);
    pending.push(...module.dependencies);
  }
  return [...found];
}

export function snapshotGraph(root) {
  const members = closure(root);
  return members.map(id => ({
    ...modules.get(id),
    dependencies: [...modules.get(id).dependencies],
  }));
}

export function moduleLabel(id) {
  return modules.get(id)?.label ?? id;
}
