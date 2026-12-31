// 실제 속도의 회전. 4초가 걸려 다른 테스트와 동시에 돌도록 파일을 나눴다.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { launch, openApp } from '../scripts/browser.js';
import { addPointerProbe, assertResult, readResult, waitForResult } from './helpers.js';

let browser;
before(async () => { browser = await launch(); });
after(() => browser?.close());

test('실제 4초 회전: 도는 동안 결과를 숨기고, 끝나도 화면이 밀리지 않는다', async () => {
  const { page } = await openApp(browser, { motion: true });
  await addPointerProbe(page);
  const measure = () => page.evaluate(() => ({
    ticket: $('ticket').offsetHeight, title: document.querySelector('h1').offsetTop,
  }));

  const before = await measure();
  await page.click('#spin');
  await new Promise((r) => setTimeout(r, 1000));
  const midway = await page.evaluate(() => ({ spinning, pick, eatHidden: $('eat').hidden }));
  assert.deepEqual(midway, { spinning: true, pick: null, eatHidden: true });

  await waitForResult(page);
  assertResult(await readResult(page));
  assert.deepEqual(await measure(), before);
});
