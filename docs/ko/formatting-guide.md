# 포매팅 가이드

포매팅은 의미를 바꾸지 않고 읽기 쉽게 만들기 위한 것입니다.

## 기본 규칙

- LF line ending
- UTF-8
- 들여쓰기 한 단계는 공백 두 칸
- 탭 금지
- trailing whitespace 제거
- 파일 끝에는 newline 하나
- 선언과 child 순서 보존
- field, action, outcome을 알파벳순으로 재정렬하지 않음

## 빈 줄

top-level declaration 사이에는 빈 줄을 둡니다.

```vsp
screen "Login"

uses "./login.vl"

form LoginForm @login
  ...

state
  ...

action login
  ...
```

## 줄바꿈

- 한 줄에 한 문장만 적습니다. 문장을 다음 줄로 이어 쓰는 문법은 없습니다.
- 긴 줄도 나누지 않습니다. 화면에서 접는 일은 에디터가 하고, formatter는 줄을 나누지 않습니다.
- top-level 선언 사이에는 빈 줄을 하나 둡니다. 이어지는 `show` 줄은 붙여 두고, 이어지는 `disable` 줄도 붙여 둡니다.
- 안쪽 줄 사이에는 빈 줄을 두지 않습니다. 뜻은 순서와 들여쓰기가 나타냅니다.

들여쓰기 오류는 `viewspec check`가 알려 줍니다. 줄바꿈은 `viewspec format --check`로 확인하고 `viewspec format --write`로 고칩니다.

## 구문 강조

| 색을 구분하는 것 | 이유 |
| --- | --- |
| 문장 구조(`when`, `show`, `state`, `is pressed`) | 문장의 뼈대가 보인다 |
| 단계(`open`, `update`, `do`) | 잘못 쓰면 설명 색으로 바뀌어 바로 보인다 |
| 큰따옴표 텍스트 | 화면에 보이는 글자이며 `.vl`과 같은 색이다 |
| 값과 타입 | 선언한 이름을 구분한다 |
| `do` 뒤의 말 같은 설명 | 주석처럼 흐리게 보인다 |

## 문자열

visible string과 path는 큰따옴표를 사용합니다.

```vl
Text "Welcome"
```

```vsp
uses "./login.vl"
message "Invalid email or password"
transition "Home"
```

## Formatter 제약

Formatter는 다음을 할 수 있습니다.

- indentation normalize
- trailing whitespace 제거
- blank line normalize
- 단어 사이의 여러 공백을 하나로 줄이기(따옴표 안은 그대로 두고, 닫히지 않은 따옴표가 있는 줄은 고치지 않음)
- double quote 보존
- 이어지는 `show` 줄, 이어지는 `disable` 줄 붙여 두기

들여쓰기 오류가 있는 문서는 의도한 계층을 알 수 없으므로 그대로 둡니다.

Formatter는 다음을 하면 안 됩니다.

- identifier rename
- string 변경
- declaration reorder
- missing behavior 추가
- label 추론
- action merge/split
- layout semantic 변경
