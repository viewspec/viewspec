# 이름으로 짝짓기와 `in` 스펙

## 목표

한 화면의 동작은 한 번만 쓰고, 배치는 기기나 크기에 따라 여러 개 둘 수 있다. 짝은 파일 이름으로 정하고 문서 안에 경로를 쓰지 않는다. 같은 문구가 여러 곳에 있을 때는 어디 것인지 말할 수 있다. `.vl`의 문법은 바뀌지 않는다. 한 문법이 web, mobile, desktop, watch, car에 모두 맞아야 한다.

```text
orders.vl            기본 배치
orders.mobile.vl      다른 배치
orders.vsp           두 배치의 동작
```

```vsp
when "Cancel" in "Delete order" is pressed
  close "Delete order"
```

## 뜻

### 짝 (PR 1)

- `orders.vsp`는 같은 폴더의 `orders.vl`과 모든 `orders.<이름>.vl`의 동작을 적는다. 화면의 이름은 파일 이름에서 첫 점 앞까지다. `orders.vl` 없이 `orders.mobile.vl`만 있어도 된다.
- `<이름>`은 자유다. 언어는 이름에 뜻을 주지 않으며, 문서와 예시는 `mobile`, `desktop`을 쓴다. 언제 어느 배치를 쓰는지는 구현이 정한다.
- 짝을 정할 때 파일 이름의 Unicode 정규화 형식(NFC, NFD)은 구별하지 않고, 대소문자는 구별한다.
- 여러 배치에 있는 같은 문구는 같은 것이다. `.vsp`가 부르는 문구, 필드, 여닫는 대상은 배치 중 적어도 하나에 있어야 한다. 일부 배치에 없어도 오류나 경고가 없다.
- `uses`는 언어에서 빠진다. 쓰면 오류이고, 에디터의 빠른 수정이 그 줄을 지운다.
- 다음은 오류다: 배치가 하나도 없는 `.vsp`, `screen` 이름이 `.vsp`와 다른 배치, 이름에 점이 더 있는 `.vsp`(`orders.mobile.vsp`. 동작은 `orders.vsp`에 쓰라고 알려 준다).

### `in "영역"` (PR 2)

- `when`과 `disable`에서 문구 뒤에 붙어, 그 이름의 `Overlay`, `Section`, `Tab`, `List`, `Table` 안에 있는 것만 가리킨다. 문구가 여럿이면(`"Cancel" or "Close" in "Edit order"`) 모두에 적용된다.
- `in`이 없으면 그 문구가 있는 모든 곳에 적용된다.
- 한 곳에 여러 줄이 맞으면 더 좁게 가리킨 줄이 적용된다. `in`이 있는 줄이 없는 줄보다, 안쪽 영역의 줄이 바깥 영역의 줄보다 좁다. `when`은 같은 조작끼리만 견준다. 똑같이 좁은 `disable` 줄이 여럿이면 지금처럼 하나만 맞아도 비활성이다.
- `in`이 없는 줄은, 다른 줄이 `in`으로 가리키지 않은 서로 다른 `Overlay` 둘 이상에 그 문구가 있으면 오류다. 같은 문구를 가리키는 같은 종류의 줄(`when`은 같은 조작, `disable`은 `disable`)만 치며, 그런 줄이 가리키지 않은 곳이 하나라도 남은 `Overlay`는 센다. 배치마다 따로 센다. 화면과 `Overlay` 하나에 있는 것은 오류가 아니다.
- "무엇을 하는지 없다"는 버튼 경고는 어느 줄도 가리키지 않은 곳에 난다.
- `show`에는 쓰지 않는다. `show goal in "350"`의 `in`은 다른 뜻이다.

## 완료 조건

