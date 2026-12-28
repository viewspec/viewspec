# 화면의 열림과 닫힘, 값의 변화, 비활성 조건 스펙

## 목표

사용자의 조작 없이 시작되는 일과 누를 수 없는 조건을 `.vsp`에 적는다. 지금은 두 파일 어디에도 적을 자리가 없어 자유 문장이나 문서 밖으로 밀려난다. `.vl`의 문법은 바뀌지 않는다. 한 문법이 web, mobile, desktop, watch, car에 모두 맞아야 한다.

```vsp
disable "Search" when isDriving is true

when the screen opens
  invalidate Trips

when isDriving becomes true
  close "Choose a destination"
```

## 뜻

### `when the screen opens`, `when the screen closes`

- 이동으로 이 화면이 보이게 되면 열림, 이동으로 이 화면을 떠나면 닫힘이다.
- 다른 화면에서 돌아온 것도 열림이다. 기기의 뒤로 가기로 떠난 것도 닫힘이다.
- 화면 위에 `Overlay`가 열리거나 닫히는 것, 다른 앱으로 갔다가 오는 것, 화면 표시가 꺼지는 것은 열림도 닫힘도 아니다.
- 앱이 강제로 끝나면 닫힘은 실행되지 않을 수 있다. 잃으면 안 되는 값의 저장에 쓰지 않는다고 안내한다.

### `when <값> becomes <조건>`

- 조건은 `true`, `false`, `empty`, `not empty`다. 값은 `state`, `shared`의 값이나 `resource`이며, `show`의 조건과 같은 이름을 받는다.
- 화면이 열려 있는 동안 그렇게 **바뀌는 순간** 한 번 실행한다. 화면이 열릴 때 이미 그 상태이면 실행하지 않는다.
- `show`와 `disable`의 `is`는 그 상태인 **동안**을 뜻한다. 그래서 말이 다르다.

### `disable "문구" when <값> is <조건>`

- 최상위 줄이다. 조건은 `show`와 같다: `is true`, `is false`, `is empty`, `is not empty`.
- 그 상태인 동안 요소는 보이지만 쓸 수 없어 보이고, 눌러도 아무 일이 없다. 그 요소의 `when`도 실행되지 않는다.
- 같은 문구에 여러 줄을 쓰면 하나만 맞아도 비활성이다.
- 폼을 제출하는 버튼이 비활성이면 Enter 같은 다른 방법으로도 폼을 제출하지 않는다.
- 이름을 쓸 수 있는 요소는 `Button`, `Link`, 입력 요소(`controlElements`), `Option`, `Tab`이다. 같은 문구의 `Text`는 영향을 받지 않는다.
- 이미 입력된 값은 그대로 보인다. focus를 받는지는 구현이 정한다.
- 이유를 `show`로 보여 주라고 안내한다. 검사하지는 않는다.

## 완료 조건

| ID | PR | 조건 | 확인 방법 |
| --- | --- | --- | --- |
| C1 | 1 | `when the screen opens`/`closes`와 네 가지 `becomes` 조건이 통과하고, 그 아래에 `when`의 모든 단계를 쓸 수 있다 | `core` 테스트 |
| C2 | 1 | 잘못 쓴 새 줄은 오류이며 고칠 방법을 제안한다: 없는 값, 틀린 단어, `is`로 쓴 값 조건 | `core` 테스트, 빠른 수정 테스트 |
| C3 | 1 | `becomes`에서만 쓰인 값과 `resource`는 쓰인 것으로 본다 | `core` 테스트 |
| C4 | 2 | `disable`의 네 조건이 통과한다. 없는 문구, `Text`뿐인 문구, 없는 값, 틀린 조건은 오류이며 비슷한 이름이 있으면 제안한다 | `core` 테스트, CLI 종료 코드 1 |
| C5 | 2 | `disable`에서만 쓰인 값과 `resource`는 쓰인 것으로 본다. `disable`만 있는 버튼은 여전히 "무엇을 하는지 없다"는 경고를 받는다 | `core` 테스트 |
| C6 | 1, 2 | 자동완성, hover, `format`, 두 강조 문법이 새 줄을 안다. 이어진 `disable` 줄은 `show`처럼 붙여 정렬한다(PR 2) | 언어 서버, `format`, 문법 테스트 |
| C7 | 1, 2 | 영어와 한국어 명세, skill과 그 references, `AGENTS.md`, 예시, 결정 기록, `CHANGELOG`가 이 스펙과 같은 뜻을 적는다 | `pnpm run check`, 문서 확인 |
| C8 | 1, 2 | 기존 예시가 그대로 통과한다. 고치기 전과 후의 `check` 출력이 같다(새 문법을 쓰도록 고친 예시는 새 종류의 경고가 없다) | 전후 출력 비교 |
| C9 | 1, 2 | Claude Haiku가 skill만 보고 새 문법이 필요한 요청 세 개를 쓴다. 마지막 파일이 모두 `check`를 오류 없이 통과하고, 요청한 동작이 새 문법으로 적혀 있다 | skill 평가 기록 |

