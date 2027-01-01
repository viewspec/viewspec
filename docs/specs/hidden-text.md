# 화면에 그리지 않는 `Text`

Issue: #32

## 배경

화면 낭독기 같은 보조 기술만 읽는 글을 `.vl`에 적을 수 없다. `label=hidden`은 요소의 이름을 남기지만 `Text`는 받지 않는다. 그래서 그런 글은 `.vsp`의 `do` 줄에 적히거나 빠지고, `check`가 확인하지 못한다.

## 범위

- `Text`에 `label=hidden`을 허용한다. 새 단어는 만들지 않는다.
- `label=hidden`의 뜻을 문서에서 바로잡는다.
- 하지 않는 것: 이름 없는 `Progress`, 읽어 주는 시점을 적는 문법, `Icon`과 `Image`의 `label=hidden`, 빈 글이나 숨긴 `Text`를 누르는 `when`을 막는 검사.

## 완료 조건

| | 조건 | 시나리오 | 증명 |
| --- | --- | --- | --- |
| T1 | `Text "…" label=hidden`은 `check`를 통과한다. `size`, `width`, `lines`, `pin`과 함께 써도 된다 | `View` 안에 숨긴 `Text`가 있을 때 `check`하면 오류가 없다. `label=visible`이면 지금처럼 오류다 | core 테스트 |
| T2 | `Input`과 `TextArea` 안의 숨긴 `Text`에는 `pin`이 필요 없다. 보이는 `Text`에는 지금처럼 필요하다 | `Input` 안에 `pin` 없는 숨긴 `Text`가 있을 때 `check`하면 오류가 없고, `label=hidden`을 지우면 `vl.pin.required`다 | core 테스트 |
| T3 | wireframe은 숨긴 `Text`를 그리지 않고, 자리와 앞뒤 간격, SVG의 `<title>`도 남기지 않는다 | 두 `Text` 사이에 숨긴 `Text`가 있을 때 그리면 숨긴 `Text`가 없는 그림과 같다 | renderer-svg 테스트, 캡처 |
| T4 | `Button`, `Link`, `Option` 안에서도 그리지 않는다. `List`의 글머리표와 `peek`의 자식 수에 넣지 않는다 | 각 요소에 숨긴 `Text`를 더해도 그림이 같다 | renderer-svg 테스트 |
| T5 | `Row`의 직접 자식이면 빈 칸으로 남는다 | 둘째 칸이 숨긴 `Text`일 때 그리면 셋째 칸의 자리가 그대로다 | renderer-svg 테스트, 캡처 |
| T6 | `.vsp`의 `show`는 숨긴 `Text`를 다른 `Text`처럼 가리킨다 | 숨긴 `Text`의 글로 `show … when`을 쓰면 오류가 없고, 글이 다르면 오류다 | core 테스트(지금도 통과할 수 있다) |
| T7 | 자동완성이 `Text` 뒤에 `label=`을 제안하고, 고르면 `label=hidden`이 들어간다 | `Text "A" ` 뒤에서 완성을 부른다 | `packages/cli/src/lsp.test.ts` |
| T8 | 이름 없는 `Progress`는 계속 오류다 | `Progress value=40`을 `check`하면 `string.quoted`다 | core 테스트(지금도 통과한다) |
| T9 | 두 언어의 명세와 해석 안내, 렌더링 안내, skill, `AGENTS.md`가 아래 "문서가 말할 것"과 맞는다 | - | diff, 문서 테스트 |
| T10 | ADR-046과 CHANGELOG `Unreleased`가 있다 | - | diff |

숨긴 `Text`만 든 `Stack`은 빈 `Stack`처럼 그린다.

## 문서가 말할 것

- 숨긴 `Text`는 그리지 않고 보조 기술에 전하는 글이다.
- 다른 요소의 숨긴 이름은 그 요소가 무엇인지 말한다. 옆의 글이 같은 내용을 말하면 구현은 보조 기술에서 그 요소를 건너뛸 수 있다.
- `show`는 글이 있는 때를 말한다. 글을 읽어 주라는 뜻이 아니므로, 알림은 `do`로 적는다. 글이 "보이는" 때라고 한 곳은 숨긴 글에도 맞게 고친다.
- `Input`과 `TextArea` 안의 요소에 `pin`이 필요하다는 규칙에 숨긴 `Text`의 예외를 적는다.

## ADR-046에 적을 것

- `.vl`은 보이는 것을 적는다는 정의는 그대로다. 숨긴 `Text`는 어느 플랫폼에서든 사용자가 받는 내용이고, 적는 데 행동, 값, 데이터, 실패가 필요 없어 `.vl`에 속한다(ADR-037).
- 거절한 대안: 이름 없는 `Progress`(보조 기술이 건너뛸지는 구현이 정하고, 빠뜨린 이름을 `check`가 찾지 못하게 된다), `decorative` 속성(같은 이유), `do` 줄만 쓰기(글을 확인할 수 없다).
