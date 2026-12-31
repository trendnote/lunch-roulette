// 여러 테스트가 함께 쓰는 도구
import assert from 'node:assert/strict';

// 젓가락 끝(viewBox 기준 200, 29)에 실제로 놓인 칸을 화면 좌표로 찾는다.
export function addPointerProbe(page) {
  return page.evaluate(() => {
    window.sliceUnderPointer = () => {
      $('plate').scrollIntoView({ block: 'center' });
      const box = $('plate').getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height * 29 / 400;
      return document.elementsFromPoint(x, y).map((e) => e.closest('.slice')).find(Boolean);
    };
  });
}

export function waitForResult(page) {
  return page.waitForFunction(() => !spinning, { timeout: 10000 });
}

export const readResult = (page) => page.evaluate(() => {
  const slice = sliceUnderPointer();
  return {
    underPointer: slice?.querySelector('text').textContent,
    highlighted: slice?.classList.contains('win'),
    ticket: $('ticketName').textContent,
    pick: pick?.name,
    locked: $('manage').inert || $('options').inert || $('ticket').inert,
  };
});

export function assertResult(result) {
  assert.ok(result.pick);
  assert.deepEqual(result, {
    underPointer: result.pick, highlighted: true, ticket: result.pick, pick: result.pick, locked: false,
  });
}
