// 창을 오래 켜두거나 탭을 여러 개 열었을 때
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { launch, openApp } from '../scripts/browser.js';
import { addPointerProbe, assertResult, readResult, waitForResult } from './helpers.js';

let browser;
before(async () => { browser = await launch(); });
after(() => browser?.close());

const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem(STORAGE_KEY)));

test('오래된 탭에서 저장해도 다른 탭의 기록과 메뉴가 남는다', async () => {
  const { page: oldTab, context, errors } = await openApp(browser);
  const { page: newTab } = await openApp(browser, { context });

  await newTab.type('#addName', '김밥');
  await newTab.keyboard.press('Enter');
  await newTab.click('#spin');
  await waitForResult(newTab);
  const lunch = await newTab.evaluate(() => pick.name);
  await newTab.click('#eat');

  // 오래된 탭에서 카테고리를 하나 끈다.
  await new Promise((r) => setTimeout(r, 200));
  await oldTab.evaluate(() => document.querySelector('#cats button').click());

  const data = await saved(oldTab);
  assert.deepEqual(data.history.map((h) => h.name), [lunch]);
  assert.ok(data.menus.some((m) => m.name === '김밥'));
  assert.equal(data.filters.includes('한식'), false);
  assert.equal(await oldTab.$eval('#ticketName', (e) => e.textContent), lunch);
  assert.deepEqual(errors, []);
});

test('도는 중에 다른 탭이 저장하면 끝난 뒤에 반영하고 결과는 맞는다', async () => {
  const { page, errors } = await openApp(browser);
  await addPointerProbe(page);
  const before = await page.evaluate(() => {
    $('spin').click();
    const other = { ...defaultState(), menus: [...defaultState().menus, { name: '김밥', cat: '기타' }] };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(other));
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
    return document.querySelectorAll('#wheel .slice').length;
  });
  assert.equal(before, 20);
  await waitForResult(page);
  assertResult(await readResult(page));
  assert.equal(await page.$$eval('#wheel .slice', (all) => all.length), 21);
  assert.deepEqual(errors, []);
});

test('저장이 막힌 브라우저에서도 입력한 메뉴가 사라지지 않는다', async () => {
  const { page } = await openApp(browser, {
    init: () => { Storage.prototype.setItem = () => { throw new Error('막힘'); }; },
  });
  await page.type('#addName', '김밥');
  await page.keyboard.press('Enter');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  assert.equal(await page.evaluate(() => state.menus.some((m) => m.name === '김밥')), true);
});

test('창을 켜둔 채 자정이 지나면 화면이 새 날짜로 바뀐다', async () => {
  const { page } = await openApp(browser, {
    init: () => { // 시계를 앞당길 수 있게 하고, 주기적인 확인을 빠르게 한다.
      const RealDate = Date;
      const realInterval = window.setInterval;
      window.timeOffset = 0;
      window.Date = class extends RealDate {
        constructor(...args) {
          if (args.length) super(...args);
          else super(RealDate.now() + window.timeOffset);
        }
      };
      window.setInterval = (f, ms) => realInterval(f, Math.min(ms, 50));
    },
  });
  await page.click('#spin');
  await waitForResult(page);
  await page.click('#eat');
  assert.equal(await page.$eval('#ticketTitle', (e) => e.textContent), '오늘 점심 확정');

  await page.evaluate(() => { window.timeOffset = 24 * 60 * 60 * 1000; });
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(await page.$eval('#ticketName', (e) => e.textContent), '아직 못 정했어요');
  assert.notEqual(await page.$eval('#log time', (e) => e.textContent), '오늘');
  assert.equal(await page.$eval('.chips .skipped small', (e) => e.textContent), '어제');
});
