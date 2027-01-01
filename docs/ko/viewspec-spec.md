# ViewSpec 명세

ViewSpec (`.vsp`)은 화면의 입력, 상태, 리소스, 액션, 결과, 상호작용 규칙을 플랫폼 독립적으로 문서화합니다.

ViewSpec은 ViewLayout을 보완하며, 시각적 배치를 설명하지 않습니다.

## 두 파일의 역할

| | `.vl` | `.vsp` |
| --- | --- | --- |
| 답하는 질문 | 무엇이 어디에 보이는가 | 무엇이 왜 바뀌는가 |
| 담는 것 | 요소, 문구, 순서, 배치, 간격, 공간이 움직이는 방식(`pin`, `follow`, `snap`, `peek`, `lines`) | 값, 규칙, 데이터, 사용자의 조작, 결과, 실패 |

가르는 질문: 사용자의 조작, 값, 데이터, 실패를 알아야 말할 수 있는가? 그렇다면 `.vsp`, 아니면 `.vl`입니다. 공간의 크기와 스크롤 위치만으로 정해지는 것은 `.vl`입니다.

`.vsp`와 배치는 파일 이름, 화면 이름, 보이는 문구로만 이어집니다. 문구를 다시 적는 것은 중복이 아니라 참조이며, 그 화면의 어느 배치에도 없는 문구를 참조하면 오류입니다. `transition`의 대상(다른 화면)과 `message`의 문구는 참조가 아닙니다.

## 기본 문서

```vsp
screen "Login"
```

`.vsp`는 파일 이름이 같은 배치의 동작을 적습니다. `login.vsp`는 같은 폴더의 `login.vl`, 그리고 `login.mobile.vl` 같은 모든 `login.<이름>.vl`의 짝입니다. 화면의 파일 이름은 첫 점 앞까지입니다. `<이름>`은 자유이고 언어에서 뜻이 없으며, 언제 어느 배치를 쓰는지는 구현이 정합니다. 짝을 가리키는 줄은 없습니다.

- 모든 배치의 `screen` 이름은 `.vsp`와 같아야 합니다.
- `.vsp`가 적는 문구, 필드 label, 대상은 배치 중 적어도 하나에 있어야 합니다. 나머지에 없어도 알리지 않습니다.
- 한 줄은 그 문구가 있는 모든 배치에 적용됩니다. 그래서 한 배치에만 있는 버튼은 실수가 아닙니다.
- 배치가 하나도 없는 `.vsp`와 이름에 점이 더 있는 `.vsp`는 오류입니다.

`viewspec check`는 짝을 한 줄씩 출력하고, `.vsp`가 없는 `.vl`도 알려 줍니다.

## 이름 규칙

PascalCase:

- form name
- shared state name
- resource name

camelCase:

- field name
- state property
- action
- action input/output
- exception name

## Form과 field

```vsp
form LoginForm @login
  field email
    label "Email"
  field password
    label "Password"
    type password
```

`@login`은 form이 `login` action과 연결됨을 의미합니다.

field의 label은 짝이 되는 `.vl`의 컨트롤(`Input`, `TextArea`, `Select`, `Radio`, `Checkbox`, `Switch`, `Slider`, `Calendar`)과 연결됩니다.

## Field type

field type:

- `password`
- `number`
- `date`
- `datetime`
- `file`

`type`은 생략할 수 있습니다. 없으면 field는 텍스트 입력이거나, `Select`나 `Checkbox`처럼 `.vl`의 element가 종류를 정합니다. type은 값의 종류이지 위젯 이름이 아닙니다. `type`은 `.vl`에서 control이 `Input`인 field에만 씁니다. 다른 control에 쓰면 오류입니다.

## Validation

Validation rule:

- `required`
- `email`
- `min`
- `max`
- `length`
- `regex`
- `url`
- `match`

`sameAs`가 아니라 `match`를 사용합니다.

프로그래밍 언어마다 다르게 읽는 패턴이 있으므로 `regex`에는 `[0-9]` 같은 집합만 쓰고 `\d`, `\p{L}`, `(?=`는 쓰지 않습니다.

