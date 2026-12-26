# ViewSpec 기여 가이드

ViewSpec은 무료 오픈소스 UI 문서화 언어입니다. 기여는 환영하지만, 핵심 목표는 유지되어야 합니다. ViewSpec은 UI 의도를 설명하는 언어이지, 특정 프레임워크나 실행 런타임이 아닙니다.

참여하는 모든 사람은 [행동 강령](code-of-conduct.md)을 지킵니다.

## 도울 수 있는 일

- 오류나 표현할 수 없었던 UI를 [이슈 양식](https://github.com/viewspec/viewspec/issues/new/choose)으로 알려 주세요. 언어로 표현할 수 없는 UI는 알려 줄 가치가 있는 빈틈입니다.
- [good first issue](https://github.com/viewspec/viewspec/labels/good%20first%20issue)나 [help wanted](https://github.com/viewspec/viewspec/labels/help%20wanted) 라벨이 붙은 이슈를 고르고, 작업 중이라고 댓글을 남겨 주세요.
- 문서를 고치거나 번역해 주세요. 영어 문서에는 `docs/ko/`에 한국어판이 있습니다. 한쪽만 쓸 수 있다면 PR에 적어 주세요.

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

Node.js 22 이상과 pnpm 11이 필요합니다. [저장소를 fork](https://github.com/viewspec/viewspec/fork)한 뒤 실행합니다.

```bash
git clone https://github.com/<your-name>/viewspec.git
cd viewspec
pnpm install
pnpm run check
```

`check`는 CI가 실행하는 검사를 모두 실행합니다. Neovim 0.11 이상이 없으면 Neovim 테스트는 건너뛰며, CI에서는 실행됩니다.

작업 중에는 필요한 명령을 좁혀 실행할 수 있습니다.

```bash
pnpm run format:code
pnpm run test
pnpm run check:dsl
```

### 언어를 바꿀 때

모든 요소, 속성, 키워드는 `packages/core/src/language.ts`에 정의합니다. 새 단어에는 다음도 필요합니다.

- `docs/`와 `docs/ko/`의 명세
- `grammars/textmate`와 `grammars/tree-sitter-*`의 문법 강조. `grammar.js`를 바꾼 뒤에는 `pnpm --dir grammars/tree-sitter-common run generate`를 실행합니다.
- 예제와 결정 기록

서로 맞지 않으면 테스트가 실패합니다.

## Pull request

1. `fix/table-caption`처럼 브랜치를 만듭니다.
2. PR 하나에는 목적을 하나만 담고, 포맷이나 리팩터링을 동작 변경과 섞지 않습니다.
3. 커밋 제목은 `fix(core): report a duplicate field`처럼 [Conventional Commits](https://www.conventionalcommits.org/) 형식으로 씁니다.
4. PR 템플릿을 채웁니다. CI를 통과해야 병합할 수 있습니다.

PR에는 다음 내용이 포함되어야 합니다.

- 사용자 또는 maintainer 관점의 변경 설명
- parser, formatter, CLI, syntax, renderer 동작에 대한 테스트
- 언어 동작이 바뀌면 예제 업데이트
- 지속적인 기술 결정이 있으면 [DECISIONS.md](../../../DECISIONS.md)에 ADR 추가

모든 PR은 maintainer가 검토합니다. 누가 결정하는지는 [거버넌스](governance.md)에 있습니다.

## 라이선스

기여한 내용은 이 프로젝트의 [MIT 라이선스](../../../LICENSE)로 공개하는 데 동의하는 것으로 봅니다.

## AI 보조 기여

AI 보조 기여는 [ai-contribution-policy.md](ai-contribution-policy.md)의 규칙을 지킬 때만 허용합니다.

요약:

- 의미 있는 AI 사용은 PR에 공개합니다.
- 제출한 변경을 직접 검토하고 이해해야 합니다.
- 대량 생성 rewrite는 제출하지 않습니다.
- 라이선스를 확인할 수 없는 코드, 문서, 예제를 제출하지 않습니다.

관리자는 공개되지 않았거나 검토하기 어렵거나 프로젝트 방향과 맞지 않는 AI 생성 기여를 닫을 수 있습니다.
