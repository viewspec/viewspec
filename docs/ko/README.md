<div align="center">
  <img src="../images/logo.png" alt="" width="112">
  <h1>ViewSpec</h1>
  <p>화면을 텍스트로 한 번만 적어 모든 플랫폼에서 씁니다.<br>사람은 검토하고, AI 코딩 에이전트는 그대로 구현합니다.</p>
  <p>
    <a href="https://www.npmjs.com/package/@viewspec/cli"><img src="https://img.shields.io/npm/v/%40viewspec%2Fcli?label=npm&amp;color=CB3837&amp;logo=npm" alt="npm version"></a>
    <a href="https://marketplace.visualstudio.com/items?itemName=viewspec.viewspec-vscode"><img src="https://img.shields.io/badge/VS_Code-Marketplace-0078D4?logo=data:image/svg%2Bxml;base64,PHN2ZyBmaWxsPSJ3aGl0ZSIgcm9sZT0iaW1nIiB2aWV3Qm94PSIwIDAgMjQgMjQiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI%2BPHBhdGggZD0iTTIzLjE1IDIuNTg3TDE4LjIxLjIxYTEuNDk0IDEuNDk0IDAgMCAwLTEuNzA1LjI5bC05LjQ2IDguNjMtNC4xMi0zLjEyOGEuOTk5Ljk5OSAwIDAgMC0xLjI3Ni4wNTdMLjMyNyA3LjI2MUExIDEgMCAwIDAgLjMyNiA4Ljc0TDMuODk5IDEyIC4zMjYgMTUuMjZhMSAxIDAgMCAwIC4wMDEgMS40NzlMMS42NSAxNy45NGEuOTk5Ljk5OSAwIDAgMCAxLjI3Ni4wNTdsNC4xMi0zLjEyOCA5LjQ2IDguNjNhMS40OTIgMS40OTIgMCAwIDAgMS43MDQuMjlsNC45NDItMi4zNzdBMS41IDEuNSAwIDAgMCAyNCAyMC4wNlYzLjkzOWExLjUgMS41IDAgMCAwLS44NS0xLjM1MnptLTUuMTQ2IDE0Ljg2MUwxMC44MjYgMTJsNy4xNzgtNS40NDh2MTAuODk2eiIvPjwvc3ZnPg%3D%3D" alt="VS Code Marketplace"></a>
    <a href="https://open-vsx.org/extension/viewspec/viewspec-vscode"><img src="https://img.shields.io/badge/Open_VSX-extension-C160EF?logo=eclipseide&amp;logoColor=white" alt="Open VSX"></a>
    <a href="https://github.com/viewspec/viewspec/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/viewspec/viewspec/ci.yml?branch=main&amp;label=CI&amp;logo=githubactions&amp;logoColor=white" alt="CI status"></a>
    <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-3DA639?logo=opensourceinitiative&amp;logoColor=white" alt="MIT license"></a>
  </p>
  <p><a href="../../README.md">English</a> · <a href="https://viewspec.github.io/ko/">웹사이트</a> · <a href="#빠른-시작">빠른 시작</a> · <a href="#에디터">에디터</a> · <a href="#문서">문서</a> · <a href="#기여">기여</a></p>
</div>

흔한 화면인데도 AI에게 설명하려면 말이 길어질 때가 있습니다. *"전송 버튼을 입력창 안 오른쪽 아래에 고정해 줘. 입력창은 글을 따라 커지되 여섯 줄까지만 커지고, 그다음부터는 스크롤되게…"* ViewSpec에서는 `pin=bottom-right`와 `lines=1-6`이면 됩니다.

```vl
screen "Message Composer"

View
  Form
    TextArea "Message" label=hidden placeholder="Ask anything" lines=1-6
      Button "Add files" label=hidden pin=bottom-left
        Icon "plus"
      Button "Send" label=hidden pin=bottom-right
        Icon "arrow-up"
```

<img src="../images/message-composer.svg" alt="아래쪽 양 모서리에 버튼이 있는 메시지 입력창 와이어프레임">

화면 하나를 작은 파일 두 개로 적습니다. 두 파일 모두 플랫폼, 프레임워크, UI 라이브러리를 정하지 않습니다. 그것은 구현할 때 사람이 고릅니다.

| 파일 | 적는 것 | 예 |
| --- | --- | --- |
| `.vl` (ViewLayout) | 사용자가 보는 것 | `Button "Send" pin=bottom-right` |
| `.vsp` (ViewSpec) | 화면이 하는 일 | `when "Send" is pressed` |

파일 이름이 짝을 정합니다. `chat.vsp`는 `chat.vl`, 그리고 `chat.mobile.vl` 같은 같은 화면의 다른 배치와 짝입니다.

## 사용 예시

### 새 메시지를 따라가는 채팅

사용자가 위로 스크롤하기 전까지 목록은 최신 메시지에 머뭅니다. 위로 올라가면 돌아오는 버튼이 나타납니다.

