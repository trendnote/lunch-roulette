# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 개요

점심 메뉴를 정해주는 "랜덤 식단 룰렛". 앱은 `index.html` 하나(HTML, CSS, JS 포함)이고, 서버나 설치 없이 더블클릭(`open index.html`)으로 열린다. `package.json`과 나머지 파일은 모두 검증 도구다. 화면 문구, 주석, 테스트 이름, 커밋 메시지는 한국어로 쓴다.

기능 명세와 이번 범위에서 뺀 것은 `PLAN.md`에 있다. 단, "검증" 절은 Node 도입 전에 쓴 것이라 지금과 다르다. 검증은 아래 명령을 따른다.

## 명령

Node 24.8 이상과 설치된 Google Chrome이 필요하다(puppeteer-core가 Chrome을 내려받지 않고 설치본을 쓴다).

```bash
npm install
npm run lint      # eslint + html-validate
npm run build     # 산출물 없음. 파일 하나로 완결되고 오류 없이 열리는지 검사
npm test          # headless Chrome 테스트
npm run verify    # 위 셋을 순서대로 (약 10초)

node --test tests/logic.test.js                                      # 파일 하나
node --test --test-name-pattern="targetRotation" tests/logic.test.js # 테스트 하나
```

`.claude/settings.json`의 훅이 Claude의 `git commit` 직전에 린트, 빌드, 테스트를 돌리고 실패하면 커밋을 막는다. 터미널에서 직접 하는 커밋에는 적용되지 않는다.

코드 리뷰는 `project-code-review` 스킬 또는 `code-reviewer` 서브에이전트를 쓴다. 앱의 점검 항목은 스킬에 정리되어 있다.

## 구조

`index.html`의 `<script>`는 주석으로 구역이 나뉜다: 설정 → 계산(순수 함수) → 상태와 저장 → 화면 → 동작 → 시작.

**상태 흐름**: 저장되는 상태는 `state` 하나다. 바꿀 때는 `update((s) => ...)`를 쓰며, 이 함수가 변경, `localStorage` 저장, `render()`를 차례로 한다. `render()`는 매번 전체를 다시 그린다. `pick`(아직 확정하지 않은 결과), `spinning`, `rotation`, `wheelItems`는 저장하지 않는 화면용 변수다. 상태 구조를 바꾸면 `defaultState`와 `cleanState`를 함께 고쳐 이전에 저장된 데이터도 열리게 한다.

**룰렛과 결과의 일치**: 가장 중요한 불변 조건이다. 젓가락(12시 방향)이 가리키는 칸, 강조된 칸, 식권의 메뉴가 항상 같아야 한다. `spin`은 당첨 칸을 먼저 뽑고 `targetRotation`으로 회전각을 계산한다. 이후 후보가 바뀌면 `renderWheel`이 식권의 메뉴를 다시 젓가락 아래로 돌려놓는다. 칸 순서는 `candidates`가 아니라 `spread`를 거친 `wheelItems` 기준이다.

**도는 동안**: `setLocked`가 `ticket`, `options`, `manage`, `toast`를 `inert`로 잠근다. 새 조작은 이 영역 안에 두거나 잠금 목록에 추가한다. 이때 다른 탭이 저장하면 `syncLater`로 미뤘다가 끝난 뒤 반영한다.

**여러 탭과 자정**: 저장은 상태 전체를 덮어쓰므로, `refresh`가 `storage`와 `visibilitychange` 이벤트에서 최신 내용을 읽어 다른 탭의 변경을 지키고, 날짜가 바뀌면 화면을 갱신한다.

**포커스**: 목록을 통째로 다시 그리므로 `replaceList`가 삭제 버튼의 `aria-label`로 포커스를 복원한다. `showToast`의 되돌리기 함수는 포커스를 받을 요소를 돌려줘야 한다.

## 제약

- 외부 주소는 Google Fonts만 허용한다. 다른 로컬 파일을 참조하면 빌드 검사가 실패한다.
- `<script>`에 속성(`type="module"` 등)을 붙이거나 코드를 IIFE로 감싸지 않는다. ESLint 설정은 속성 없는 `<script>`만 찾아 검사하고, 테스트는 `page.evaluate`에서 `state`, `pick`, `render` 같은 전역 이름을 직접 쓴다.
- 앱 코드에서 `toISOString`(한국 오전에 날짜가 하루 밀림)과 `innerHTML` 계열은 린트가 막는다. `dateKey`, `daysBetween`, `textContent`, `el()`을 쓴다.
- 메뉴 이름은 `isSame`으로 비교한다. 띄어쓰기와 대소문자만 다르면 같은 메뉴다.

## 테스트

- 순수 함수도 Node가 아니라 Chrome에서 연 페이지 안에서 실행한다. 페이지는 `scripts/browser.js`의 `openApp`으로 연다. 호출마다 `localStorage`가 분리되고, 같은 `context`를 넘기면 탭을 하나 더 연다.
- `openApp`은 외부 접속을 막고, 시간대를 Asia/Seoul로 고정하고, "동작 줄이기"를 켜서 회전이 바로 끝난다. 실제 4초 회전은 `motion: true`로 확인한다.
- 테스트에서 앱의 전역 이름을 새로 쓰면 `eslint.config.js`의 `appGlobals`에 추가해야 린트를 통과한다.
- 룰렛 결과는 `tests/helpers.js`의 `addPointerProbe`, `readResult`, `assertResult`로 화면에 실제로 보이는 칸을 확인한다.
