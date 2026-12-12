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
