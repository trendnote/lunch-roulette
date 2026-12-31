// 화면과 무관한 계산 함수
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { launch, openApp } from '../scripts/browser.js';

let browser, page;
before(async () => {
  browser = await launch();
  ({ page } = await openApp(browser));
});
after(() => browser?.close());

test('daysBetween: 연도와 윤년 경계를 넘는다', async () => {
  const days = (from, to) => page.evaluate((a, b) => daysBetween(a, b), from, to);
  assert.equal(await days('2026-12-31', '2027-01-01'), 1);
  assert.equal(await days('2028-02-28', '2028-03-01'), 2);
});

test('dateKey: 한국 시간 새벽에도 날짜가 밀리지 않는다', async () => {
  assert.equal(await page.evaluate(() => dateKey(new Date(2027, 0, 1, 0, 5))), '2027-01-01');
});

test('candidates: 제외 기간과 카테고리 필터', async (t) => {
  const base = {
    menus: [{ name: 'A', cat: '한식' }, { name: 'B', cat: '일식' }],
    filters: ['한식', '일식', '양식', '중식', '기타'],
    skipOn: true, skipDays: 3,
    history: [{ name: 'A', date: '2026-12-30' }],
  };
  const names = (change, today) =>
    page.evaluate((s, d) => candidates(s, d).map((m) => m.name).join(''), { ...base, ...change }, today);

  await t.test('먹은 날부터 3일째까지 빠진다', async () => {
    assert.equal(await names({}, '2026-12-30'), 'B');
    assert.equal(await names({}, '2027-01-02'), 'B');
  });
  await t.test('4일째에 돌아온다', async () => assert.equal(await names({}, '2027-01-03'), 'AB'));
  await t.test('7일 설정의 경계', async () => {
    assert.equal(await names({ skipDays: 7 }, '2027-01-06'), 'B');
    assert.equal(await names({ skipDays: 7 }, '2027-01-07'), 'AB');
  });
  await t.test('제외를 끄면 모두 나온다', async () => assert.equal(await names({ skipOn: false }, '2026-12-30'), 'AB'));
  await t.test('띄어쓰기와 대소문자만 다르면 같은 메뉴로 본다', async () => {
    const menus = [{ name: '김치 찌개', cat: '한식' }, { name: 'bbq 치킨', cat: '기타' }];
    const history = [{ name: '김치찌개', date: '2026-12-30' }, { name: 'BBQ치킨', date: '2026-12-30' }];
    assert.equal(await names({ menus, history }, '2026-12-31'), '');
  });
  await t.test('필터와 제외를 함께 적용한다', async () => {
    assert.equal(await names({ filters: ['한식'] }, '2026-12-31'), '');
    assert.equal(await names({ filters: ['일식'] }, '2026-12-31'), 'B');
  });
});

test('targetRotation: 고른 칸이 항상 12시 방향에 온다', async () => {
  const wrong = await page.evaluate(() => {
    const failed = [];
    for (const count of [1, 2, 7, 20, 40]) {
      for (let k = 0; k < 500; k++) {
        const index = Math.floor(Math.random() * count);
        const start = Math.random() * 360;
        const offset = (Math.random() - 0.5) * 0.7;
        const got = indexAtPointer(targetRotation(index, count, start, offset), count);
        if (got !== index) failed.push({ count, index, start, offset, got });
      }
    }
    return failed;
  });
  assert.deepEqual(wrong, []);
});

test('parseNames: 쉼표로 나누고 중복, 빈 값, 긴 이름을 거른다', async () => {
  const long = '가'.repeat(21);
  const result = await page.evaluate(
    (text) => parseNames(text, ['김치찌개']), ` 김밥, 김치 찌개,,떡볶이 ,김밥, ${long}`);
  assert.deepEqual(result, { added: ['김밥', '떡볶이'], duplicated: ['김치 찌개', '김밥'], tooLong: [long] });
});

test('cleanState: 깨진 데이터가 있어도 쓸 수 있는 상태를 돌려준다', async () => {
  const broken = [
    null, 5, { menus: 'x' },
    { menus: [null, { name: 1 }], filters: [9], history: [{ date: 3 }], skipDays: 99 },
  ];
  for (const raw of broken) {
    const s = await page.evaluate((r) => cleanState(r), raw);
    assert.ok(Array.isArray(s.menus) && Array.isArray(s.filters) && Array.isArray(s.history), JSON.stringify(raw));
    assert.ok([3, 5, 7].includes(s.skipDays), JSON.stringify(raw));
  }
});
