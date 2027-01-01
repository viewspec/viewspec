# 렌더링 가이드

`.vl`과 `.vsp`는 canonical source입니다. SVG와 ASCII는 파생 preview입니다.

## SVG output

### ViewLayout SVG

화면을 neutral wireframe으로 표현합니다. `@viewspec/renderer-svg`가 그리고, `viewspec preview`가 브라우저에 보여줍니다.

- `View`는 화면 이름이 붙은 바깥 테두리입니다.
- `Stack`, `Grid`, `Layer`, `Scroll`은 자식만 배치하고 테두리를 그리지 않습니다. `Scroll`에는 스크롤 막대가 붙습니다.
- `Card`는 실선 테두리, `Section`은 제목이 있는 점선 테두리입니다. `Section`은 펼친 상태로 그립니다.
- 컨트롤은 테두리 있는 칸, 네모, 동그라미, 스위치처럼 중립적인 모양으로 그립니다.
- `Icon`은 첫 글자를, `Image`는 텍스트가 들어간 X 표시 틀을 보여줍니다.
- `Overlay`와 두 번째 이후의 `Tab`은 처음에 숨겨져 있으므로, 화면 아래에 이름이 붙은 파선 틀로 그립니다.
- `label=hidden`인 텍스트는 그리지 않습니다. 요소의 텍스트는 보조 기술이 읽는 이름으로만 남습니다. 숨긴 `Text`는 자리도 차지하지 않습니다. 다만 `Row`의 칸이면 빈 칸으로 남습니다.
- `reading=rtl`이면 가로 순서와 정렬이 좌우로 뒤집힙니다.
- 와이어프레임의 높이는 내용에 맞춰지므로 `height=full`은 그림을 바꾸지 않습니다. 다른 높이를 쓴 `Scroll`은 넘치는 내용을 자르고, `follow=end`이면 끝부분을 보여줍니다.
- `pin`이 있는 요소에는 머무는 쪽에 굵은 선을 그립니다. `Layer`, `Input`, `TextArea`, `peek`이 있는 `Scroll` 안에서는 선 대신 그 자리에 그립니다. 내용을 자른 `Scroll`에서는 바로 안에 있는 고정 요소만 계속 보이게 그립니다.
- `width=anchor`인 `Overlay`는 문서에 `Input`, `TextArea`, `Select`가 하나뿐이고 그것이 이 `Overlay` 밖에 있으면 그 칸의 너비로 그립니다. 그렇지 않으면 정해진 너비로 그립니다. 무엇이 여는지는 문서에 없기 때문입니다.

SVG는 구조 preview이며 polished UI mockup이 아닙니다.

### ViewSpec SVG

ViewSpec SVG는 배치가 아니라 관계를 표현합니다.

node:

- forms
- state와 shared state
- resources
- actions
- success outcomes
- exception outcomes

edge:

- form annotation to action
- action input/output references
- action to persistence
- action to transition
- action to invalidated resource

## ASCII output

ASCII output은 Markdown code block, PR, issue, design note에서 빠르게 preview하기 위한 형식입니다.

정확한 pixel spacing보다 읽기 쉬움과 deterministic output을 우선합니다.
