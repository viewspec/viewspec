# MCP 통합 계획

ViewSpec은 코딩 에이전트가 `.vl`과 `.vsp` 파일을 임의의 텍스트 파싱이 아니라 구조화된 도구로 읽을 수 있도록 MCP 서버를 제공할 수 있습니다.

이 서버는 통합 표면이며, 런타임이나 코드 생성기가 아닙니다.

## 목표

- 에이전트가 ViewSpec 문서를 안정적으로 parse하고 validate할 수 있게 합니다.
- layout과 behavior 사이의 관계와 진단 정보를 구조화해서 반환합니다.
- 사람이 검토하기 위한 preview 생성을 보조 기능으로 제공합니다.
- 구현 프레임워크 선택은 MCP 서버 밖에 둡니다.

## 비목표

- 프레임워크를 자동 선택하지 않습니다.
- 기본 기능으로 React, Flutter, SwiftUI, Android, iOS, desktop, TUI 코드를 생성하지 않습니다.
- API client를 생성하지 않습니다.
- `.vl` 또는 `.vsp` 파일을 runtime으로 실행하지 않습니다.
- 생성된 artifact를 editable source로 취급하지 않습니다.

## 예정 패키지

예정 패키지는 다음과 같습니다.

```text
@viewspec/mcp-server
```

도구 계약이 예제와 에이전트 사용을 통해 검증되기 전까지 private으로 유지합니다.

## 후보 도구

```text
viewspec.parse_viewlayout
viewspec.parse_viewspec
viewspec.validate_document
viewspec.validate_pair
viewspec.format_document
viewspec.extract_agent_contract
viewspec.render_ascii_preview
viewspec.render_svg_preview
```

## 후보 리소스

```text
viewspec://language/viewlayout
viewspec://language/viewspec
viewspec://guides/agent
viewspec://examples/{exampleName}
```

## 에이전트 계약 출력

`viewspec.extract_agent_contract`는 다음을 반환해야 합니다.

- screen name,
- visible hierarchy,
- form과 field map,
- action map,
- resource dependency,
- state declaration,
- success outcome,
- exception outcome,
- persist request,
- invalidation request,
- transition,
- diagnostic,
- 구현 전 필요한 assumption.

## Preview 출력

ASCII와 SVG 도구는 파생 preview만 반환해야 합니다. 에이전트는 문서를 설명하거나 검토하기 위해 preview를 사용할 수 있지만, preview output을 source로 취급하면 안 됩니다.

## 구현 순서

1. `@viewspec/core`의 parser와 formatter 동작을 안정화합니다.
2. 실제 UI 구현 작업 기준으로 `.vl`과 `.vsp` 예제를 검증합니다.
3. 테스트와 함께 MCP schema를 정의합니다.
4. read-only parse와 validation 도구를 구현합니다.
5. formatting 도구를 추가합니다.
6. renderer package 구현 후 preview rendering 도구를 추가합니다.
