# ViewSpec 기여 가이드

ViewSpec은 무료 오픈소스 UI 문서화 언어입니다. 기여는 환영하지만, 핵심 목표는 유지되어야 합니다. ViewSpec은 UI 의도를 설명하는 언어이지, 특정 프레임워크나 실행 런타임이 아닙니다.

## 시작하기 전에

- [README.md](../README.md), [DECISIONS.md](../../../DECISIONS.md), `docs/ko/`의 관련 문서를 읽어주세요.
- 언어 문법 변경은 먼저 이슈로 논의해주세요. 문법 결정은 `DECISIONS.md`에 남겨야 합니다.
- 구현 변경은 패키지 경계를 지켜주세요.
  - `packages/core`: parsing, formatting
  - `packages/cli`: command-line tools
  - `packages/renderer-*`: derived preview output
  - `grammars/*`: syntax highlighting
  - `editors/*`: editor extensions, without language rules of their own

## 개발

```bash
pnpm install
pnpm run check
```

작업 중에는 필요한 명령을 좁혀 실행할 수 있습니다.

```bash
pnpm run format:code
pnpm run test
pnpm run check:dsl
```

## Pull request

PR에는 다음 내용이 포함되어야 합니다.

- 사용자 또는 maintainer 관점의 변경 설명
- parser, formatter, CLI, syntax, renderer 동작에 대한 테스트
- 언어 동작이 바뀌면 예제 업데이트
- 지속적인 기술 결정이 있으면 [DECISIONS.md](../../../DECISIONS.md)에 ADR 추가

## AI 보조 기여

AI 보조 기여는 [ai-contribution-policy.md](ai-contribution-policy.md)의 규칙을 지킬 때만 허용합니다.

요약:

- 의미 있는 AI 사용은 PR에 공개합니다.
- 제출한 변경을 직접 검토하고 이해해야 합니다.
- 대량 생성 rewrite는 제출하지 않습니다.
- 라이선스를 확인할 수 없는 코드, 문서, 예제를 제출하지 않습니다.

관리자는 공개되지 않았거나 검토하기 어렵거나 프로젝트 방향과 맞지 않는 AI 생성 기여를 닫을 수 있습니다.