## 상태

`state`에는 이 화면에서 쓰는 값을 적습니다. 여러 화면이 함께 쓰는 값은 `shared`로 묶고 이름을 붙입니다.

```vsp
state
  isSubmitting: boolean
  coupon: optional text
  selectedPayments: list of Payments

shared ProductFilterState
  keyword: text
```

타입은 `text`, `number`, `boolean`, `date` 또는 문서에 선언한 리소스입니다. 값이 없을 수 있으면 앞에 `optional`을, 여러 개면 `list of`를 적습니다.

구현에서 어떤 상태 관리 방식을 쓸지는 대상 플랫폼과 애플리케이션이 결정합니다.

## Resource

```vsp
resource Products
```

Resource는 외부 또는 읽기 중심 데이터를 나타냅니다. HTTP method, URL, response schema, cache library는 현재 범위가 아닙니다.

## 보이는 내용

`.vl`에는 예시 텍스트만 있습니다. `show`는 값을 그 텍스트와 잇습니다.

```vsp
show goal in "350"
show "No results." when Payments is empty
show "Latest messages" when "Messages" is not at the end
show each item in Payments like the samples in "Payments"
```

- 첫 번째 형태: 이 텍스트는 현재 값입니다. 긴 텍스트에서는 값에 해당하는 부분만 바뀝니다. `show step in "Step 1 of 3"`은 "Step 2 of 3"이 됩니다.
- 두 번째 형태: 텍스트가 있는 조건입니다. 조건은 `is empty`, `is not empty`, `is true`, `is false`입니다. 숨긴 `Text`도 다른 텍스트처럼 가리킵니다.
- 세 번째 형태: 영역을 어디까지 스크롤했는지에 따라 텍스트를 보여줍니다. 그 영역의 요소를 가리키고 `is at the end`, `is not at the end`, `is at the start`, `is not at the start` 중 하나로 끝납니다.
- 네 번째 형태: `Table`이나 `List`를 가리킵니다. 적힌 행이나 항목은 예시이고, 실제 화면에는 항목마다 하나씩 나옵니다.

## 쓸 수 없는 때

`disable` 줄은 요소가 보이지만 쓸 수 없는 때를 적습니다.

```vsp
disable "Submit answers" when allAnswered is false
show "Answer every question to submit." when allAnswered is false
```

