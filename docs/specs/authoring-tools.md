# ViewSpec 작성 도구 스펙

## 목표

문법을 외우지 않은 개발자가 어떤 에디터에서든 `.vl`/`.vsp`를 올바르게 작성하고, 의도한 화면인지 바로 확인한다.

- 에디터가 다음에 쓸 수 있는 항목을 설명과 함께 제안한다.
- 틀린 곳은 이유와 고치는 방법을 함께 알려준다.
- 저장할 때마다 와이어프레임이 갱신된다.

## 범위

| 단위 | 책임 |
| --- | --- |
| `packages/core` | 언어 규칙(어휘, 속성, 파싱, 검사, 포맷, `.vsp` 초안). 다른 모든 도구가 이 규칙을 쓴다 |
| `packages/renderer-svg` | `.vl` → SVG 와이어프레임 |
| `packages/language-server` | 자동완성, 진단, 빠른 수정, hover, 포맷 |
| `packages/cli` | `viewspec check`, `format`, `preview`, `lsp`, `init` |
| `grammars/textmate` | VS Code와 TextMate 호환 에디터의 구문 강조 |
| `grammars/tree-sitter-viewlayout`, `grammars/tree-sitter-viewspec` | Zed, Neovim의 구문 강조. 함께 쓰는 코드와 테스트는 `grammars/tree-sitter-common`에 둔다 |
| `editors/vscode`, `editors/neovim`, `editors/zed` | 위 도구를 에디터에 연결하는 얇은 계층 |

VS Code 사용자는 확장만, 다른 에디터 사용자는 `@viewspec/cli`와 확장을 설치한다. 언어 규칙은 `core`에만 두고 에디터 계층에는 두지 않는다.

## 완료 조건

| ID | 조건 | 확인 방법 |
| --- | --- | --- |
| A1 | shadcn/ui 공식 컴포넌트 66개와 홈 화면 카드 16개를 모두 `.vl`/`.vsp`로 작성한다 | 목록 파일과 실제 파일을 비교하는 테스트 |
| A2 | A1의 모든 파일이 `viewspec check`를 오류 없이 통과하고 포맷이 맞다 | `pnpm run check` |
| A3 | A1의 모든 `.vl`이 SVG로 렌더링되고 보이는 문구가 모두 들어 있다 | 렌더러 테스트, 브라우저 스크린샷 |
| A4 | 목록에 없는 요소, 속성, 값은 오류이고 비슷한 이름을 제안한다 | `core` 테스트 |
| A5 | `viewspec preview`는 저장 시 화면을 갱신하고, 문법 오류가 있으면 마지막 정상 화면과 오류를 함께 보여준다 | HTTP 테스트, 브라우저 확인 |
| A6 | LSP가 위치에 맞는 자동완성, 진단, 빠른 수정, hover, 포맷, `.vsp` 초안을 제공한다 | 프로토콜 테스트, Neovim 확인 |
| A7 | `viewspec init`이 템플릿과 `.vsp` 초안을 만들고 기존 파일을 덮어쓰지 않는다 | CLI 테스트 |
| A8 | 두 Tree-sitter 문법이 모든 예제를 오류 노드 없이 파싱한다 | 문법 테스트 |
| A9 | VS Code, Neovim, Zed 확장이 같은 LSP를 사용한다 | Neovim은 실제 실행, 나머지는 빌드와 가능한 범위의 실행 |
| A10 | `hard-review`에서 고쳐야 할 지적이 남지 않는다 | 리뷰 보고서 |
| A11 | `.vsp`를 문장형 문법으로 바꾸고 모든 예제가 새 문법으로 `check`, 미리보기, Tree-sitter, LSP 테스트를 통과한다 | `pnpm run check` |
| A12 | 옛 문법은 대신 쓸 표현을 알려 주는 오류가 된다 | `core` 테스트 |
| A13 | 문서에 특정 언어, 프레임워크, 입력 장치를 전제하는 표기가 없다 | ADR-032, Haiku가 다른 예제를 읽는 시험 |
| A14 | 강조, 들여쓰기, 줄바꿈 규칙이 문서와 도구에서 같다 | 문법, 에디터, 포맷 테스트 |
| A15 | 고정, 스크롤, 줄 수, 말줄임을 속성 하나로 적는다. 예시 10개가 경고 없이 `check`를 통과하고 와이어프레임에 그 위치가 보인다 | `core`와 렌더러 테스트, 와이어프레임 확인 |
| A16 | Neovim에서 새 표현이 강조되고 자동완성된다. 기본 테마에서도 요소와 값에 색이 있다 | 실제 Neovim 테스트 |

## 제외

- WebStorm 플러그인: 유료 IDE용 별도 플러그인이 필요하다. 범용 LSP 클라이언트로는 연결할 수 있다.
- VS Code 안의 미리보기 패널: 같은 렌더러로 나중에 붙인다.
- `.vsp` 관계도, ASCII 렌더링, MCP 서버.
- shadcn/ui 블록 27개.
- 문법을 모르는 사람의 사용성 테스트: 출시 후 사람이 확인한다.

## 브랜치 순서

| 순서 | 브랜치 | 내용 | 조건 |
| --- | --- | --- | --- |
| 1 | `fix/cli-unmatched-files` | 없는 파일을 통과시키던 `check`/`format` 수정 | - |
| 2 | `feat/authoring-tools` | VS Code 확장 첫 버전 | - |
| 3 | `feat/authoring-tools-vocabulary` | 어휘, 속성 검사, 쌍 검사 | A4 |
| 4 | `feat/authoring-tools-examples` | shadcn/ui 예시 | A1, A2 |
| 5 | `feat/authoring-tools-preview` | SVG 렌더러, `preview` | A3, A5 |
| 6 | `feat/authoring-tools-lsp` | LSP, `lsp`, `init` | A6, A7 |
| 7 | `feat/authoring-tools-editors` | 폴더 정리, Tree-sitter, 에디터 3종 | A8, A9 |
| 8 | `feat/authoring-tools-sentences` | 문장형 `.vsp`, `List` 이름, 경고 | A11~A14 |
| 9 | `feat/scroll-and-pinning` | 고정과 스크롤 표현, 예시 10개 | A15, A16 |

A10은 모든 브랜치에 적용한다.

## 테스트 경계

공개 인터페이스에서 확인한다(글자 폭 추정만 내부 함수로 확인한다): `core`의 내보낸 함수, `renderWireframe`, LSP는 stdio 프로토콜, CLI는 빌드된 실행 파일, 문법은 `tree-sitter` CLI.
