// 빌드 검사와 테스트가 함께 쓰는 Chrome 실행 도구. 컴퓨터에 설치된 Chrome을 사용한다.
import puppeteer from 'puppeteer-core';

export const APP_URL = new URL('../index.html', import.meta.url).href;

export function launch() {
  return puppeteer.launch({
    channel: 'chrome',
    headless: true,
    // 외부 접속을 막아 인터넷 상태와 관계없이 같은 결과가 나오게 한다.
    args: ['--host-resolver-rules=MAP * ~NOTFOUND'],
  });
}

// 매번 새 컨텍스트로 열어 localStorage가 섞이지 않게 한다. 같은 context를 넘기면 탭을 하나 더 연다.
// init은 앱이 시작되기 전에 페이지에서 실행할 함수다.
export async function openApp(browser, options = {}) {
  const { width = 1280, height = 900, dark = false, motion = false, init } = options;
  const context = options.context ?? await browser.createBrowserContext();
  const page = await context.newPage();
  const errors = [];
  const requests = [];

  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    // 막아 둔 글꼴 요청의 실패는 오류로 세지 않는다.
    if (m.type() === 'error' && !m.text().includes('ERR_NAME_NOT_RESOLVED')) errors.push(m.text());
  });
  page.on('request', (r) => requests.push(r.url()));

  await page.setViewport({ width, height });
  await page.emulateTimezone('Asia/Seoul');
  await page.emulateMediaFeatures([
    { name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' },
    { name: 'prefers-reduced-motion', value: motion ? 'no-preference' : 'reduce' },
  ]);
  if (init) await page.evaluateOnNewDocument(init);
  await page.goto(APP_URL, { waitUntil: 'load' });
  return { page, context, errors, requests };
}
