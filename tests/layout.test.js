// 화면 폭과 테마가 달라도 내용이 옆으로 넘치지 않아야 한다
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { launch, openApp } from '../scripts/browser.js';
import { waitForResult } from './helpers.js';

let browser;
before(async () => { browser = await launch(); });
after(() => browser?.close());

for (const width of [360, 400, 720, 1280]) {
  for (const dark of [false, true]) {
    test(`${width}px, ${dark ? '다크' : '라이트'} 모드`, async () => {
      const { page, errors } = await openApp(browser, { width, dark });
      await page.evaluate(() => {
        const ago = (n) => {
          const d = new Date();
          d.setDate(d.getDate() - n);
          return dateKey(d);
        };
        state.menus.push({ name: '크림 버섯 리소토 스페셜 곱빼기 세트', cat: '양식' });
        state.history = [{ name: '돈카츠', date: ago(1) }, { name: '짬뽕', date: ago(2) }];
        render();
      });
      await page.click('#spin');
      await waitForResult(page);

      const result = await page.evaluate(() => ({
        pageWidth: document.documentElement.scrollWidth,
        overflowing: [...document.querySelectorAll('main *')]
          .filter((e) => !e.closest('svg') && !e.classList.contains('sr'))
          .filter((e) => {
            const offScreen = e.getBoundingClientRect().right > innerWidth + 1;
            // 회전하는 SVG는 모서리가 삐져나오도록 두고 .play에서 자른다. 그래서 SVG를 감싼 요소는 제외한다.
            const cut = !e.querySelector('#wheel') && e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1;
            return offScreen || cut;
          })
          .map((e) => `${e.tagName.toLowerCase()}#${e.id}.${e.className}`),
      }));
      assert.equal(result.pageWidth, width);
      assert.deepEqual(result.overflowing, []);
      assert.deepEqual(errors, []);
    });
  }
}
