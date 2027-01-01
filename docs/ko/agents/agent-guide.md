# 에이전트 가이드

이 문서는 ViewLayout (`.vl`)과 ViewSpec (`.vsp`) 파일을 UI 지시사항으로 받는 코딩 에이전트를 위한 가이드입니다.

ViewSpec은 자연어만으로 UI 구조를 설명하기 어렵기 때문에 존재합니다. 두 DSL은 에이전트가 구현 코드를 작성하기 전에 읽을 수 있는 작고 명확한 계약을 제공합니다.

파일을 직접 작성하려면 [ViewSpec 스킬](../../../skills/viewspec/SKILL.md)을 설치합니다.

## 계약

- `.vl`과 `.vsp` 파일이 source of truth입니다.
- ASCII와 SVG 출력은 사람이 검토하기 위한 preview이며 canonical source가 아닙니다.
- 대상 플랫폼, 프레임워크, UI 라이브러리, 애플리케이션 아키텍처는 사람이 선택합니다.
- 에이전트는 프레임워크 전용 개념을 `.vl` 또는 `.vsp` 안으로 다시 넣으면 안 됩니다.

## 읽는 순서

1. `.vl` 파일을 먼저 읽습니다. 헤더와 탭 메뉴처럼 화면을 감싸는 틀은 별도의 화면입니다. `summary`가 `shown inside the screen \"Shell\"`처럼 다른 화면 안에 보인다고 말하면 그 화면의 파일도 함께 읽고, 틀은 한 번만 만들어 안쪽 화면들을 감쌉니다. `check`는 이 이름을 확인하지 않습니다.
2. indentation을 기준으로 보이는 UI 계층을 구성합니다.
3. visible text, field, action, grouping, spacing, scrolling을 파악합니다.
4. 연결된 `.vsp` 파일을 읽습니다.
5. `.vsp` field의 label을 `.vl`의 visible text와 연결합니다.
6. `form LoginForm @login` 같은 form annotation은 action과, `when "Edit" is pressed`는 그 텍스트의 요소와 연결합니다.
7. state, `show`, `disable`, validation, resource, action, exception, persist, invalidate, transition을 적용합니다.
8. 사람이 선택한 대상 기술에 대해서만 구현 코드를 생성합니다.

## 구현 규칙

- 대상 플랫폼에서 작은 조정이 필요한 경우를 제외하고 `.vl`의 시각 계층을 보존합니다.
- 숨겨진 흐름을 추가하지 않고 `.vsp`의 동작을 보존합니다.
- DSL에서 API URL, HTTP method, cache library, storage API, routing library를 추론하지 않습니다.
- `resource`는 데이터 의존성이지 API client 명세가 아닙니다.
- `persist`는 저장 의도이지 특정 storage mechanism이 아닙니다.
- `transition`은 화면 전환이지 특정 router API가 아닙니다.
- 불가피한 가정은 구현 결과와 함께 명시합니다.

## 구현 전 검증

코드를 작성하기 전에 에이전트는 다음을 확인해야 합니다.

- 두 파일이 같은 `screen`을 가리키는지,
- `orders.vsp`의 `orders.vl`, `orders.mobile.vl`처럼, `.vsp`와 파일 이름이 같은 배치를 모두 읽었는지,
- 모든 `.vsp` form field의 label이 배치 중 하나에는 보이는지,
- 모든 form annotation과 `run`이 존재하는 action을 가리키는지,
- 모든 `when` label과 `open`, `close`, `toggle` 대상이 배치 중 하나에는 있는지,
- invalidation 대상 resource가 존재하는지,
- validation rule이 언어 명세에서 지원되는지,
- source document에 framework-specific 용어가 없는지.

## 출력 기대값

구현 코드를 생성할 때는 다음을 포함해야 합니다.

- 선택된 platform과 framework,
- 해석 과정에서 둔 가정,
- `.vl`과 `.vsp` 사이의 미해결 mismatch,
- 대상 프로젝트에 맞는 테스트 또는 수동 검증 단계.

사람이 명시적으로 source document 수정을 요청하지 않는 한, 생성된 코드에 맞추기 위해 `.vl` 또는 `.vsp`를 수정하지 않습니다.
