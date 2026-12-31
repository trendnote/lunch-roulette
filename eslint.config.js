import js from '@eslint/js';
import globals from 'globals';

// index.html의 <script> 내용만 꺼내 검사한다. 앞부분을 공백으로 채워 줄과 칸 번호를 원본과 맞춘다.
const inlineScripts = {
  meta: { name: 'inline-scripts', version: '1.0.0' },
  preprocess: (text) => [...text.matchAll(/(<script>)([\s\S]*?)<\/script>/g)].map((m) =>
    text.slice(0, m.index + m[1].length).replace(/[^\n]/g, ' ') + m[2]),
  postprocess: (messages) => messages.flat(),
};

// 테스트가 page.evaluate 안에서 쓰는 index.html의 전역 이름
const appGlobals = [
  '$', 'CATS', 'STORAGE_KEY', 'candidates', 'cleanState', 'dateKey', 'daysBetween', 'defaultState',
  'indexAtPointer', 'parseNames', 'pick', 'render', 'saveState', 'sliceUnderPointer', 'spinning',
  'state', 'targetRotation', 'todayKey', 'wheelItems',
];

export default [
  { ignores: ['node_modules/'] },
  js.configs.recommended,
  {
    rules: {
      eqeqeq: 'error',
      'no-var': 'error',
      'prefer-const': 'error',
    },
  },
  {
    files: ['**/*.html'],
    processor: inlineScripts,
    languageOptions: { sourceType: 'script', globals: globals.browser },
    rules: {
      'prefer-const': 'off', // 테스트가 state를 바꿔 끼울 수 있게 let으로 둔다.
      'no-unused-vars': ['error', { varsIgnorePattern: '^indexAtPointer$' }], // 테스트에서만 쓰는 함수
      'no-restricted-properties': ['error',
        { property: 'toISOString', message: 'UTC 기준이라 한국 오전에 날짜가 하루 밀립니다. dateKey()를 쓰세요.' },
        { property: 'innerHTML', message: '사용자 입력이 HTML로 실행될 수 있습니다. textContent를 쓰세요.' },
        { property: 'outerHTML', message: '사용자 입력이 HTML로 실행될 수 있습니다. textContent를 쓰세요.' },
        { property: 'insertAdjacentHTML', message: '사용자 입력이 HTML로 실행될 수 있습니다. textContent를 쓰세요.' },
      ],
    },
  },
  {
    files: ['*.js', 'scripts/**/*.js', 'tests/**/*.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['scripts/**/*.js', 'tests/**/*.js'],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...Object.fromEntries(appGlobals.map((name) => [name, 'writable'])),
      },
    },
  },
];
