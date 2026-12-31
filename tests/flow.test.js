// 사용 흐름: 메뉴 추가, 먹은 기록, 되돌리기, 필터, 새로고침
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { launch, openApp } from '../scripts/browser.js';
import { addPointerProbe, waitForResult } from './helpers.js';

let browser;
before(async () => { browser = await launch(); });
after(() => browser?.close());

const spinWith = async (page, button) => {
  await page.click(button);
  await waitForResult(page);
  return page.evaluate(() => pick.name);
};
const history = (page) => page.evaluate(() => state.history.map((h) => h.name));
const onWheel = (page, name) => page.evaluate((n) => wheelItems.some((m) => m.name === n), name);
const focused = (page) => page.evaluate(() => document.activeElement.id);

test('돌리기부터 새로고침까지', async (t) => {
  const { page, errors } = await openApp(browser);
  await addPointerProbe(page);
  const first = await spinWith(page, '#spin');

  await t.test('결과가 나온 뒤 메뉴를 추가해도 결과가 그대로다', async () => {
    await page.select('#addCat', '기타');
    await page.type('#addName', '<b>김밥</b>, 김 밥');
    await page.keyboard.press('Enter');
    const after = await page.evaluate(() => ({
      pick: pick?.name, underPointer: sliceUnderPointer().querySelector('text').textContent,
    }));
    assert.deepEqual(after, { pick: first, underPointer: first });
  });

  await t.test('입력한 HTML은 글자로만 보인다', async () => {
    const names = await page.$$eval('.chips .name', (all) => all.map((e) => e.textContent));
    assert.ok(names.includes('<b>김밥</b>'));
    assert.equal(await page.$('.chips b'), null);
  });

  await t.test('빈 값은 안내만 한다', async () => {
    const count = await page.evaluate(() => state.menus.length);
    await page.type('#addName', '   ');
    await page.keyboard.press('Enter');
    assert.match(await page.$eval('#formMsg', (e) => e.textContent), /입력해주세요/);
    assert.equal(await page.evaluate(() => state.menus.length), count);
  });

  await t.test('먹을래요를 누르면 오늘 날짜로 기록되고 룰렛에서 빠진다', async () => {
    await page.click('#eat');
    assert.deepEqual(await page.evaluate(() => state.history), [
      { name: first, date: await page.evaluate(() => todayKey()) },
    ]);
    assert.equal(await onWheel(page, first), false);
    assert.equal(await focused(page), 'again');
  });

  await t.test('같은 날 다시 정하면 한 건만 남고, 되돌릴 수 있다', async () => {
    const second = await spinWith(page, '#again');
    assert.equal(await focused(page), 'eat');
    await page.click('#eat');
    assert.deepEqual(await history(page), [second]);
    await page.click('#undo');
    assert.deepEqual(await history(page), [first]);
  });

  await t.test('메뉴 삭제를 되돌리면 순서까지 돌아온다', async () => {
    const menus = () => page.evaluate(() => state.menus.map((m) => m.name));
    const original = await menus();
    await page.click('.chips .x');
    assert.equal((await menus()).length, original.length - 1);
    await page.click('#undo');
    assert.deepEqual(await menus(), original);
  });

  await t.test('카테고리를 모두 끄면 빈 접시가 되고 돌지 않는다', async () => {
    const toggleAll = () => page.$$eval('#cats button', (all) => all.forEach((b) => b.click()));
    await toggleAll();
    assert.equal(await page.$eval('#empty', (e) => e.hidden), false);
    await page.click('#spin');
    assert.equal(await page.evaluate(() => spinning), false);
    await toggleAll();
    assert.equal(await page.evaluate(() => wheelItems.length === state.menus.length - 1), true);
  });

  await t.test('새로고침해도 메뉴, 설정, 기록이 남는다', async () => {
    await page.select('#skipDays', '5');
    await page.reload();
    assert.deepEqual(await history(page), [first]);
    assert.equal(await page.$eval('#skipDays', (e) => e.value), '5');
    assert.equal(await page.evaluate(() => state.menus.some((m) => m.name === '<b>김밥</b>')), true);
    assert.equal(await page.$eval('#ticketName', (e) => e.textContent), first);
  });

  await t.test('기록을 지우면 룰렛에 다시 나온다', async () => {
    await page.click('#log .x');
    assert.deepEqual(await history(page), []);
    assert.equal(await onWheel(page, first), true);
  });

  assert.deepEqual(errors, []);
});

test('저장된 데이터가 깨져 있어도 열린다', async () => {
  const { page, errors } = await openApp(browser);
  for (const raw of ['{깨짐', '{"menus":[null],"filters":"한식"}']) {
    await page.evaluate((value) => localStorage.setItem(STORAGE_KEY, value), raw);
    await page.reload();
    assert.equal(await page.$eval('h1', (e) => e.textContent), '랜덤 식단 룰렛');
    assert.ok(await page.$eval('#summary', (e) => e.textContent.startsWith('후보')));
  }
  assert.deepEqual(errors, []);
});
