// 빌드 검사: index.html 하나로 완결되고, 브라우저에서 오류 없이 열리는지 확인한다.
import { readFile } from 'node:fs/promises';
import { APP_URL, launch, openApp } from './browser.js';

const LOADED_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const NAMESPACE_HOSTS = ['www.w3.org']; // SVG 이름공간. 실제로 접속하지 않는다.

const problems = [];
const source = await readFile(new URL(APP_URL), 'utf8');

// 1. 소스에 적힌 외부 주소
for (const [url, host] of source.matchAll(/(?:https?:)?\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)[^\s"'`)<]*/gi)) {
  if (![...LOADED_HOSTS, ...NAMESPACE_HOSTS].includes(host.toLowerCase())) {
    problems.push(`허용하지 않은 외부 주소: ${url}`);
  }
}

const browser = await launch();
try {
  const { page, errors, requests } = await openApp(browser);

  // 2. 다른 로컬 파일 참조
  const references = await page.evaluate(() => {
    const attributes = [...document.querySelectorAll('[src], link[href]')]
      .map((e) => e.getAttribute('src') ?? e.getAttribute('href'));
    const styles = [...document.querySelectorAll('style')].map((e) => e.textContent).join('\n');
    const inCss = [...styles.matchAll(/(?:@import\s+(?:url\()?|url\()\s*["']?([^"')\s;]+)/g)].map((m) => m[1]);
    return [...attributes, ...inCss];
  });
  for (const ref of references) {
    if (!/^(https?:|data:|#)/.test(ref)) problems.push(`다른 파일 참조: ${ref}`);
  }

  // 3. 열 때 실제로 보낸 요청
  for (const url of requests) {
    const allowed = url === APP_URL || url.startsWith('data:') || LOADED_HOSTS.includes(new URL(url).host);
    if (!allowed) problems.push(`허용하지 않은 요청: ${url}`);
  }

  // 4. 오류 없이 룰렛이 그려지는지
  for (const error of errors) problems.push(`브라우저 오류: ${error}`);
  const slices = await page.$$eval('#wheel .slice', (all) => all.length);
  if (!slices) problems.push('룰렛 칸이 그려지지 않았습니다.');

  if (!problems.length) console.log(`빌드 검사 통과: 파일 하나로 완결, 룰렛 ${slices}칸, 오류 없음`);
} finally {
  await browser.close();
}

if (problems.length) {
  console.error('빌드 검사 실패');
  for (const problem of new Set(problems)) console.error(`- ${problem}`);
  process.exitCode = 1;
}
