import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { serveLocal } from '../tools/serve.mjs';
import { openChromium } from './chromium.mjs';

let site;
let browser;

before(async () => {
  site = await serveLocal();
  browser = await openChromium();
  await browser.visit(site.url);
  console.log(`Browser: ${browser.version}`);
});

after(async () => {
  await browser?.close();
  await site?.close();
});

async function launch() {
  await browser.click('#launch');
  return browser.waitFor(`(() => {
    const state = document.querySelector('#run-state')?.dataset.state;
    return state && state !== 'loading' ? state : false;
  })()`);
}

test('the atlas initializes native modules and renders computed publication material', async () => {
  assert.equal(await launch(), 'ready');
  const heading = await browser.evaluate('document.querySelector("iframe").contentDocument.querySelector("h1").textContent');
  assert.equal(heading, '港湾观测小刊');
  const lines = await browser.evaluate('document.querySelector("iframe").contentDocument.querySelectorAll("polyline").length');
  assert.equal(lines, 4);
  assert.ok(browser.requests.some(request => request.url.endsWith('/lab/editorial/chart.mjs')));
  assert.ok(browser.requests.some(request => request.url.endsWith('/samples/harbor.json')));
  await browser.click('#tab-inspect');
  const requests = await browser.evaluate('document.querySelector("#requests").innerText');
  assert.match(requests, /chart\.mjs/);
  assert.match(requests, /harbor\.json/);
  await browser.click('#tab-observation');
  assert.match(await browser.evaluate('document.querySelector("#coverage-table").innerText'), /摘要分栏/);
});

test('the real directory renders a station selection and publishes a reviewable edition', async () => {
  await browser.click('#tab-run');
  await browser.form('#scenario', 'desk');
  assert.equal(await launch(), 'ready');
  await browser.waitFor(`!document.querySelector('iframe').contentDocument.querySelector('[data-reading-code]')?.disabled`);
  await browser.evaluate(`document.querySelector('iframe').contentDocument.querySelector('[data-reading-code]').click()`);
  const reading = await browser.evaluate(`document.querySelector('iframe').contentDocument.querySelector('[data-reading-output]').textContent`);
  assert.match(reading, /条，最近/);
  await browser.evaluate(`HTMLAnchorElement.prototype.click = function () {};`);
  await browser.click('#tab-handoff');
  await browser.click('#publish');
  await browser.click('#tab-ledger');
  assert.match(await browser.evaluate('document.querySelector("#register-table").innerText'), /港湾观测小刊/);
  assert.match(await browser.evaluate('document.querySelector("#proof-status").innerText'), /可在本机会话复核/);
});

test('an unavailable supplement records an actual failed import', async () => {
  await browser.click('#tab-run');
  await browser.form('#scenario', 'supplement');
  await browser.form('#appendixSource', 'missing');
  assert.equal(await launch(), 'failed');
  assert.match(await browser.evaluate('document.querySelector("iframe").contentDocument.querySelector("h1").innerText'),
    /出版组件未启动/);
  await browser.click('#tab-handoff');
  assert.equal(await browser.evaluate('document.querySelector("#publish").disabled'), true);
  assert.match(await browser.evaluate('document.querySelector("#publish-result").innerText'), /扩展附录资料缺席/);
  assert.deepEqual(browser.errors, []);
});

test('essential collection keeps the paper but skips per-module records and dispositions', async () => {
  await browser.click('#tab-run');
  await browser.form('#scenario', 'atlas');
  await browser.form('#telemetry', 'essential');
  assert.equal(await launch(), 'ready');
  const heading = await browser.evaluate('document.querySelector("iframe").contentDocument.querySelector("h1").textContent');
  assert.equal(heading, '港湾观测小刊');
  assert.match(await browser.evaluate('document.querySelector("#run-setup").innerText'), /精简采集/);
  await browser.click('#tab-inspect');
  assert.match(await browser.evaluate('document.querySelector("#inspect-scope").innerText'), /精简采集/);
  assert.equal(await browser.evaluate('document.querySelector("#module-timing") === null'), true);
  await browser.click('#tab-handoff');
  assert.match(await browser.evaluate('document.querySelector("#scope-notice").innerText'), /精简采集/);
  assert.equal(await browser.evaluate('document.querySelector("#publish").disabled'), false);
  assert.match(await browser.evaluate('document.querySelector("#review-scope").innerText'), /精简采集/);
  assert.equal(await browser.evaluate('document.querySelector("#save-review") === null'), true);
  await browser.click('#tab-run');
  await browser.form('#telemetry', 'detailed');
  assert.equal(await launch(), 'ready');
  await browser.click('#tab-inspect');
  await browser.waitFor(`document.querySelectorAll('#module-timing tbody tr').length > 0`);
  assert.match(await browser.evaluate('document.querySelector("#module-timing").innerText'), /摘要分栏/);
  await browser.click('#tab-handoff');
  await browser.waitFor(`Boolean(document.querySelector('#save-review'))`);
  assert.deepEqual(browser.errors, []);
});
