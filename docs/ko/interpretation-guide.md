# 해석 가이드

이 문서는 사람과 AI 에이전트가 ViewLayout과 ViewSpec 문서를 읽는 순서를 설명합니다.

## 1. ViewLayout 먼저 읽기

`.vl` 파일에서 다음을 확인합니다.

- screen name
- optional summary
- root `View`
- nesting hierarchy
- Stack direction
- Grid structure
- Layer overlap
- Scroll region
- visible label and text, `label=hidden`인 text

`.vl`만 보고 애플리케이션 상태나 동작을 추론하지 않습니다.

### 화면을 감싸는 틀

헤더와 탭 메뉴처럼 여러 화면을 감싸는 틀은 하나의 화면으로 한 번만 적습니다. 틀의 배치마다 `summary`에 안쪽 화면이 들어갈 자리를 적습니다.

```vl
screen "Shell"
summary "The header and tab menu; the screen inside goes between them"
```

틀 안에 보이는 화면은 모든 배치의 `summary`에 틀의 화면 이름을 적습니다.

```vl
screen "Calendar"
summary "A month of days, shown inside the screen \"Shell\""
```

`summary`가 틀을 말하면 그 화면의 파일도 함께 읽고, 틀은 한 번만 만들어 안쪽 화면들을 감쌉니다. `check`는 이 이름을 확인하지 않으므로, 틀의 이름이 바뀌었거나 틀이 없어도 알리지 않습니다.

## 2. 시각 구조 만들기

primitive를 일반적인 의미로 해석합니다.

- `View`: screen boundary
- `Stack column`: vertical layout
- `Stack row`: horizontal layout
- `Grid`: two-dimensional layout
- `Layer`: overlapping elements
- `Scroll`: scrollable content. 옆에 있거나 안에서 `pin`을 쓴 요소는 움직이지 않습니다
- `Overlay`: 필요할 때 화면 위에 나타나는 내용

`label=hidden`으로 숨긴 것은 그리지 않고 보조 기술에 전합니다. 숨긴 `Text`는 자리를 차지하지 않습니다. 다만 `Row`의 칸이면 빈 칸으로 남습니다. 다른 요소의 숨긴 이름은 그 요소가 무엇인지 말합니다. 옆의 텍스트가 같은 내용을 말하면 보조 기술에서 그 요소를 건너뛸 수 있습니다.

`sm`, `md`, `lg` 같은 spacing token은 상대적인 디자인 의도입니다.

## 3. 연결된 ViewSpec 읽기

스펙은 배치와 파일 이름이 같습니다. `orders.vsp`는 `orders.vl`과 `orders.mobile.vl`의 짝입니다. 한 줄은 그 문구가 있는 모든 배치에 적용됩니다.

추출할 내용:

- forms
- fields and validation
- state와 shared state
- resources
- actions
- action outcomes

## 4. Field와 visible UI 연결

ViewSpec field는 label을 통해 `Input`, `Select` 같은 ViewLayout 컨트롤과 연결됩니다.

```vl
Input "Email"
```

```vsp
field email
  label "Email"
```

## 5. Form과 action 연결

```vsp
form LoginForm @login
```

이 선언은 form을 제출하면 `login` action을 실행한다는 의미입니다. 특정 framework event handler API를 뜻하지 않습니다.

다른 요소는 `when`이 텍스트로 가리키고, 일어나는 일을 아래에 적습니다.

```vsp
when "Edit profile" is pressed
  open "Edit profile"
```

`when`과 `disable` 줄에서 문구 뒤의 `in "영역"`은 그 영역 안의 것만 가리킵니다. 한 요소에 여러 줄이 맞으면 가장 좁게 가리킨 줄을 적용합니다.

`when the screen opens`, `when the screen closes`, `when <값> becomes …`는 사용자 없이 시작됩니다. 화면에 돌아온 것도 다시 열림이며, 대화 상자, 앱 전환, 화면 표시 꺼짐은 아닙니다. `becomes` 줄은 바뀌는 순간 한 번 실행하며, 열릴 때 이미 그 상태이면 실행하지 않습니다.

`show`는 값을 예시 텍스트와 잇거나, 텍스트가 있는 조건을 적거나, `Table`과 `List`의 예시 항목을 반복합니다. `disable` 줄의 조건이 맞는 동안 요소는 보이지만 쓸 수 없어 보이고, 눌러도 아무 일이 없습니다. 폼의 제출 버튼이 비활성이면 Enter 같은 다른 방법으로도 제출하지 않습니다. `do` 단계는 일어나는 일을 자유롭게 적은 설명이며, 적힌 대로 구현합니다. 알려진 단계 이름으로 시작하지 않는 줄은 오류입니다. 설명은 `do`로 시작하고, 잘못 쓴 단계 이름은 고칩니다. `is pointed at or pressed` 같은 조작은 포인터가 없는 장치에서 쓸 방법까지 나타냅니다.

`open`, `close`, `toggle`은 `Overlay`나 `Section`을 보이거나 숨기고, `open`은 `Tab`을 전환하기도 합니다. `Overlay`는 무언가가 열기 전까지 숨겨져 있습니다.

## 6. 대상 플랫폼 적용

사람이 platform, framework, UI library, design system, state solution, persistence mechanism을 선택합니다.

AI 에이전트는 이 결정을 임의로 선택하지 않습니다.

## 7. 파생 diagram

- SVG: wireframe 또는 relationship diagram
- ASCII: Markdown-compatible preview

파생 산출물은 `.vl`과 `.vsp` 원본을 대체하지 않습니다.