## 시험 시나리오

- **C1** 값 `isDriving: boolean`, `resource Trips`가 있을 때 `when isDriving becomes true`/`false`, `when Trips becomes empty`/`not empty`, `when the screen opens`/`closes`가 각각 `close`, `run`, `do` 단계와 함께 있으면 오류와 경고가 없다. 아래에 줄이 없으면 지금처럼 `vsp.when.empty` 오류다.
- **C2** `when isDrivng becomes true`는 오류이고 `isDriving`을 제안한다. `when the screen open`은 `opens`를 제안한다. `when isDriving is true`는 오류이고 `becomes true`를 제안한다. `when isDriving becomes ready`는 오류이고 쓸 수 있는 조건을 알려 준다.
- **C3** `when isDriving becomes true` 한 줄에만 나오는 `isDriving`에는 `vsp.state.unused` 경고가 없다.
- **C4** `.vl`에 `Button "Submit"`과 `Text "Answers"`가 있을 때 `disable "Submit" when allAnswered is false`는 통과한다. `disable "Sumbit" …`은 "Submit"을 제안하는 오류, `disable "Answers" …`은 오류, `disable "Submit" when allAnswred is false`는 `allAnswered`를 제안하는 오류, `… is ready`는 오류다.
- **C5** `disable "Submit" when allAnswered is false`에만 나오는 `allAnswered`에는 경고가 없다. 폼도 `when`도 없는 `Button "Submit"`에는 `vsp.button.unused` 경고가 남는다.
- **C6** `when ` 뒤의 자동완성에 `the screen opens`와 값 이름이 있고, 값 뒤에는 `becomes`의 조건이 있다. `disable ` 뒤에는 쓸 수 있는 요소의 문구가 있다. `format`을 두 번 적용해도 결과가 같다.
- **C7** 명세 예시가 `check`를 통과하고, skill의 references가 영어 명세와 같다.
- **C8** main과 이 브랜치에서 모든 예시에 `check`를 실행한 출력이 같다.
- **C9** 요청 예: 답을 다 고르기 전에는 제출할 수 없는 퀴즈(PR 2), 주행을 시작하면 검색 창이 닫히는 차량 화면(PR 1), 열 때마다 목록을 새로 불러오고 떠나면 안내를 멈추는 watch 화면(PR 1).

테스트할 지점: `parseViewSpec`, `validatePair`, `formatViewSpec`, CLI `check`/`format`, 언어 서버 프로토콜, 문법 테스트.

## 제외

- 타이머, focus 이동, "처음 열 때만", 읽기 전용, 조건 둘을 "그리고"로 잇기(값을 하나 만들어 쓴다).
- 서로를 바꾸는 값 조건의 순환 검사.
- 화면 폭에 따른 배치, 이름으로 짝짓기, 공통 배치, 같은 문구의 위치 구분: 따로 정한다.
- 새 버전 배포.

## PR 순서

| 순서 | 브랜치 | 내용 | 조건 |
| --- | --- | --- | --- |
| 1 | `feat/screen-opens` | `when`의 새 주어 | C1–C3, C6–C9 |
| 2 | `feat/screen-opens-disable` | `disable` | C4–C9 |

지금 유효한 문서는 모두 그대로 유효하다. 변경 기록은 `CHANGELOG.md`의 `## Unreleased`에 적는다.
