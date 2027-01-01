# ViewLayout 명세

ViewLayout (`.vl`)은 화면에 보이는 UI 구조와 배치를 설명하는 플랫폼 독립 표기법입니다.

## 두 파일의 역할

| | `.vl` | `.vsp` |
| --- | --- | --- |
| 답하는 질문 | 무엇이 어디에 보이는가 | 무엇이 왜 바뀌는가 |
| 담는 것 | 요소, 문구, 순서, 배치, 간격, 공간이 움직이는 방식(`pin`, `follow`, `snap`, `peek`, `lines`) | 값, 규칙, 데이터, 사용자의 조작, 결과, 실패 |

가르는 질문: 사용자의 조작, 값, 데이터, 실패를 알아야 말할 수 있는가? 그렇다면 `.vsp`, 아니면 `.vl`입니다. 공간의 크기와 스크롤 위치만으로 정해지는 것은 `.vl`입니다.

`.vsp`와 배치는 파일 이름, 화면 이름, 보이는 문구로만 이어집니다. 문구를 다시 적는 것은 중복이 아니라 참조이며, 그 화면의 어느 배치에도 없는 문구를 참조하면 오류입니다. `transition`의 대상(다른 화면)과 `message`의 문구는 참조가 아닙니다.

## 문서 구조

```vl
screen "Screen Name"

summary "Optional description"

View
  ...
```

- `screen`은 필수입니다.
- `summary`는 선택입니다.
- 파일에는 하나의 최상위 `View`가 있어야 합니다.

## 들여쓰기

- 한 단계는 공백 두 칸입니다.
- 탭은 사용할 수 없습니다.
- 들여쓰기는 포함 관계를 표현합니다.
- 빈 줄은 계층을 바꾸지 않습니다.

## 문자열

사용자에게 보이는 텍스트는 항상 큰따옴표를 사용합니다.

```vl
Text "Welcome"
Button "Continue"
Input "Email"
```

텍스트 안의 큰따옴표는 `\"`로 씁니다. 다른 역슬래시는 쓴 그대로 남으므로 텍스트는 역슬래시로 끝날 수 없습니다. 빈 표 칸처럼 비워 둘 수 있는 요소는 `Text`뿐입니다.

## 요소

요소는 이름, 방향 또는 텍스트, 속성 순서로 씁니다.

```vl
Stack row gap=md
  Input "Email" placeholder="name@example.com"
  Button "Send" label=hidden
    Icon "arrow-up"
```

이 요소들은 프레임워크 컴포넌트가 아니라 추상 UI 개념입니다. 목록에 없는 요소나 담을 수 없는 부모 안의 요소는 오류입니다.