- `Button`, `Link`, 입력 요소, `Option`, `Tab`을 텍스트로 가리킵니다. 같은 문구의 `Text`는 영향을 받지 않습니다.
- 값은 `state`·`shared`의 값이나 `resource`이고, 조건은 `is empty`, `is not empty`, `is true`, `is false`입니다.
- 그 상태인 동안 요소는 보이지만 쓸 수 없어 보이고, 눌러도 아무 일이 없으며, 그 요소의 `when`도 실행되지 않습니다. 같은 문구에 여러 줄을 쓰면 하나만 맞아도 비활성이며, [`in`](#어느-것인지-in)으로 더 좁게 가리킨 줄이 있으면 그 줄이 우선합니다.
- 폼을 제출하는 버튼이 비활성이면 Enter 같은 다른 방법으로도 폼을 제출하지 않습니다.
- 이미 입력한 값은 그대로 보입니다. focus를 받는지는 구현이 정합니다.

화면만 봐서 이유를 알 수 없으면 위처럼 `show` 줄로 알려 줍니다. `check`는 이를 요구하지 않습니다.

## 상호작용

`when`은 요소를 텍스트로 가리키고, 바로 아래에 일어나는 일을 적습니다. [사용자 없이 시작되는 일](#사용자-없이-시작되는-일)도 적을 수 있습니다.

```vsp
when "Edit profile" is pressed
  open "Edit profile"

when "Previous" or "Next" is pressed
  update page
```

같은 텍스트의 요소가 여러 개면 모두에 적용됩니다. 한 종류만 고르려면 요소 이름을 적습니다. `when Section "Settings" is pressed`는 `Link "Settings"`에 적용되지 않습니다. [`in`](#어느-것인지-in)으로 한 영역의 것만 고릅니다. 사용자는 `Overlay` 안의 요소를 조작하므로 `Overlay`는 요소 이름으로 적을 수 없습니다. 라벨이 여러 개면 `"A" or "B"`, `"A", "B", or "C"`처럼 적습니다.

조작은 특정 장치를 전제하지 않습니다.

| 조작 | 의미 |
| --- | --- |
| `is pressed` | 터치, 포인터, 키로 누른다. |
| `changes` | 담긴 값을 바꾼다. |
| `is long-pressed` | 누른 채로 기다린다. |
| `is secondary-pressed or long-pressed` | 더 많은 선택지를 부른다. 마우스 오른쪽 버튼이나 길게 누르기가 해당한다. |
| `is pointed at or pressed` | 포인터를 올린다. 포인터가 없으면 누른다. |
| `is pointed at or focused` | 포인터나 키보드 포커스가 머문다. 벗어나면 이것으로 연 것은 다시 닫힌다. |
| `is dragged` | 끌거나 키로 움직인다. |
| `is scrolled down` | 이 요소가 있는 영역을 끝 쪽으로 스크롤한다. |
| `is scrolled up` | 이 요소가 있는 영역을 시작 쪽으로 스크롤한다. |
| `is scrolled to the end` | 스크롤해서 마지막 항목에 닿는다. |
| `is scrolled to the start` | 스크롤해서 첫 항목에 닿는다. |
| `comes into view` | 스크롤해서 이 요소가 보이게 된다. |

`check`는 어느 `when` 줄도 가리키지 않는 버튼과 링크를 위치마다 경고합니다. 문서의 폼을 제출하는 문구는 경고하지 않습니다.

`check`는 쓰이지 않는 `action`, `resource`, `state` 값도 경고합니다. action은 form annotation이나 `run`이 부르면 쓰인 것입니다. 값과 resource는 `show`, `disable`, `when … becomes`, `update`(note 포함), `persist`, `invalidate`, `do` 줄, action의 `input`·`output` 항목에 이름이 한 단어로 나오면 쓰인 것입니다. resource는 `state`·`shared` 값의 타입으로 써도 쓰인 것입니다. `shared` 값은 다른 화면이 쓸 수 있으므로 경고하지 않습니다. 이 경고는 문서에 오류가 없을 때만 냅니다. 경고는 `check`를 실패시키지 않습니다.

### 사용자 없이 시작되는 일

`when`은 화면이나 값도 가리킬 수 있습니다.

```vsp
when the screen opens
  invalidate Trips

when isDriving becomes true
  close "Choose a destination"
```

| 줄 | 의미 |
| --- | --- |
| `the screen opens` | 이동으로 이 화면이 보이게 된다. 처음이든 다시든 같다. |
| `the screen closes` | 이동으로 이 화면을 떠난다. 앱이 강제로 끝나면 실행되지 않을 수 있으므로 여기서 저장하지 않는다. |

다른 화면에서 돌아온 것도 열림이고, 기기의 뒤로 가기로 떠난 것도 닫힘입니다. 화면 위에 `Overlay`가 열리는 것, 다른 앱으로 가는 것, 화면 표시가 꺼지는 것은 열림도 닫힘도 아닙니다.

`becomes`는 `state`·`shared`의 값이나 `resource` 뒤에 쓰고, `true`, `false`, `empty`, `not empty`를 받습니다. 화면이 열려 있는 동안 그렇게 바뀌는 순간 한 번 실행하며, 화면이 열릴 때 이미 그 상태이면 실행하지 않습니다. `show`와 `disable`의 `is`는 그 상태인 동안을 뜻합니다.

## 어느 것인지: `in`

대화 상자 두 곳의 "Cancel"처럼 한 문구가 여러 곳에 있을 수 있습니다. `when`과 `disable` 줄에서 문구 뒤에 `in`을 적으면, 그 문구를 이름으로 가진 `Overlay`, `Section`, `Tab`, `List`, `Table` 안의 것만 가리킵니다.

```vsp
when "Cancel" in "Delete order" is pressed
  close "Delete order"

when "Cancel" in "Edit order" is pressed
  close "Edit order"

disable "Cancel" in "Edit order" when isSaving is true
```

- `in`은 마지막 문구 뒤에 한 번 적으며, 그 줄의 모든 문구에 적용됩니다: `"Cancel" or "Close" in "Edit order"`.
- `in`이 없는 줄은 그 문구가 있는 모든 곳에 적용됩니다.
- 한 곳에 여러 줄이 맞으면 더 좁게 가리킨 줄이 적용됩니다. `in`이 있는 줄이 없는 줄보다, 안쪽 영역의 줄이 바깥 영역의 줄보다 좁습니다. `when`은 같은 조작끼리만 견줍니다.
- `in`이 없는 줄은, 한 배치에서 `Overlay` 둘 이상에 그 문구의 곳이 남으면 오류입니다. 다른 줄이 `in`으로 가리킨 곳은 남지 않습니다. `when` 줄에는 같은 조작의 `when` 줄만, `disable` 줄에는 `disable` 줄만 칩니다. 화면과 `Overlay` 하나에 있는 것은 오류가 아닙니다.
- 영역과 그 안의 문구는 배치 중 적어도 하나에 있어야 합니다.
- `in`은 `when`과 `disable`에 씁니다. `show goal in "350"`의 `in`은 값이 보이는 곳을 말합니다.

## 단계

단계는 `when`이나 액션의 `success` 아래에 적는 한 줄입니다. `open`, `close`, `toggle`, `transition`, `update`, `persist`, `invalidate`, `run`, `do`로 시작합니다.

맞는 단계가 없으면 `do`로 시작해 일어나는 일을 자유롭게 적습니다. 이 줄은 읽는 사람을 위한 설명입니다.

```vsp
when "Copy payment ID" is pressed
  do copy the ID of the payment whose menu is open
  close "Actions"
```

다른 단어로 시작하는 줄은 오류입니다. `opne "Menu"`처럼 단계 이름을 잘못 쓴 것이면 철자를 고치고, 그렇지 않으면 줄 앞에 `do`를 붙입니다. `check`는 고치는 방법을 제안합니다. `do` 줄에서 따옴표로 적은 텍스트는 레이아웃에 있어야 하며, 없으면 역시 오류입니다.

`update`에는 `update goal "10 more"`처럼 메모를 붙일 수 있습니다. 계산식은 없습니다.

## Action

액션은 단계 묶음에 이름을 붙인 것입니다. 폼 제출, 실패할 수 있는 작업, 여러 `when`이 `run`으로 함께 쓰는 단계에만 적습니다.

```vsp
action login
  input
    email
    password
  success
    transition "Home"
```

`success`에는 `run`을 뺀 모든 단계를 적을 수 있습니다. `open`, `close`, `toggle`은 짝이 되는 `.vl`의 `Overlay`나 `Section`을 가리킵니다. `open`은 `Tab`도 가리킬 수 있습니다. 탭 하나를 열면 나머지는 숨겨지므로 `Tab`을 따로 닫지는 않습니다.

## 키워드

목록에 없는 키워드나 다른 부모 안의 키워드는 오류입니다. 같은 이름을 두 번 선언하거나, `label`, `type`처럼 한 번만 쓰는 키워드를 반복해도 오류입니다. `when`과 `success` 아래에서 단계 이름이 아닌 단어로 시작하는 줄과 `success` 아래의 `run`도 오류입니다.

| 키워드 | 위치 | 뒤에 오는 값 | 의미 |
| --- | --- | --- | --- |
| `screen` | 최상위 | 큰따옴표 텍스트 | 이 문서가 설명하는 화면의 이름. |
| `form` | 최상위 | `FormName @actionName` | 필드를 묶고, 제출할 때 실행할 액션을 지정한다. |
| `state` | 최상위 | - | 이 화면에서만 쓰는 값. |
| `shared` | 최상위 | PascalCase 이름 | 다른 화면과 함께 쓰는 값. |
| `resource` | 최상위 | PascalCase 이름 | 화면이 읽는 외부 데이터. |
| `show` | 최상위 | `name in "Text"` | 값을 레이아웃의 텍스트와 잇거나, 텍스트가 있는 조건을 적거나, Table이나 List의 예시 항목을 반복한다. |
| `disable` | 최상위 | `"Text" when name is true` | 레이아웃의 요소가 보이지만 쓸 수 없는 때를 적는다. |
| `when` | 최상위 | `"Label" is pressed` | 이 라벨의 요소를 조작하거나, 화면이 열리거나 닫히거나, 값이 true, false, empty, not empty가 될 때 일어나는 일을 적는다. 서로 다른 요소의 라벨이 같으면 `when Link`처럼 요소를 적는다. |
| `action` | 최상위 | camelCase 이름 | 이름을 붙인 단계 묶음. 폼 제출, 실패할 수 있는 작업, 재사용에 쓴다. |
| `field` | `form` | camelCase 이름 | 폼이 받는 값 하나. |
| `label` | `field` | 큰따옴표 텍스트 | 레이아웃 문서에서 짝이 되는 컨트롤의 텍스트. |
| `type` | `field` | `password`, `number`, `date`, `datetime`, `file` | 레이아웃 문서의 element가 알려 주지 않는 값의 종류. |
| `validation` | `field` | - | 제출하기 전에 값이 지켜야 할 규칙. |
| `required` | `validation` | - | 비워 둘 수 없다. |
| `email` | `validation` | - | 이메일 주소여야 한다. |
| `url` | `validation` | - | URL이어야 한다. |
| `min` | `validation` | 숫자 | 가장 작은 숫자. 텍스트면 최소 글자 수. |
| `max` | `validation` | 숫자 | 가장 큰 숫자. 텍스트면 최대 글자 수. |
| `length` | `validation` | 0 이상의 정수 | 정확한 글자 수. |
| `regex` | `validation` | 큰따옴표 텍스트 | 값에 들어 있어야 하는 패턴. |
| `match` | `validation` | camelCase 이름 | 폼의 다른 필드와 값이 같아야 한다. |
| `input` | `action` | - | 액션에 필요한 값. |
| `output` | `action` | - | 액션이 만들어 내는 값. |
| `success` | `action` | - | 액션이 성공했을 때 일어나는 일. |
| `exception` | `action` | - | 액션이 실패하는 경우들. |
| `update` | `when`, `success` | `name "note"` | 값을 바꾼다. 어떻게 바뀌는지 분명하지 않으면 메모로 적는다. |
| `run` | `when` | camelCase 이름 | 이 문서의 액션을 실행한다. |
| `persist` | `when`, `success` | camelCase 이름 | 화면을 닫은 뒤에도 값을 보관한다. |
| `invalidate` | `when`, `success` | PascalCase 이름 | 리소스가 오래되었다고 표시한다. |
| `transition` | `when`, `success` | 큰따옴표 텍스트 | 다른 화면으로 이동한다. |
| `open` | `when`, `success` | 큰따옴표 텍스트 | 레이아웃의 Overlay, Section, Tab을 보여준다. |
| `close` | `when`, `success` | 큰따옴표 텍스트 | 레이아웃의 Overlay나 Section을 숨긴다. |
| `toggle` | `when`, `success` | 큰따옴표 텍스트 | Overlay나 Section이 숨겨져 있으면 보여주고, 보이면 숨긴다. |
| `do` | `when`, `success` | 자유로운 문장 | 맞는 단계가 없을 때 일어나는 일을 자유롭게 적는다. |
| `message` | 예외 이름 | 큰따옴표 텍스트 | 이 실패가 일어났을 때 사용자에게 보여줄 텍스트. |

## 제외된 개념

ViewSpec v0.1은 다음을 제외합니다.

- model declaration
- HTTP endpoint definition
- DTO schema
- framework hook/provider/context/controller/view model
- visual layout
- rendering code
