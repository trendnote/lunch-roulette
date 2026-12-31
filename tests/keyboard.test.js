// 키보드만으로 삭제하고 되돌릴 수 있어야 한다
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { launch, openApp } from '../scripts/browser.js';
import { waitForResult } from './helpers.js';

let browser;
before(async () => { browser = await launch(); });
after(() => browser?.close());

const focused = (page) => page.evaluate(() =>
  document.activeElement.id || document.activeElement.getAttribute('aria-label') || document.activeElement.tagName);
const focusDelete = (page, name) => page.focus(`[aria-label="${name} 삭제"]`);
const hasMenu = (page, name) => page.evaluate((n) => state.menus.some((m) => m.name === n), name);
const undoWithKeys = async (page) => {
  await page.keyboard.down('Control');
  await page.keyboard.press('z');
  await page.keyboard.up('Control');
};

test('메뉴 삭제와 되돌리기', async (t) => {
  const { page, errors } = await openApp(browser);

  await t.test('삭제하면 다음 메뉴로 포커스가 간다', async () => {
    await focusDelete(page, '김치찌개');
    await page.keyboard.press('Enter');
    assert.equal(await hasMenu(page, '김치찌개'), false);
    assert.equal(await focused(page), '제육볶음 삭제');
  });

  await t.test('Ctrl+Z로 되돌리면 복원된 메뉴로 포커스가 간다', async () => {
    await undoWithKeys(page);
    assert.equal(await hasMenu(page, '김치찌개'), true);
    assert.equal(await focused(page), '김치찌개 삭제');
  });

  await t.test('한글 입력 상태의 Ctrl+Z도 작동한다', async () => {
    await page.keyboard.press('Enter');
    assert.equal(await hasMenu(page, '김치찌개'), false);
    await page.evaluate(() => document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ㅋ', code: 'KeyZ', ctrlKey: true, bubbles: true })));
    assert.equal(await hasMenu(page, '김치찌개'), true);
  });

  await t.test('되돌리기 버튼을 눌러도 복원된 메뉴로 포커스가 간다', async () => {
    await page.keyboard.press('Enter');
    await page.focus('#undo');
    await page.keyboard.press('Enter');
    assert.equal(await focused(page), '김치찌개 삭제');
  });

  await t.test('입력창에서 누른 Ctrl+Z는 메뉴를 되돌리지 않는다', async () => {
    await focusDelete(page, '김치찌개');
    await page.keyboard.press('Enter');
    await page.focus('#addName');
    await undoWithKeys(page);
    assert.equal(await hasMenu(page, '김치찌개'), false);
  });

  await t.test('룰렛이 도는 동안에는 Ctrl+Z가 작동하지 않는다', async () => {
    await page.focus('#spin');
    const duringSpin = await page.evaluate(() => {
      $('spin').click();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
      return state.menus.some((m) => m.name === '김치찌개');
    });
    assert.equal(duringSpin, false);
    await waitForResult(page);
  });

  await t.test('마지막 메뉴를 지우면 입력창으로 간다', async () => {
    await page.evaluate(() => { state.menus = [{ name: '라멘', cat: '일식' }]; render(); });
    await focusDelete(page, '라멘');
    await page.keyboard.press('Enter');
    assert.equal(await focused(page), 'addName');
  });
  assert.deepEqual(errors, []);
});

test('기록 삭제와 확정 뒤에도 포커스를 잃지 않는다', async () => {
  const { page } = await openApp(browser);
  await page.evaluate(() => { state.menus = [{ name: '라멘', cat: '일식' }]; render(); });
  await page.click('#spin');
  await waitForResult(page);
  await page.focus('#eat');
  await page.keyboard.press('Enter'); // 하나뿐인 후보가 빠져 "다시 돌리기"가 없는 상태
  assert.equal(await focused(page), 'spin');

  await page.focus('#log .x');
  await page.keyboard.press('Enter');
  assert.equal(await focused(page), 'logTitle');
});

test('되돌리기 버튼에 포커스가 있으면 사라지지 않는다', async () => {
  const { page } = await openApp(browser, {
    init: () => { // 7초 대기를 0.1초로 줄인다.
      const real = window.setTimeout;
      window.setTimeout = (f, ms) => real(f, ms >= 5000 ? 100 : ms);
    },
  });
  const hidden = () => page.$eval('#toast', (e) => e.hidden);
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.evaluate(() => { document.querySelector('.chips .x').click(); $('undo').focus(); });
  await pause(400);
  assert.equal(await hidden(), false);
  await page.focus('#spin');
  await pause(400);
  assert.equal(await hidden(), true);
});

for (const dark of [false, true]) {
  test(`되돌리기 버튼의 포커스 테두리가 보인다 (${dark ? '다크' : '라이트'} 모드)`, async () => {
    const { page } = await openApp(browser, { dark });
    await focusDelete(page, '김치찌개');
    await page.keyboard.press('Enter');
    await page.focus('#undo');
    const { outline, style, background } = await page.evaluate(() => ({
      outline: getComputedStyle($('undo')).outlineColor,
      style: getComputedStyle($('undo')).outlineStyle,
      background: getComputedStyle($('toast')).backgroundColor,
    }));
    assert.equal(style, 'solid');
    assert.notEqual(outline, background);
  });
}
