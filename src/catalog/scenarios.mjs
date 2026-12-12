import { modules, snapshotGraph } from './modules.mjs';

export const collections = Object.freeze({
  harbor: { label: '港湾观测', path: '/samples/harbor.json', edition: 'HBR' },
  upland: { label: '丘陵观测', path: '/samples/upland.json', edition: 'UPL' },
});

export const scenarios = Object.freeze({
  atlas: {
    label: '观测图册',
    entry: 'atlas',
    description: '摘要与趋势栏共用资料索引，适合查看并行支线和启动成本。',
    primaryHold: 'chart',
    hints: ['试验窗直接生成整页图册。', '摘要与趋势分别读取共用索引。'],
  },
  folio: {
    label: '双栏期刊',
    entry: 'folio',
    description: '图例与校样以静态引用共同支撑双栏印版。',
    primaryHold: 'feed',
    hints: ['图例和校样在入口之前加载。', '刊物的图例由校样成形后生成。'],
  },
  supplement: {
    label: '附录号',
    entry: 'supplement',
    description: '主文和扩展附录一起进入号刊，附录可选正常或资料缺席。',
    primaryHold: 'appendix',
    hints: ['附录等待会发生在模块初始化期间。', '两类资料由同一入口载入。'],
  },
  desk: {
    label: '交互目录',
    entry: 'desk',
    description: '生成站点列表和摘要，在试验窗绑定真实的试读操作。',
    primaryHold: 'interaction',
    hints: ['目录在页面内可展开站点试读。', '首段资料和试读控件均可现场观察。'],
  },
  editions: {
    label: '并版索引',
    entry: 'editions',
    description: '同时生成便携版与详览版，两版以相同资料集交叉核对。',
    primaryHold: 'feed',
    hints: ['两版有各自的站点次序和行数。', '试验窗按完整画稿展示两版。'],
  },
});

export const holdTargets = Object.freeze({
  digest: { label: '摘要分栏', normal: 30, maximum: 1300 },
  feed: { label: '接收观测记录', normal: 28, maximum: 1300 },
  chart: { label: '趋势分栏', normal: 54, maximum: 1300 },
  appendix: { label: '扩展附录', normal: 35, maximum: 1300 },
  interaction: { label: '目录试读', normal: 180, maximum: 1300 },
});

export const telemetryModes = Object.freeze({
  detailed: {
    label: '详细采集',
    description: '逐模块记录开始、结束与浏览器请求，可定位单模块问题。',
  },
  essential: {
    label: '精简采集',
    description: '只做首版必要测量，不逐模块记录和传递，记录仍可核对首版预算。',
  },
});

export const defaultSettings = Object.freeze({
  scenario: 'atlas',
  collection: 'harbor',
  adjustment: 'chart',
  extraDelay: 0,
  publicationLimit: 500,
  deadline: 1600,
  appendixSource: 'available',
  telemetry: 'detailed',
});

function numberBetween(value, min, max, fallback) {
  if (value === '' || value == null) return fallback;
  const candidate = Number(value);
  return Number.isFinite(candidate) ? Math.min(max, Math.max(min, Math.round(candidate))) : fallback;
}

export function settingsFor(input = {}) {
  const scenario = Object.hasOwn(scenarios, input.scenario) ? input.scenario : defaultSettings.scenario;
  const selected = scenarios[scenario];
  const collection = Object.hasOwn(collections, input.collection) ? input.collection : defaultSettings.collection;
  const adjustment = Object.hasOwn(holdTargets, input.adjustment) ? input.adjustment : selected.primaryHold;
  return Object.freeze({
    scenario, collection, adjustment,
    extraDelay: numberBetween(input.extraDelay, 0, holdTargets[adjustment].maximum, 0),
    publicationLimit: numberBetween(input.publicationLimit, 40, 3000, defaultSettings.publicationLimit),
    deadline: numberBetween(input.deadline, 100, 6500, defaultSettings.deadline),
    appendixSource: input.appendixSource === 'missing' ? 'missing' : 'available',
    telemetry: Object.hasOwn(telemetryModes, input.telemetry) ? input.telemetry : defaultSettings.telemetry,
  });
}

export function isEssentialScope(settings) {
  return settings?.telemetry === 'essential';
}

export function telemetryLabel(settings) {
  return telemetryModes[isEssentialScope(settings) ? 'essential' : 'detailed'].label;
}

export function getScenario(key) {
  const scenario = scenarios[key];
  if (!scenario) throw new Error('启动线路不存在');
  return { ...scenario, key, root: modules.get(scenario.entry), graph: snapshotGraph(scenario.entry) };
}

export function setupDescription(settings) {
  const scenario = scenarios[settings.scenario];
  const collection = collections[settings.collection];
  const target = holdTargets[settings.adjustment];
  return [
    scenario.label,
    collection.label,
    settings.extraDelay ? `${target.label}加等 ${settings.extraDelay} ms` : '默认等待',
    `预算 ${settings.publicationLimit} ms`,
    telemetryLabel(settings),
  ].join(' / ');
}

export function sameSetup(left, right) {
  return Object.keys(defaultSettings).every(key => left[key] === right[key]);
}
