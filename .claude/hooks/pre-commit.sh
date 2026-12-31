#!/bin/bash
# Claude가 git commit을 실행하기 직전에 린트, 빌드, 테스트를 돌린다.
# 하나라도 실패하면 exit 2로 커밋을 막는다. (exit 1은 커밋을 막지 못한다.)

block() {
  echo "커밋을 막았습니다: $1" >&2
  exit 2
}

command=$(jq -er '.tool_input.command' 2>/dev/null) || block "훅 입력을 읽지 못했습니다."

# git commit일 때만 검사한다. "git add . && git commit", "git -C 폴더 commit"도 포함한다.
value="([^[:space:]\"']|\"[^\"]*\"|'[^']*')+"
before="(^|[;&|({\`]|(then|do|else|time|command|exec|env)[[:space:]])[[:space:]]*([A-Za-z_][A-Za-z0-9_]*=(${value})?[[:space:]]+)*"
options="([[:space:]]+(-[cC][[:space:]]+${value}|--?[A-Za-z][^[:space:]]*))*"
after="[[:space:]]+commit([[:space:];&|)}\`]|\$)"
grep -Eq "${before}git${options}${after}" <<<"$command" || exit 0

cd "$CLAUDE_PROJECT_DIR" || block "프로젝트 폴더를 찾지 못했습니다."
command -v npm >/dev/null || block "Node가 없습니다. brew install node를 먼저 실행하세요."
[ -d node_modules ] || block "검사 도구가 없습니다. npm install을 먼저 실행하세요."

for step in lint build test; do
  if ! output=$(npm run --silent "$step" 2>&1); then
    echo "$output" | tail -n 60 >&2
    block "npm run $step 실패. 위 내용을 고친 뒤 다시 커밋하세요."
  fi
done
exit 0
