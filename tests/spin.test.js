// 룰렛 회전: 화면에서 젓가락이 가리키는 칸과 결과가 같아야 한다
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { launch, openApp } from '../scripts/browser.js';
import { addPointerProbe, assertResult, readResult, waitForResult } from './helpers.js';

let browser;
before(async () => { browser = await launch(); });
after(() => browser?.close());

test('메뉴 수가 달라도 칸과 결과가 일치하고, 도는 동안 잠긴다', async (t) => {
  const { page, errors } = await openApp(browser);
  await addPointerProbe(page);

  for (const count of [1, 2, 7, 20, 40]) {
    await t.test(`메뉴 ${count}개`, async () => {
      await page.evaluate((n) => {
        const menus = Array.from({ length: n }, (_, i) => ({ name: `메뉴${i}`, cat: CATS[i % CATS.length] }));
        state = { ...defaultState(), menus };
        pick = null;
        render();
      }, count);

      for (let round = 0; round < 5; round++) {
        const locked = await page.evaluate(() => {
          $('spin').click();
          $('spin').click(); // 도는 중에 또 눌러도 무시해야 한다.
          return $('manage').inert && $('options').inert && $('ticket').inert && $('toast').inert;
        });
        assert.equal(locked, true);
        await waitForResult(page);
        assertResult(await readResult(page));
      }
    });
  }
  assert.deepEqual(errors, []);
});

test('칸 가장자리에 멈춘 뒤 메뉴를 추가해도 젓가락이 결과를 가리킨다', async () => {
  const { page } = await openApp(browser);
  await addPointerProbe(page);
  const wrong = await page.evaluate(() => {
    const failed = [];
    for (let index = 0; index < 20; index++) {
      for (const offset of [-0.34, 0.34]) {
        state = defaultState();
        pick = null;
        render();
        pick = wheelItems[index];
        setRotation(targetRotation(index, wheelItems.length, 0, offset, 0));
        update((s) => s.menus.push({ name: '김밥', cat: '기타' }));
        const under = sliceUnderPointer()?.querySelector('text').textContent;
        if (under !== pick.name) failed.push({ expected: pick.name, under, offset });
      }
    }
    return failed;
  });
  assert.deepEqual(wrong, []);
});

test('제외를 꺼도 룰렛과 식권이 같은 메뉴를 가리킨다', async (t) => {
  const { page, errors } = await openApp(browser);
  await addPointerProbe(page);
  // 원하는 메뉴가 나올 때까지 돌리고 확정한다.
  const choose = async (name) => {
    await page.evaluate((n) => {
      const index = wheelItems.findIndex((m) => m.name === n);
      Math.random = () => (index + 0.5) / wheelItems.length;
      $('spin').click();
    }, name);
    await waitForResult(page);
    await page.click('#eat');
  };
  const look = () => page.evaluate(() => ({
    ticket: $('ticketName').textContent,
    underPointer: sliceUnderPointer().querySelector('text').textContent,
    bright: [...document.querySelectorAll('#wheel.done .slice.win text')].map((e) => e.textContent),
  }));

  await page.click('#skipOn');
  await choose('라멘');

  await t.test('다른 메뉴로 바꿨다가 되돌리면 룰렛도 돌아온다', async () => {
    await choose('피자');
    assert.deepEqual(await look(), { ticket: '피자', underPointer: '피자', bright: ['피자'] });
    await page.click('#undo');
    assert.deepEqual(await look(), { ticket: '라멘', underPointer: '라멘', bright: ['라멘'] });
  });

  await t.test('기록을 지우면 강조도 사라진다', async () => {
    await page.click('#log .x');
    const { ticket, bright } = await look();
    assert.deepEqual({ ticket, bright }, { ticket: '아직 못 정했어요', bright: [] });
    assert.equal(await page.$eval('#wheel', (e) => e.classList.contains('done')), false);
  });
  assert.deepEqual(errors, []);
});