| 요소 | 의미 | 텍스트 | 안에 넣을 수 있는 것 | 속성 |
| --- | --- | --- | --- | --- |
| `View` | 화면 전체. 문서마다 하나만 있다. | - | 모든 요소, `Overlay` | `reading` |
| `Stack column\|row` | 자식을 세로(`column`) 또는 가로(`row`)로 차례대로 놓는다. | - | 모든 요소 | `start`, `center`, `end`, `between`, `around`, `gap`, `padding`, `width`, `height`, `pin` |
| `Grid` | 자식을 같은 너비의 열에 놓고, 넘치면 다음 줄로 내린다. | - | 모든 요소 | `columns`, `gap`, `padding`, `width`, `height`, `pin` |
| `Layer` | 자식을 겹쳐 그린다. 마지막 자식이 맨 앞이다. | - | 모든 요소 | `width`, `height`, `pin` |
| `Scroll vertical\|horizontal` | 내용이 넘치면 스크롤되는 영역. | - | 모든 요소 | `width`, `height`, `follow`, `snap`, `peek`, `pin` |
| `Form` | 함께 제출하는 컨트롤 묶음. | - | 모든 요소 | `width`, `pin` |
| `Card` | 관련 내용을 묶은 테두리 블록. | - | 모든 요소 | `width`, `height`, `pin` |
| `List` | 반복 항목. 직접 자식 하나가 항목 하나다. 텍스트는 제목이다. | 선택 | 모든 요소 | `label`, `width`, `pin` |
| `Section` | 제자리에서 펼치거나 접을 수 있는 제목 있는 영역. | 필수 | 모든 요소 | `label`, `width`, `pin` |
| `Tabs` | 여러 패널 중 하나만 보여준다. | - | `Tab` | `width`, `pin` |
| `Tab` | Tabs의 패널 하나. 텍스트는 탭 이름이다. | 필수 | 모든 요소 | - |
| `Table` | 행과 열로 된 데이터. 텍스트는 표 제목이다. | 필수 | `Row` | `label`, `width`, `pin` |
| `Row` | 표의 한 행. 직접 자식 하나가 칸 하나다. | - | 모든 요소 | `header`, `pin` |
| `Overlay` | 필요할 때 화면 위에 나타나는 내용: 다이얼로그, 시트, 메뉴, 툴팁. | 필수 | 모든 요소 | `placement`, `label`, `width` |
| `Text` | 텍스트. `label=hidden`이면 그리지 않고 보조 기술에만 전한다. | 필수 | - | `label`, `size`, `width`, `lines`, `pin` |
| `Icon` | 작은 그림. 텍스트는 무엇을 그렸는지 말한다. | 필수 | - | `pin` |
| `Image` | 그림. 텍스트는 그림을 설명한다. | 필수 | - | `shape`, `ratio`, `width`, `height`, `pin` |
| `Badge` | 작은 테두리 안의 짧은 라벨: 상태, 개수, 키보드 키. | 필수 | - | `pin` |
| `Divider` | 내용을 나누는 선. 선 위에 텍스트를 둘 수 있다. | 선택 | - | `label`, `pin` |
| `Skeleton` | 내용을 불러오는 동안 보이는 빈 모양. | - | - | `shape`, `width`, `height`, `pin` |
| `Button` | 눌러서 동작을 실행하는 것. | 필수 | `Text`, `Icon`, `Image`, `Badge` | `label`, `width`, `pin` |
| `Link` | 눌러서 다른 곳으로 이동하는 텍스트. | 필수 | `Text`, `Icon`, `Image`, `Badge` | `label`, `width`, `pin` |
| `Input` | 한 줄 텍스트 입력. | 필수 | `Button`, `Text`, `Icon`, `Image`, `Badge` | `label`, `placeholder`, `slots`, `width`, `pin` |
| `TextArea` | 여러 줄 텍스트 입력. | 필수 | `Button`, `Text`, `Icon`, `Image`, `Badge` | `label`, `placeholder`, `lines`, `width`, `pin` |
| `Select` | 눌렀을 때 열리는 목록에서 고른다. | 필수 | `Option` | `label`, `placeholder`, `width`, `pin` |
| `Radio` | 보이는 선택지 중 정확히 하나를 고른다. | 필수 | `Option` | `label`, `width`, `pin` |
| `Option` | Select나 Radio의 선택지 하나. | 필수 | `Text`, `Icon`, `Image`, `Badge` | `label` |
| `Checkbox` | 체크하거나 해제하는 상자. | 필수 | - | `label`, `width`, `pin` |
| `Switch` | 설정 하나를 바로 켜거나 끈다. | 필수 | - | `label`, `width`, `pin` |
| `Slider` | 선을 따라 끌어서 숫자를 고른다. | 필수 | - | `label`, `value`, `width`, `pin` |
| `Calendar` | 날짜를 고르는 한 달 달력. | 필수 | - | `label`, `pin` |
| `Progress` | 작업이 얼마나 진행됐는지 보여준다. | 필수 | - | `label`, `value`, `width`, `pin` |
| `Chart` | 데이터를 그린 그림. 텍스트는 차트 이름이다. | 필수 | - | `label`, `kind`, `width`, `height`, `pin` |

"모든 요소"에는 자리가 정해진 `View`, `Overlay`, `Tab`, `Row`, `Option`이 들어가지 않습니다.

`Overlay`, `Section`, `Tab`은 처음에 숨겨져 있을 수 있습니다. 레이아웃은 항상 전체 내용을 적고, 언제 보이고 숨는지는 짝이 되는 `.vsp`에 적습니다.

## 속성

목록에 없는 속성, 그 요소가 받지 않는 속성, 다른 값은 모두 오류입니다. 값은 상대적인 의도이며 정확한 크기는 선택한 디자인 시스템이 정합니다.

