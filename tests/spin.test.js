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
