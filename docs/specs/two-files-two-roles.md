# `.vl`과 `.vsp`의 역할과 검사 스펙

## 목표

- `.vl`은 **무엇이 어디에 보이는가**, `.vsp`는 **무엇이 왜 바뀌는가**만 말한다.
- `.vsp`의 실수도 `.vl`처럼 오류로 알린다.
- 같은 내용을 두 파일에 적지 않는다. 두 파일을 잇는 문구가 서로 다르면 오류다.

## 역할

| | `.vl` | `.vsp` |
| --- | --- | --- |
| 답하는 질문 | 무엇이 어디에 보이는가 | 무엇이 왜 바뀌는가 |
| 담는 것 | 요소, 문구, 순서, 배치, 간격, 공간이 움직이는 방식(`pin`, `follow`, `snap`, `peek`, `lines`) | 값, 규칙, 데이터, 사용자의 조작, 결과, 실패 |

가르는 질문: 사용자의 조작, 값, 데이터, 실패를 알아야 말할 수 있는가? 그렇다면 `.vsp`, 아니면 `.vl`이다. 공간의 크기와 스크롤 위치만으로 정해지는 것은 `.vl`이다.

두 파일은 화면 이름과 보이는 문구로만 이어진다. 문구를 다시 적는 것은 중복이 아니라 참조이며, `.vl`에 없는 문구를 참조하면 오류다. `transition`의 대상(다른 화면)과 `message`의 문구는 참조가 아니다.

## 완료 조건

| ID | PR | 조건 | 확인 방법 |
| --- | --- | --- | --- |
| B1 | 1 | `when`, `success` 아래에서 모르는 단어로 시작하는 줄은 오류다. 설명은 `do`로 시작한다: `do copy the code` | `core` 테스트: 모든 예약어에 자리 바꿈, 글자 빠짐, 전혀 다른 단어를 넣으면 오류가 하나 이상 난다 |
| B2 | 1 | 그 오류는 고치는 방법을 제안한다. 비슷한 동작 단어가 있으면 그 단어, 없으면 `do` | `core` 테스트, 언어 서버의 빠른 수정 테스트 |
| B3 | 1 | `do` 줄이 따옴표로 적은 문구가 `.vl`에 없으면 경고가 아니라 오류다 | `core` 테스트, `viewspec check`의 종료 코드 1 |
| B4 | 1 | `do`를 자동완성, hover, `.vsp` 초안, 두 강조 문법이 안다 | 언어 서버, 초안, 문법 테스트 |
| B5 | 2 | `type`은 `password`, `number`, `date`, `datetime`, `file`만 받는다. 없으면 글자 입력이거나 `.vl`의 요소가 종류를 정한다. 예전 값 `text`, `select`, `checkbox`, `radio`, `textarea`는 그 줄을 지우라는 오류와 빠른 수정이 된다 | `core` 테스트, 빠른 수정 테스트 |
| B6 | 2 | `type`은 `.vl`에서 `Input`인 필드에만 쓸 수 있다. 다른 요소면 오류다 | `core` 테스트 |
| B7 | 2 | 연결된 두 파일의 `screen` 이름이 다르면 `.vsp`의 이름에 오류가 나고 `.vl`의 이름을 제안한다 | `core` 테스트, CLI 테스트 |
| B8 | 2 | 두 파일이 어긋나던 예시 6개의 `.vl`을 의도한 요소로 고치고, 역할 구분을 두 명세와 결정 기록에 적는다 | `pnpm run check`, 문서 확인 |
| B9 | 3 | `check`가 쓰이지 않는 `action`, `resource`, `state` 값을 경고한다. 경고는 `check`를 실패시키지 않는다. `shared` 값은 다른 화면이 쓸 수 있으므로 제외한다 | `core` 테스트, CLI 테스트 |
| B10 | 3 | `format`이 줄 안의 여러 공백을 하나로 줄인다. 따옴표 안은 그대로 두고, 결과를 다시 정리해도 같다. 닫히지 않은 따옴표가 있는 줄은 고치지 않는다 | `core` 테스트: 모든 예시에 두 번 적용해도 같고, 파싱 결과가 같다 |
| B11 | 1, 2, 3 | 모든 예시, 스킬, 영어와 한국어 문서가 새 문법을 쓰고 오류 없이 `check`를 통과한다. 이미 있던 `vsp.button.unused` 경고는 남아도 되고, 새 종류의 경고는 없다 | `pnpm run check`, 예시 테스트 |
| B12 | 1, 2 | Claude Haiku가 스킬만 보고 7개 요청을 새 문법으로 쓴다. 마지막 파일이 모두 `check`를 오류 없이 통과한다 | 스킬 평가 기록 |