```vl
screen "Chat"

View
  Scroll vertical height=md follow=end
    List "Messages" label=hidden
      Text "How do I reset it?"
      Text "Press and hold the button for five seconds."
      Text "The light blinks now."
      Text "Good. Let go, and it starts again."
    Button "Latest messages" pin=bottom
      Icon "arrow-down"
```

<img src="../images/chat.svg" alt="아래쪽에 Latest messages 버튼이 있는 채팅 와이어프레임">

```vsp
screen "Chat"

resource Messages

show each item in Messages like the samples in "Messages"
show "Latest messages" when "Messages" is not at the end

when "Messages" is scrolled to the start
  do load earlier messages and keep the message being read in place

when "Latest messages" is pressed
  do scroll to the last message
```

### 머리글과 첫 열이 고정된 표

```vl
screen "Payments Table"

View
  Scroll vertical height=sm
    Scroll horizontal
      Table "Payments" label=hidden
        Row header pin=top
          Text "Customer" pin=left
          Text "Email"
          Text "Status"
          Text "Amount"
        Row
          Text "Ken"
          Text "ken@example.com"
          Text "Paid"
          Text "$316.00"
        Row
          Text "Abe"
          Text "abe@example.com"
          Text "Paid"
          Text "$242.00"
        Row
          Text "Silas"
          Text "silas@example.com"
          Text "Failed"
          Text "$874.00"
        Row
          Text "Carmella"
          Text "carmella@example.com"
          Text "Paid"
          Text "$721.00"
```

<img src="../images/payments-table.svg" alt="세 번째 행 아래에서 잘린 결제 표 와이어프레임">

굵은 선은 제자리에 머무는 요소를 뜻합니다.

더 많은 예시로 [일상적인 패턴 10개](../../examples/patterns/README.md), [shadcn/ui의 모든 컴포넌트](../../examples/shadcn/README.md), 그리고 [로그인](../../examples/login)과 [상품 목록](../../examples/ecommerce) 같은 전체 화면이 있습니다. [주문 목록](../../examples/orders)은 모바일 배치와 데스크톱 배치, 그리고 `.vsp` 하나로 된 화면입니다.

## 빠른 시작

Node.js 22 이상이 필요합니다.

```bash
npm install --global @viewspec/cli
viewspec init screens/login --template form
viewspec preview screens/login.vl
```

`init`은 템플릿으로 `login.vl`을 만들고, 그 화면에 맞는 `login.vsp` 초안도 만듭니다. `viewspec init screens/login.mobile`은 같은 화면의 다른 배치 `login.mobile.vl`을 더합니다. `preview`는 와이어프레임을 보여 주는 로컬 주소를 출력하고, 저장할 때마다 화면을 갱신합니다.

다른 사람에게 넘기기 전에 파일을 검사합니다.

```bash
viewspec check "screens/**/*.{vl,vsp}"
```

`check`는 틀린 위치를 알려 주고, `.vsp`가 가리키는 이름이 그 화면의 어느 배치에도 없으면 그것도 알려 줍니다. `.vsp`마다 어떤 배치와 함께 읽었는지도 출력합니다.

### AI 에이전트에게 설치 맡기기

코딩 에이전트에 아래 내용을 붙여 넣습니다.

```text
ViewSpec을 설치해 줘.

1. Node.js 22 이상이 있는지 확인하고 실행해 줘: npm install --global @viewspec/cli
2. 내가 쓰는 에디터를 물어보고 설정해 줘.
   - VS Code: 확장 viewspec.viewspec-vscode 설치
   - Neovim: https://raw.githubusercontent.com/viewspec/viewspec/main/editors/neovim/README.md 를 따라 설정
   - Zed: https://github.com/viewspec/viewspec 를 clone하고 https://raw.githubusercontent.com/viewspec/viewspec/main/editors/zed/README.md 를 따라 설정.
     Zed에서 내가 직접 해야 하는 단계는 알려 줘
   - 다른 에디터: https://raw.githubusercontent.com/viewspec/viewspec/main/docs/editor-support.md 를 따라 설정
3. 네가 파일을 작성할 수 있도록 ViewSpec 스킬을 설치해 줘: npx skills add viewspec/viewspec
4. 새 임시 폴더에서 실행해 줘: viewspec init login --template form
   이어서 실행해 줘: viewspec check login.vl login.vsp
   파일에 문제가 없으면 오류 없이 0으로 끝나.
5. 설치한 것, 바꾼 것, 검사 결과를 알려 줘.

설정 파일을 바꾸거나 다른 것을 설치하기 전에는 먼저 물어봐 줘.
```

### AI 에이전트로 작성하고 구현하기

[ViewSpec 스킬](../../skills/viewspec/SKILL.md)은 코딩 에이전트에게 두 언어를 가르칩니다. Claude Code, Codex, Cursor처럼 스킬을 읽는 에이전트에서 쓸 수 있습니다.