| ID | PR | 조건 | 확인 방법 |
| --- | --- | --- | --- |
| C1 | 1 | `.vsp`가 위의 규칙대로 같은 폴더의 배치 모두와 짝이 된다. CLI와 언어 서버가 같은 규칙을 쓴다 | `core`, CLI, 언어 서버 테스트 |
| C2 | 1 | `uses` 줄은 오류이고 빠른 수정이 그 줄을 지운다 | `core` 테스트, 언어 서버 테스트 |
| C3 | 1 | 짝 없는 `.vsp`, 이름이 다른 `screen`, 점이 더 있는 `.vsp`는 각각 오류이고 고칠 방법을 말한다 | `core`, CLI 테스트, 종료 코드 1 |
| C4 | 1 | 문구, 필드, 여닫는 대상은 배치 하나에만 있어도 통과하고 경고가 없다. 어디에도 없으면 오류다. "무엇을 하는지 없다"는 버튼 경고는 모든 배치를 합쳐 한 번만 난다 | `core` 테스트 |
| C5 | 1 | `viewspec check`가 짝을 stdout에 한 줄씩 보여 주고, `.vsp`가 없는 `.vl`도 그렇다고 보여 준다(경고 아님). 오류와 경고의 출력과 종료 코드는 그대로다 | CLI 테스트 |
| C6 | 1 | `viewspec init`, 에디터의 초안 만들기, 자동완성, hover, `format`, 두 강조 문법이 새 규칙을 따른다 | CLI, 언어 서버, 문법 테스트 |
| C7 | 1 | 기존 예시 100쌍은 `.vsp`에서 `uses` 줄(과 그 빈 줄)만 지우고 통과한다. `.vl`과 그림은 바뀌지 않는다. 모바일과 데스크톱 배치가 다른 새 예시가 하나 있다 | diff, 전후 `check` 출력과 SVG 비교 |
| C8 | 2 | `in`이 `when`과 `disable`에서 위의 뜻대로 통과하고, 없는 영역, 그 안에 없는 문구, 둘 이상의 `Overlay`에 있는 문구는 오류이며 비슷한 이름을 제안한다 | `core` 테스트, 종료 코드 1 |
| C9 | 2 | 자동완성, hover, `format`, 두 강조 문법이 `in`을 안다 | 언어 서버, `format`, 문법 테스트 |
| C10 | 1, 2 | 영어와 한국어 문서, skill과 그 references, `AGENTS.md`, 용어집, 결정 기록, `CHANGELOG`가 이 스펙과 같은 뜻을 적는다 | `pnpm run check`, 문서 확인 |
| C11 | 1, 2 | VS Code, Neovim, Zed가 쓰는 문법과 언어 서버가 같은 결과를 낸다 | 복사본 비교 테스트, 언어 서버 테스트 |
| C12 | 1, 2 | 세 모델(Haiku, Sonnet, Opus)이 문서와 skill을 읽고 위의 뜻대로 답한다. Haiku가 skill만 보고 쓴 파일이 `check`를 오류 없이 통과한다 | 읽기와 쓰기 시험 기록 |

## 시험 시나리오