## 시험 시나리오

- **B1** `when "Help" is pressed` 아래에 `opne "More"`, `zebra crossing`, `oen "More"`가 있으면 각각 오류다. `do copy the code`는 오류가 없다. `do`만 있으면 오류다.
- **B2** `opne "Menu"`의 수정은 `open "Menu"`, `copy the code`의 수정은 `do copy the code`다.
- **B3** `.vl`에 "Rows"만 있을 때 `do mark the row in "Row"`는 오류이고 "Rows"를 제안한다. `check`의 종료 코드는 1이다.
- **B4** `when` 아래에서 자동완성하면 `do`가 있다. 버튼의 초안은 `do`로 시작한다. 두 문법이 `do`를 예약어로 강조한다.
- **B5** `type text`와 `type select`는 오류이고, 수정하면 그 줄이 사라진다. `type`이 없는 필드는 오류가 없다.
- **B6** `.vl`이 `Checkbox "Agree"`일 때 `label "Agree"`인 필드의 `type password`는 오류다. 같은 문구의 `Input`이 있으면 오류가 아니다.
- **B7** `.vl`이 `screen "Login"`, `.vsp`가 `screen "Sign in"`이면 오류이고 "Login"을 제안한다. `.vl` 파일이 없으면 지금처럼 `uses` 오류 하나만 난다.
- **B9** 폼도 `run`도 부르지 않는 `action`, 어디에도 이름이 없는 `resource`와 `state` 값은 경고다. `do` 줄에 이름이 나온 값은 쓰인 것으로 본다. 문서에 오류가 있으면 이 경고를 내지 않는다. 잘못 쓴 줄이 그 이름을 쓰는 줄일 수 있기 때문이다.
- **B10** `Stack  row    gap=md`는 `Stack row gap=md`가 된다. `Text "a  b"`는 그대로다.

테스트할 지점: `parseViewSpec`, `validatePair`, `formatViewLayout`/`formatViewSpec`, `draftViewSpec`, CLI `check`/`format`, 언어 서버 프로토콜, 문법 테스트.

## 제외

- 두 파일을 JSON 하나로 합치거나 코드를 만드는 compiler: 결과를 쓸 도구가 아직 없다. MCP 서버를 만들 때 다시 정한다.
- 별도의 `lint` 명령: `check`가 같은 일을 한다.
- `pin`, `follow` 등을 `.vsp`로 옮기는 일: 공간이 움직이는 방식은 배치다.
- 타이머처럼 사용자 없이 일어나는 일의 문법.
- 새 버전 배포, `editors/zed/extension.toml`의 `rev` 변경: 배포 순서가 정한다.

## PR 순서

| 순서 | 브랜치 | 내용 | 조건 |
| --- | --- | --- | --- |
| 1 | `feat/strict-steps` | 동작 단어의 오타와 `do` | B1–B4, B11, B12 |
| 2 | `feat/strict-steps-layout-types` | 역할 구분과 `type` | B5–B8, B11, B12 |
| 3 | `feat/strict-steps-check-format` | `check`와 `format`의 빈틈 | B9–B11 |

이미 배포한 `2026.12.1`까지의 문서 일부는 새 오류를 낸다. 배포 직후라 사용자가 적은 지금 바꾼다. 오류가 고치는 방법을 알려 주므로 옛 표기를 함께 받지 않는다. 변경 기록은 `CHANGELOG.md`의 `## Unreleased`에 적는다.
