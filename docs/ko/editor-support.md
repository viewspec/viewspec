# 에디터 지원

모든 에디터가 language server 하나를 함께 쓰므로, 어느 에디터에서든 `.vl`과 `.vsp`를 쓸 때 받는 도움이 같습니다.

- 다음에 쓸 수 있는 항목을 설명과 함께 자동완성
- 입력하는 동안 오류를 표시하고, 고치는 방법을 아는 오류는 수정 제안
- 커서가 있는 단어 설명
- 포맷
- 빈 파일에서 템플릿 제안, `.vsp`가 없는 `.vl`에서 `.vsp` 초안 생성

## 에디터 설정

| 에디터 | 설치할 것 | 안내 |
| --- | --- | --- |
| VS Code | 확장 | [editors/vscode](../../editors/vscode/README.md) |
| Neovim 0.11 이상 | [`viewspec` 명령](#viewspec-명령)과 확장 | [editors/neovim](../../editors/neovim/README.md) |
| Zed | `viewspec` 명령과 확장 | [editors/zed](../../editors/zed/README.md) |
| language server client가 있는 다른 에디터 | `viewspec` 명령 | [다른 에디터](#다른-에디터) |

와이어프레임을 에디터 옆에 띄우려면 `viewspec preview <파일>.vl`을 실행합니다.

## `viewspec` 명령

이 명령은 `@viewspec/cli`에 들어 있고, Node.js 22 이상이 필요합니다.

```bash
npm install --global @viewspec/cli
```

clone한 저장소의 버전을 쓰려면 `pnpm install`과 `pnpm build`를 실행한 뒤 `packages/cli`에서 `npm link`를 실행합니다.

에디터가 새 문법을 오류로 표시하면 명령이 오래된 것일 수 있습니다. `viewspec --version`을 [최신 릴리스](https://github.com/viewspec/viewspec/releases/latest)와 비교하고, `npm install --global @viewspec/cli@latest`로 업데이트합니다. 버전 대신 사용법을 출력하는 명령도 오래된 것입니다.

## 다른 에디터

[`viewspec` 명령](#viewspec-명령)을 설치하고 다음 값으로 서버를 등록합니다.

| 설정 | 값 |
| --- | --- |
| 명령 | `viewspec lsp` |
| 통신 방식 | 표준 입출력 |
| Language id | `.vl`은 `viewlayout`, `.vsp`는 `viewspec` |

구문 강조에는 에디터가 지원하는 쪽을 씁니다. TextMate grammar는 `grammars/textmate`에, Tree-sitter grammar는 `grammars/tree-sitter-viewlayout`과 `grammars/tree-sitter-viewspec`에 있습니다.

WebStorm을 비롯한 JetBrains IDE용 플러그인은 아직 없습니다.

## 폴더별 역할

| 폴더 | 내용 |
| --- | --- |
| `packages/language-server` | 맨 위 목록의 기능 전부 |
| `grammars/` | 구문 강조. TextMate grammar와 형식별 Tree-sitter grammar |
| `editors/` | 에디터와 위 두 가지를 잇는 설정 |

언어에 새 단어를 넣을 때는 `@viewspec/core`에만 추가하면 서버를 통해 모든 에디터에 반영됩니다. 에디터 폴더에 복사해 둔 것은 TextMate grammar, 구문 강조 query, 다음 줄을 들여 쓰는 줄의 이름뿐이고, 원본과 달라지면 테스트가 실패합니다.