- **C1** 한 폴더에 `orders.vl`, `orders.mobile.vl`, `orders-old.vl`, `orders.vsp`가 있으면 앞의 둘만 짝이다. `check orders.vsp`만 실행해도 디스크의 두 배치를 읽는다. 다른 폴더의 `orders.vl`은 짝이 아니다. `orders.mobile.vl`만 있어도 통과한다. 언어 서버는 열려 있는 배치의 저장 전 내용을 쓰고, 새 배치 파일이 생기거나 지워지면 열린 `.vsp`를 다시 검사한다.
- **C2** `uses "./orders.vl"`이 있는 문서는 그 줄에 오류 하나가 나고, 빠른 수정을 적용하면 그 줄이 없어진다. 짝 검사는 `uses`의 경로와 관계없이 이름으로 한다. `format`은 `uses` 줄을 지우지 않는다.
- **C3** 배치가 없는 `orders.vsp`는 오류 하나다. `orders.mobile.vl`의 `screen`만 다르면 그 파일 이름을 말하는 오류다. `orders.mobile.vsp`는 그 이름에 대한 오류 하나만 나고 `orders.vsp`를 말한다.
- **C4** `Button "Filter"`가 `orders.mobile.vl`에만 있을 때 `when "Filter" is pressed`는 통과하고 경고가 없다. `when "Fliter" is pressed`는 "Filter"를 제안하는 오류다. 두 배치에 있고 아무 `when`에도 없는 버튼은 한 번만 경고한다.
- **C5** 위의 폴더에서 `check '*'`는 `orders.vsp`의 두 배치와, `.vsp`가 없는 `orders-old.vl`을 보여 주고 종료 코드는 0이다.
- **C6** `init orders`는 지금처럼 두 파일을 만들고 `uses`를 쓰지 않는다. `init orders.mobile`은 `orders.mobile.vl`을 만들고, `orders.vsp`가 없을 때만 만들며, 있으면 건드리지 않고 그 `screen` 이름을 새 배치에 쓴다. 어느 쪽도 `orders.mobile.vsp`를 만들지 않는다. `orders.mobile.vl`의 초안 만들기는 `orders.vsp`를 만들고, 이미 있으면 나오지 않는다. `uses`는 자동완성에 없다.
- **C7** 예시의 전후 SVG가 바이트까지 같다. 새 예시의 `.vsp`는 한 배치에만 있는 요소를 적어도 하나 부른다.
- **C8** `Overlay "Delete order"`와 `Overlay "Edit order"`에 모두 `Button "Cancel"`이 있으면 `when "Cancel" is pressed`는 오류이고 `in`을 쓰라고 말한다. `when "Cancel" in "Delete order" is pressed`는 통과한다. `in "Delete ordr"`는 "Delete order"를 제안한다. `disable "Cancel" in "Edit order" when isSaving is true`가 통과한다. 화면과 `Overlay` 하나에 있는 문구는 `in` 없이도 통과한다. `when "Cancel" in "Delete order" is pressed`와 `when "Cancel" is pressed`가 함께 있으면 통과하고, 뒤의 줄은 "Edit order"의 것만 가리킨다. `when "Cancel" in "Delete order" is pressed`만 있으면 "Edit order"의 "Cancel"에 버튼 경고가 난다. `Overlay "A"`가 `orders.vl`에, `Overlay "B"`가 `orders.mobile.vl`에만 있으면 오류가 아니다. `when the screen in "A" opens`와 `when isDriving in "A" becomes true`는 오류다.
- **C9** `when "Cancel" ` 뒤와 `disable "Cancel" ` 뒤의 자동완성에 `in`이 있고, `in ` 뒤에는 그 문구가 있는 영역의 이름만 나온다. `format`을 두 번 적용해도 결과가 같다.
- **C12** 읽기: 파일 목록과 `.vsp`, 두 `.vl`을 주고 어느 배치에 동작이 적용되는지, 한 배치에만 있는 버튼이 실수인지, 배치를 하나 더할 때 무엇을 고치는지 묻는다. 쓰기: 이미 있는 화면에 모바일 배치 더하기, 새 화면 만들기, `uses`가 있는 옛 파일 고치기. PR 2의 읽기: 두 `Overlay`에 "Cancel"이 있을 때 `in`이 있는 줄과 없는 줄이 각각 무엇에 적용되는지. PR 2의 쓰기: 두 대화상자의 "Cancel"이 다르게 동작하는 화면.

테스트할 지점: `parseViewSpec`, `validatePair`, `formatViewSpec`, CLI `check`/`init`, 언어 서버 프로토콜, 문법 테스트.

## 제외

- 공통 배치를 끼워 넣는 요소(`Part`), 한 배치에만 적용되는 동작, 화면 크기 조건, `show`에서 요소 이름이나 `in`으로 좁히기.
- 옛 파일을 한꺼번에 고치는 명령. `CHANGELOG`에 무엇을 지우고 이름을 어떻게 맞추는지 적는다.
- 새 버전 배포와 웹사이트.

## PR 순서

| 순서 | 브랜치 | 내용 | 조건 |
| --- | --- | --- | --- |
| 1 | `feat/pair-by-name` | 이름으로 짝짓기, `uses` 제거 | C1–C7, C10–C12 |
| 2 | `feat/pair-by-name-in` | `in` | C8–C12 |

PR 1은 지금 유효한 `.vsp`를 모두 고치게 하므로 다음 버전은 `0.2.0`이다. 변경 기록은 `CHANGELOG.md`의 `## Unreleased`에 적는다.
