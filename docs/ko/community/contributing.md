# ViewSpec 기여 가이드

[English](../../../CONTRIBUTING.md)

ViewSpec은 UI 의도를 글로 적는 언어입니다. 두 언어인 ViewLayout(`.vl`)과 ViewSpec(`.vsp`)이 특정 플랫폼, 프레임워크, UI 라이브러리에 묶이지 않게 하는 기여라면 환영합니다.

이슈와 PR은 영어로도 한국어로도 쓸 수 있습니다. 참여하는 모든 사람은 [행동 강령](code-of-conduct.md)을 지킵니다.

## 할 일 찾기

다음은 이슈 없이 바로 시작해도 됩니다.

- **문서를 고치거나 번역하기.** 틀렸거나 따라 하기 어려운 곳을 고칩니다.
- **예시 더하기.** [examples/](../../../examples)에 아직 없는 화면을 적습니다.
- **표현하지 못한 UI 알리기.** [이슈 양식](https://github.com/viewspec/viewspec/issues/new/choose)으로 알려 주세요. 언어로 표현할 수 없는 UI는 꼭 알아야 할 빈틈입니다.

[good first issue](https://github.com/viewspec/viewspec/labels/good%20first%20issue)나 [help wanted](https://github.com/viewspec/viewspec/labels/help%20wanted) 라벨이 붙은 이슈를 맡아도 됩니다. 작업을 시작했다고 댓글을 남겨 주세요.

요소, 속성, 키워드를 새로 만들거나 의존성을 더하려면 코드를 쓰기 전에 이슈부터 열어 주세요.

## 준비

Node.js 24 이상(22.x는 22.13 이상), [pnpm](https://pnpm.io/installation) 11, 그리고 문법 테스트가 쓰는 C 컴파일러가 필요합니다. [저장소를 fork](https://github.com/viewspec/viewspec/fork)한 뒤 실행합니다.

```bash
git clone https://github.com/<your-name>/viewspec.git
cd viewspec
pnpm install
pnpm run check
```

`pnpm run check`는 CI와 같은 검사를 합니다. 포맷, lint, 타입, 테스트, 예시를 확인합니다. Neovim 0.11 이상이 없으면 Neovim 테스트는 건너뛰고, CI에서는 실행합니다.

## 저장소 지도

| 폴더 | 내용 |
| --- | --- |
| `packages/core` | 파서, 검사, 포매터. 모든 요소, 속성, 키워드는 `src/language.ts`에 있습니다 |
| `packages/language-server` | 에디터의 자동완성, hover, 오류 표시, 수정 제안 |
| `packages/renderer-svg` | 와이어프레임 |
| `packages/cli` | `viewspec` 명령 |
| `grammars/` | TextMate와 Tree-sitter 구문 강조 |
| `editors/` | VS Code, Zed, Neovim 확장. 언어 규칙은 여기에 두지 않습니다 |
| `docs/`, `docs/ko/` | 영어와 한국어 명세, 가이드 |
| `examples/` | 테스트가 검사하는 `.vl`, `.vsp` 파일 |
| `skills/viewspec/` | 코딩 에이전트가 파일을 작성할 때 읽는 스킬 |
| [`DECISIONS.md`](../../../DECISIONS.md)(영어) | 지금 모습이 된 이유 |

## 바꾸기

fork에서 브랜치를 만듭니다.

```bash
git switch -c fix/table-caption
```

### 문서

- 영어 파일과 `docs/ko/`의 한국어 파일을 함께 고칩니다. 한쪽 언어만 쓸 수 있다면 PR에 적어 주세요.
- `skills/viewspec/references/`에는 두 명세의 사본이 있습니다. `docs/viewlayout-spec.md`나 `docs/viewspec-spec.md`를 고치면 사본도 똑같이 고칩니다.
- README의 와이어프레임은 README의 `vl` 블록으로 그립니다. 블록을 바꿨다면 다시 그립니다.

  ```bash
  pnpm build
  pnpm exec vitest run packages/renderer-svg/src/readme.test.ts --update
  ```

- 테스트가 명세의 표와 Markdown의 상대 링크를 읽으므로, 문서만 고쳐도 `pnpm run test`를 실행합니다.

### 예시

1. `examples/` 아래에 폴더를 만들고 `.vl` 파일과 짝이 되는 `.vsp`를 넣습니다. `examples/patterns`와 `examples/shadcn`은 목록이 정해진 모음입니다.
2. 와이어프레임을 확인합니다.

   ```bash
   pnpm build
   node packages/cli/dist/index.js preview examples/<name>/<name>.vl
   ```

3. 포맷하고 검사합니다.

   ```bash
   pnpm run format:dsl
   pnpm run check:dsl
   ```

### 언어

이슈에서 방향이 정해진 뒤에 작업합니다. 새 단어에는 다음이 모두 필요합니다.

1. `packages/core/src/language.ts`와 파서, 그리고 테스트
2. `docs/`와 `docs/ko/`의 명세, `skills/`의 사본
3. `grammars/textmate`와 `grammars/tree-sitter-*`의 구문 강조. `grammar.js`를 바꾼 뒤에는 `pnpm --dir grammars/tree-sitter-common run generate`를 실행합니다. 그다음 바뀐 파일을 에디터의 사본(`editors/vscode/syntaxes`, `editors/neovim/queries`, `editors/zed/languages`)에도 복사합니다. 아래에 들여 쓴 줄이 오는 단어라면 들여쓰기 규칙에도 넣습니다: `editors/vscode/language-configuration.json`, `editors/neovim/ftplugin/*.lua`, `editors/zed/languages/*/config.toml`
4. 예시
5. [DECISIONS.md](../../../DECISIONS.md)의 결정 기록

언어, 명세, 문법이 서로 맞지 않으면 테스트가 실패합니다.

### 코드와 에디터

테스트는 코드 옆의 `*.test.ts`에 둡니다. 패키지 하나의 테스트만 실행할 수 있습니다.

```bash
pnpm build
pnpm exec vitest run packages/core
```

패키지는 다른 패키지의 빌드 결과를 읽으므로, 고친 뒤에는 다시 빌드합니다. `pnpm run test`는 빌드하고 모든 테스트를 실행합니다.

에디터는 [VS Code 확장 빌드 방법](../../../editors/vscode/README.md#build-it-yourself)과 [Zed 확장 설치 방법](../../../editors/zed/README.md)을 보세요. Neovim 테스트는 다음과 같이 실행합니다.

```bash
pnpm exec vitest run editors/neovim
```

## PR 보내기

```bash
pnpm run format:code
pnpm run check
git add --all
git commit -m "fix(core): keep the caption of a table"
git push -u origin fix/table-caption
```

`main`을 대상으로 PR을 열고 템플릿을 채웁니다.

- PR 하나에는 목적 하나만 담습니다. 포맷이나 리팩터링을 동작 변경과 섞지 않습니다.
- 커밋 제목은 `fix(core): report a duplicate field`처럼 [Conventional Commits](https://www.conventionalcommits.org/) 형식으로 씁니다.
- 동작이 바뀌면 테스트가 필요합니다. 오래 이어질 기술 결정은 [DECISIONS.md](../../../DECISIONS.md)에 남깁니다.

## PR을 보낸 뒤

1. CI가 `pnpm run check`를 실행합니다. 외부 기여자의 PR에서는 실행할 때마다 관리자의 승인이 필요합니다.
2. 관리자가 검토하고 수정을 요청할 수 있습니다. 같은 브랜치에 커밋을 더 올리면 됩니다. force push는 필요 없습니다.
3. 관리자가 병합하면 이후 릴리스에 포함됩니다.

누가 결정하는지는 [거버넌스](governance.md), 버전 번호를 매기는 방법은 [릴리스 문서](../release/release.md)에 있습니다.

## AI 보조 기여

[AI 기여 정책](ai-contribution-policy.md)을 지키면 허용합니다. 요약하면 다음과 같습니다.

- AI의 도움을 받은 부분을 PR에 적습니다.
- 모든 변경을 직접 검토하고 이해합니다.
- AI로 한꺼번에 다시 쓴 결과물이나, 라이선스상 가져올 수 없는 출처에서 베낀 내용은 보내지 않습니다.

정책을 따르지 않은 기여는 관리자가 닫을 수 있습니다.

## 도움받기

질문, 아이디어, 버그를 어디에 올릴지는 [지원 문서](support.md)를 참고하세요. 취약점은 이슈나 Discussions로 알리지 말고 [보안 정책](security.md)을 따라 주세요.

## 라이선스

기여한 내용을 [MIT 라이선스](../../../LICENSE)로 공개하는 데 동의하는 것으로 봅니다.