```bash
npx skills add viewspec/viewspec
```

화면을 말로 설명하고, 와이어프레임을 검토합니다.

```text
screens/checkout을 ViewSpec으로 작성해 줘. 왼쪽 주문 목록은 스크롤되고, 합계와 결제 버튼은 항상 보이고, …
```

그다음 플랫폼을 알려 줍니다.

```text
screens/checkout.vl과 screens/checkout.vsp를 SwiftUI로 구현해 줘.
```

같은 두 파일로 웹 페이지, 모바일 앱, 데스크톱 앱, 터미널 화면을 만들 수 있습니다. 요청에서 플랫폼 이름만 바꾸면 됩니다. 스킬을 읽지 못하는 에이전트에는 "먼저 https://raw.githubusercontent.com/viewspec/viewspec/main/docs/agents/agent-guide.md 를 읽어 줘."를 덧붙입니다.

## 에디터

설명이 붙은 자동완성, 입력 중 오류 표시, 수정 제안, 포맷, 구문 강조를 제공합니다.

- [VS Code](../../editors/vscode/README.md)
- [Neovim](../../editors/neovim/README.md)
- [Zed](../../editors/zed/README.md)
- [language server client가 있는 다른 에디터](editor-support.md#다른-에디터)

문법을 몰라도 시작할 수 있습니다. 빈 `.vl` 파일에서는 템플릿을, 빈 `.vsp` 파일에서는 레이아웃으로 만든 초안을 제안합니다.

## ViewSpec이 아닌 것

프로그래밍 언어, UI 런타임, 코드 생성기, 디자인 시스템이 아닙니다. ViewSpec은 의도를 적습니다. 색, 정확한 크기, 컴포넌트는 화면을 구현하는 프로젝트가 정합니다.

원본은 `.vl`과 `.vsp` 파일입니다. 와이어프레임은 원본에서 그려 낸 그림일 뿐입니다.

## 문서

- [ViewSpec을 왜 만들었나](why.md): 풀려는 문제, 지키는 원칙, 쓰지 않아도 되는 때
- [ViewLayout](viewlayout-spec.md), [ViewSpec](viewspec-spec.md): 두 언어의 모든 단어
- [에이전트 가이드](agents/agent-guide.md), [해석 가이드](interpretation-guide.md): 파일을 읽는 방법
- [렌더링 가이드](rendering-guide.md): 와이어프레임을 그리는 방법
- [결정 기록](../../DECISIONS.md)(영어): 언어를 이렇게 만든 이유
- [변경 기록](../../CHANGELOG.md)(영어)

## 패키지

| 패키지 | 내용 | npm |
| --- | --- | --- |
| [`@viewspec/cli`](../../packages/cli/README.md) | `viewspec` 명령 | [![npm의 @viewspec/cli](https://img.shields.io/npm/v/%40viewspec%2Fcli?label=npm&color=CB3837&logo=npm)](https://www.npmjs.com/package/@viewspec/cli) |
| [`@viewspec/core`](../../packages/core/README.md) | 파서, 검사, 포매터 | [![npm의 @viewspec/core](https://img.shields.io/npm/v/%40viewspec%2Fcore?label=npm&color=CB3837&logo=npm)](https://www.npmjs.com/package/@viewspec/core) |
| [`@viewspec/renderer-svg`](../../packages/renderer-svg/README.md) | 와이어프레임 | [![npm의 @viewspec/renderer-svg](https://img.shields.io/npm/v/%40viewspec%2Frenderer-svg?label=npm&color=CB3837&logo=npm)](https://www.npmjs.com/package/@viewspec/renderer-svg) |
| [`@viewspec/language-server`](../../packages/language-server/README.md) | 에디터 기능 | [![npm의 @viewspec/language-server](https://img.shields.io/npm/v/%40viewspec%2Flanguage-server?label=npm&color=CB3837&logo=npm)](https://www.npmjs.com/package/@viewspec/language-server) |
| [`@viewspec/syntax-textmate`](../../grammars/textmate/README.md) | TextMate grammar | [![npm의 @viewspec/syntax-textmate](https://img.shields.io/npm/v/%40viewspec%2Fsyntax-textmate?label=npm&color=CB3837&logo=npm)](https://www.npmjs.com/package/@viewspec/syntax-textmate) |

## 기여

```bash
pnpm install
pnpm run check
```

먼저 [기여 가이드](community/contributing.md)와 [AI 기여 정책](community/ai-contribution-policy.md)을 읽어 주세요. 참여하는 모든 사람은 [행동 강령](community/code-of-conduct.md)을 지킵니다.

- 질문, 아이디어, 버그: [지원](community/support.md)
- 취약점: [보안 정책](community/security.md)
- 결정하는 방법: [거버넌스](community/governance.md)

첫 버전의 상당 부분은 Claude Code로 작성했습니다.

[MIT](../../LICENSE)