| 속성 | 값 | 의미 |
| --- | --- | --- |
| `start` | 값 없음 | 내용을 읽기 시작하는 쪽에 놓는다. |
| `center` | 값 없음 | 내용을 가로 가운데에 놓는다. |
| `end` | 값 없음 | 내용을 읽기가 끝나는 쪽에 놓는다. |
| `between` | 값 없음 | 첫 자식과 마지막 자식이 양 끝에 닿도록 벌린다. |
| `around` | 값 없음 | 자식마다 둘레에 같은 간격을 둔다. |
| `gap` | `none`, `sm`, `md`, `lg` | 자식 사이 간격. |
| `padding` | `none`, `sm`, `md`, `lg` | 가장자리와 내용 사이 간격. |
| `width` | `sm`, `md`, `lg`, `full`, `anchor` | 상대적인 너비. `full`은 남은 공간을 모두 쓴다. Overlay의 `anchor`는 자신을 연 요소와 같은 너비다. |
| `height` | `sm`, `md`, `lg`, `full` | `full`은 쓸 수 있는 높이를 모두 쓴다. Scroll에 `sm`, `md`, `lg`를 쓰면 그 높이까지 늘어난 뒤 내용이 스크롤된다. |
| `columns` | 1–12 | 같은 너비인 열의 개수. |
| `size` | `sm`, `md`, `lg`, `xl` | 본문(`md`)을 기준으로 한 글자 크기. |
| `label` | `hidden` | `hidden`이면 따옴표 텍스트를 화면에 그리지 않고 보조 기술에만 전한다. |
| `placeholder` | 큰따옴표 텍스트 | 컨트롤이 비어 있을 때 보이는 예시 텍스트. |
| `slots` | 1–12 | 한 글자씩 넣는 칸의 개수. 일회용 코드에 쓴다. |
| `value` | 0–100 | 채워진 비율(%). Progress에 없으면 진행 중이라는 뜻이다. |
| `kind` | `bar`, `line`, `area`, `pie` | 차트 모양. 생략하면 `bar`. |
| `shape` | `circle` | 아바타처럼 둥근 모양이면 `circle`. |
| `ratio` | `16:9` | `16:9` 같은 가로세로 비율. |
| `placement` | `center`, `top`, `right`, `bottom`, `left`, `corner`, `anchor` | 나타나는 위치. `anchor`는 자신을 연 요소 옆. 생략하면 `center`. |
| `reading` | `ltr`, `rtl` | 화면을 읽는 방향. 생략하면 `ltr`. |
| `header` | 값 없음 | 열 이름을 적은 행임을 나타낸다. |
| `pin` | `top`, `right`, `bottom`, `left`, `top-left`, `top-right`, `bottom-left`, `bottom-right` | 다른 내용이 움직여도 이쪽에 머문다. 기준은 그 방향으로 움직이는 가장 가까운 Scroll, 또는 자신이 들어 있는 Layer, Input, TextArea, 화면이다. |
| `lines` | `3`, `1-6` | Text가 차지하는 최대 줄 수. 넘치면 `…`로 끝난다. TextArea의 `3`은 항상 세 줄 높이이고, `1-6`은 한 줄에서 여섯 줄까지 늘어난다. 그보다 길면 글자가 스크롤된다. |
| `follow` | `end` | `end`는 사용자가 끝에서 벗어나기 전까지 새 내용을 계속 보여준다. |
| `snap` | 값 없음 | 스크롤이 항목 사이가 아니라 항목의 시작에서 멈춘다. |
| `peek` | 값 없음 | 가장자리에 다음 항목의 일부를 보여준다. |

## 숨긴 텍스트

`label=hidden`인 `Text`는 그리지 않고, 화면 낭독기 같은 보조 기술에 전합니다.

```vl
Text "3 results" label=hidden
```

- 다른 요소의 `label=hidden`은 이름을 그리지 않고 남깁니다. 그 이름은 그 요소가 무엇인지 말합니다. 옆의 텍스트가 같은 내용을 말하면 구현은 보조 기술에서 그 요소를 건너뛸 수 있습니다.
- `show`는 텍스트가 있는 때를 말합니다. 읽어 주라는 뜻은 아니므로 알림은 `.vsp`의 `do` 단계로 적습니다.

## 스크롤과 고정

`Scroll`은 안에 있는 내용을 모두 움직입니다. 같은 부모 안에서 `Scroll` 옆에 있는 요소는 움직이지 않습니다. 그래서 버튼이 늘 보이는 서랍에는 다른 표기가 필요 없습니다.

```vl
Overlay "Edit filters" placement=bottom
  Scroll vertical height=full
    Checkbox "In stock"
  Button "Apply" width=full
```

`pin`은 움직이는 영역 안의 요소를 제자리에 둡니다.

```vl
Scroll vertical height=md follow=end
  List "Messages"
    Text "Hello"
  Button "Latest messages" pin=bottom
```

- `pin`의 방향은 화면 기준이며 읽는 방향에 따라 바뀌지 않습니다.
- 고정된 요소는 부모가 보이는 동안만 머뭅니다. 그래서 묶음의 제목은 묶음과 함께 사라집니다.
- `Row`의 `pin=top`은 그 행을 고정합니다. 제목 행의 칸에 쓴 `pin=left`나 `pin=right`는 그 열 전체를 고정합니다.
- `top`과 `bottom`은 `Scroll vertical`, `left`와 `right`는 `Scroll horizontal`을 기준으로 합니다. 양쪽으로 움직이는 표는 두 `Scroll` 안에 넣습니다.
- `Input`이나 `TextArea` 안의 요소에는 `pin`이 필요합니다. 숨긴 `Text`는 필요 없습니다. 입력한 글자는 `pin`을 쓴 요소와 겹치지 않습니다.

```vl
TextArea "Message" lines=1-6
  Button "Send" pin=bottom-right
```

`width=anchor`인 `Overlay`에는 `placement=anchor`도 필요합니다.

## 금지 사항

ViewLayout에는 다음을 넣지 않습니다.

- 상태 식별자
- 변수 참조
- 이벤트 이름
- API 참조
- 검증 규칙
- 예외 처리
- 저장 지시
- 프레임워크 전용 구현 세부사항
