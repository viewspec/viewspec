# 릴리스와 배포

ViewSpec은 공개 패키지 버전에 CalVer를 사용합니다.

## 버전 형식

형식:

```text
YYYY.M.PATCH
```

예:

- `2026.7.0`
- `2026.7.1`
- `2026.8.0`

`PATCH`는 해당 월의 첫 릴리스에서 `0`으로 시작하고, 같은 달 추가 릴리스마다 증가합니다.

## 패키지 매니저

pnpm을 사용합니다.

```bash
pnpm install
pnpm run check
```

## 첫 릴리스 전에

- GitHub 조직 `viewspec`과 npm 조직 `viewspec`이 프로젝트 소유입니다. 설치 안내가 두 곳의 코드를 실행하게 하기 때문입니다.
- 저장소가 공개되어 있습니다. npm provenance에 필요합니다.
- `viewspec/viewspec.nvim` 저장소가 있고 커밋이 하나 이상 있습니다.
- 이 저장소에 secret `NEOVIM_DEPLOY_KEY`가 있습니다. `viewspec.nvim`에 쓰기 권한이 있는 deploy key의 비밀 키입니다.
- `editors/zed/extension.toml`의 `rev` 두 곳이 이 저장소의 커밋을 가리킵니다. 새 기록으로 시작한 저장소라면 첫 커밋을 가리키게 바꾸는 두 번째 커밋이 필요합니다.
- [Visual Studio Marketplace](https://marketplace.visualstudio.com/manage)와 [Open VSX](https://open-vsx.org)에 게시자 `viewspec`이 있습니다.
- Visual Studio Marketplace에 워크플로를 신뢰하는 trusted publishing 정책이 있습니다. [게시자 관리 페이지](https://marketplace.visualstudio.com/manage)에서 게시자 `viewspec`을 열고 **Trusted Publishing** → **Create**를 누릅니다. **Policy name**은 알아보기 쉬운 아무 이름, **Repository owner**는 `viewspec`, **Repository**는 `viewspec`, **Workflow**는 `publish.yml`로 하고 **Environment**는 비워 둔 뒤 **Create**를 누릅니다.
- 이 저장소에 secret `OVSX_PAT`가 있습니다. `viewspec` namespace에 배포할 수 있는 계정의 [Open VSX access token](https://open-vsx.org/user-settings/tokens)입니다.

## npm 권한

**Publish** 워크플로에는 npm 토큰이 없습니다. npm이 [trusted publishing](https://docs.npmjs.com/trusted-publishers)으로 워크플로 자체를 신뢰합니다. 패키지마다 한 번 설정합니다. `npm login`으로 로그인하고 npm 11.15.0 이상을 사용합니다.

```bash
for name in cli core language-server renderer-svg syntax-textmate; do
  npm trust github "@viewspec/$name" --file publish.yml --repo viewspec/viewspec --allow-publish --yes
  sleep 2
done
```

릴리스하는 날에 설정합니다. 2일 안에 배포에 성공하지 않으면 npm이 설정을 만료시킵니다. `npm trust list @viewspec/cli`로 확인합니다.

새 패키지는 npm에 먼저 있어야 워크플로를 신뢰하게 할 수 있으므로, 첫 버전은 직접 배포합니다.

## 릴리스

1. 문서를 뺀 모든 곳의 이전 버전을 새 버전으로 바꿉니다. `git grep -F "<이전 버전>"`으로 파일을 찾습니다. `pnpm-lock.yaml`은 바꾸지 않습니다. 파서에도 버전이 들어 있으므로 `pnpm --filter tree-sitter-common generate`를 실행합니다.
2. [CHANGELOG.md](../../../CHANGELOG.md)의 항목을 새 버전 아래로 옮깁니다.
3. `pnpm run check`와 `pnpm -r publish --dry-run --access public --no-git-checks`를 실행하고 `main`에 병합합니다.
4. grammar가 바뀌었으면 `editors/zed/extension.toml`의 `rev` 두 곳을 그 변경이 들어 있는 `main`의 커밋으로 바꿉니다. Zed가 그 커밋에서 Tree-sitter grammar를 내려받습니다.
5. `main`에서 **Publish** 워크플로를 실행합니다. npm 패키지를 배포하고, `CHANGELOG.md`의 항목으로 태그와 GitHub 릴리스를 만들고, Neovim 확장을 `viewspec.nvim`에 복사하고, VS Code 확장을 Visual Studio Marketplace와 Open VSX에 배포합니다. 이미 배포한 것은 건너뛰므로 실패하면 다시 실행해도 됩니다.
6. 24시간이 지나면 [viewspec.github.io](https://github.com/viewspec/viewspec.github.io)의 `@viewspec/core`와 `@viewspec/renderer-svg`를 새 버전으로 올립니다. 웹사이트가 그 버전을 보여 줍니다. 그 전에는 웹사이트 워크플로의 설치가 실패합니다. 배포한 지 24시간이 안 된 패키지가 lockfile에 있으면 pnpm이 거부하기 때문입니다.

`"private": true`인 패키지는 배포하지 않습니다.

## 에디터 확장

**VS Code.** 워크플로가 처리합니다. `.vsix`를 한 번 만들어 실행의 artifact `vsix`로 남기고, 그 파일을 두 마켓에 올립니다. 두 마켓의 job은 서로 의존하지 않으며, npm 패키지, 릴리스, Neovim 복사도 이 job들에 의존하지 않습니다. 이미 올라간 버전은 건너뛰므로 실패한 job은 다시 실행하면 됩니다. Open VSX가 버전이 이미 게시되었지만 아직 활성화되지 않았다고 하면 업로드는 성공한 것이므로, Open VSX가 활성화할 때까지 기다립니다. 계속 비활성 상태이면 Open VSX 지원팀에 문의합니다.

손으로 배포할 때는 artifact를 내려받거나, 다음 명령으로 `editors/vscode`에 파일을 만듭니다.

```bash
pnpm --filter viewspec-vscode run package
```

한 번 설치해 봅니다. Visual Studio Marketplace에는 [게시자 관리 페이지](https://marketplace.visualstudio.com/manage)에서 파일을 업로드합니다. Open VSX에는 다음 명령을 실행합니다. 토큰은 명령이 묻습니다.

```bash
pnpm dlx ovsx@1.5.0 publish <.vsix 경로>
```

**Neovim.** 워크플로가 처리합니다. `editors/neovim/assemble.sh <폴더>`를 실행하면 같은 파일을 로컬에서 만들 수 있습니다.

**Zed.** [zed-industries/extensions](https://github.com/zed-industries/extensions)에 `path = "editors/zed"`로 `viewspec`을 추가하거나 갱신하는 pull request를 엽니다. 버전은 `extension.toml`과 같아야 합니다. [배포 안내](https://zed.dev/docs/extensions/developing-extensions)를 따릅니다. Zed가 검토합니다.
