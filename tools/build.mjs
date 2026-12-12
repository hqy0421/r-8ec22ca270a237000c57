import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { modules } from '../src/catalog/modules.mjs';
import { collections, getScenario, scenarios } from '../src/catalog/scenarios.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'dist');
const included = ['index.html', 'styles.css', 'src', 'lab', 'samples'];
const authored = (await Promise.all(['src', 'lab'].map(async folder =>
  (await readdir(join(root, folder), { recursive: true }))
    .filter(item => item.endsWith('.mjs'))
    .map(item => join(root, folder, item)),
))).flat();

for (const file of authored) {
  const parsed = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (parsed.status !== 0) throw new Error(parsed.stderr || `模块语法检查失败：${file}`);
}

for (const scenario of Object.keys(scenarios)) getScenario(scenario);
for (const [id, module] of modules) {
  const source = await readFile(join(root, module.path.slice(1)), 'utf8');
  const imports = [...source.matchAll(/\bfrom\s+['"](\.\.?\/[^'"]+)['"]/g)];
  const declared = new Set(module.dependencies);
  const actual = new Set(imports.map(([, specifier]) =>
    new URL(specifier, `http://localhost${module.path}`).pathname));
  const expected = new Set([...declared].map(dependency => modules.get(dependency).path));
  assert.deepEqual(actual, expected, `静态依赖目录与 ${id} 的实际 import 不一致`);
}

for (const collection of Object.values(collections)) {
  const sample = JSON.parse(await readFile(join(root, collection.path.slice(1)), 'utf8'));
  assert.ok(sample.stations.length > 0 && sample.readings.length > 0, '样本缺少观测数据');
}
await mkdir(output, { recursive: true });
for (const name of included) {
  await cp(join(root, name), join(output, name), { recursive: true, force: true });
}
const manifest = {
  format: 'native-esm',
  entry: '/index.html',
  modules: [...modules.values()].map(module => ({ id: module.id, path: module.path, dependencies: module.dependencies })),
  scenarios: Object.keys(scenarios),
};
await writeFile(join(output, 'startup-manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
process.stdout.write(`Built ${authored.length} native modules for ${manifest.scenarios.length} startup scenarios.\n`);
