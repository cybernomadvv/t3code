> [!NOTE]
> **Custom Fork (`custom/main`) — 热插拔插件化增强版**
>
> 本仓库基于官方 [pingdotgg/t3code](https://github.com/pingdotgg/t3code) 进行轻量化扩展维护：`main` 分支保持与官方上游纯净同步，所有自定义功能均以**热插拔插件架构**维护在 `custom/main` 分支，最小化对官方核心源码的侵入。

## Custom Fork 新增功能（`custom/main`）

### 1. 轻量插件宿主与热插拔管理（Settings → Extensions）

- **最小侵入插槽系统**：在官方宿主中仅预留通用插槽（`sidebar.left`、`workspace.top`、`workspace.layout`、`workspace.overlay`、`settings.panel`）与通用右侧栏面板类型 `kind: "plugin"`。
- **运行时免重启启停**：在 **Settings → Extensions** 中可随时热启用 / 热禁用任意插件，禁用时自动清理监听器并保留插件数据。
- **故障隔离与安全模式**：每个插件包裹独立 `PluginErrorBoundary`，异常时自动降级回原生界面；支持 `?safeMode=1` 或设置页一键开启安全模式。

### 2. 1~4 格可拖动分屏工作区（`workspace-tabs` 插件）

- **自由二叉树分屏**：支持 1、2、3、4 格任意横纵嵌套分屏，所有分隔线支持拖拽平滑调整尺寸；关闭某格最后一个标签自动折叠释放空间。
- **多源双向拖拽与五区落点预览**：
  - 从左侧边栏拖出任意已有会话（Thread / 子代理）拖入主分屏；
  - 从右侧边栏（Right Panel）拖出任意标签页（Markdown 编辑器、文件、Diff、终端、子代理等）拖入主分屏，并支持拖回 Right Panel；
  - 主分屏格内拖拽排序、格间互拖重组；满 4 格时自动降级为「加入到目标格标签栏」。
- **与原生会话显示一致**：实时同步项目图标、会话标题、运行/未读状态与完整面包屑提示；草稿（Draft）与 `New Thread` 不进入标签栏，无真实会话或全部关闭后自动隐藏标签栏。

#### 如何操作某一格

单格时沿用 T3 原生窗口控件。分成 2～4 格后，每格标签栏右端有两个并排的按钮：

- **会话详情**：点击后，设备名称上方有两个操作。**最大化 / 还原**让当前整格占满主区，再次点击恢复原有分屏比例；**终端**展开或收起本格底部的命令行。
- **右侧面板**：单击即可展开或收起本格右栏，无需先打开会话详情。例如，在左格查看文件时，右格仍可继续聊天。

独立的 Markdown 和文件格也有这个入口。若多个格来自同一会话，它们共享该会话的终端和右侧栏内容；在另一格打开时，对应面板会移到那一格。

收起左侧栏时，首个标签会为展开按钮留出空间。切换标签会跳过重复导航，侧栏宽度变化时复用分屏内容，减少重复渲染。

### 3. Markdown 编辑器（`markdown-editor` 插件）

- **双入口**：支持从左侧边栏快捷打开（会话页直接开关右侧栏 Markdown 标签页，非会话页进入独立 `/notes` 页面）或从右侧栏 `+` 菜单新建。
- **多笔记拖动分页**：支持新建、双击或右键重命名、`@dnd-kit/sortable` 水平拖动排序、复制、关闭/关闭其他/关闭右侧。
- **编辑 / 分屏 / 实时预览**：内置常用 Markdown 工具栏，预览复用 T3 原生 `ChatMarkdown`（支持代码高亮、表格、Mermaid、交互式勾选任务列表）。
- **自定义保存路径与本地写入**：右键笔记标签或点击底部路径栏可自定义保存目录（支持桌面端原生文件夹选择），并直接通过 `projects.writeFile` 将 `<自定义名称>.md` 写入本地磁盘。

### 4. 本地构建与部署到本机 T3 Code 桌面端

```bash
# 1. 构建前端产物
corepack pnpm --filter @t3tools/web build

# 2. 将 apps/web/dist 同步到本地自定义前端目录（如 ~/.t3-custom/frontend，可排除 *.map）
# 3. 在 ~/.t3/userdata/desktop-settings.json 中配置：
#    "customFrontend": { "directory": "C:\\Users\\<User>\\.t3-custom\\frontend" }
# 重启 T3 Code 即可生效，且官方安装包 server.asar / app.asar 保持原样，可随时一键回退内置前端。
```

### 5. 同步官方上游更新

```bash
git checkout main
git fetch upstream
git merge --ff-only upstream/main
git push origin main

git checkout custom/main
git merge main   # 或 git rebase main
```

---

<p align="center">
  <a href="https://t3.codes">
    <img src="./assets/prod/t3-black-web-icon-192x192.png" width="80" height="80" alt="T3 Code logo" />
  </a>
</p>

<h1 align="center">T3 Code</h1>

<p align="center">The open-source control plane for coding agents.</p>

<p align="center">
  <a href="https://t3.codes/download"><strong>Download</strong></a> ·
  <a href="https://apps.apple.com/us/app/t3-code-remote-claude-more/id6787819824">iOS</a> ·
  <a href="https://play.google.com/store/apps/details?id=com.t3tools.t3code">Android</a> ·
  <a href="https://app.t3.codes">Web</a> ·
  <a href="./docs/README.md">Docs</a> ·
  <a href="https://discord.gg/jn4EGJjrvv">Discord</a>
</p>

<p align="center">
  <a href="https://t3.codes">
    <img src="./.github/readme/hero.webp" width="100%" alt="T3 Code on desktop with a finished Claude thread, next to the phone app asking to approve a command from Codex" />
  </a>
</p>

T3 Code runs the coding agents on your machine and gives them one fast interface. Start a thread at your desk, then approve the next step from your phone.

It works with Claude Code, Codex, OpenCode, Grok Build, Antigravity, Kiro, Pi, Muse Code, fx, GitHub Copilot, and any [ACP](./docs/user/providers-acp.md) agent. If an agent is set up on your computer, T3 Code can control it.

## What you get

- **Your subscriptions.** T3 Code does not resell tokens. It drives the agents you are already signed in to.
- **Every agent in one place.** Change models in the middle of a thread. Let Claude hand a task to Codex.
- **Desktop, web, and phone.** One server, and every client shows the same threads. There are apps for iOS and Android.
- **Remote ready.** Run agents on any machine. Connect over your local network, Tailscale, or [T3 Connect](./docs/user/remote-access.md).
- **Git built in.** Each thread can work in its own worktree. Review the diff, then commit, push, and open a pull request with one button.
- **Fast.** Performance is a feature here. We measure it, and we treat a dropped frame as a bug.
- **Open.** Source code is MIT licensed. If you don't like something, fork it under your own branding (see [Trademarks and forks](#trademarks-and-forks)).

## Install

### Desktop app

[Download T3 Code](https://t3.codes/download) for macOS, Windows, or Linux. You can also use a package manager:

| Platform       | Command                                                              |
| -------------- | -------------------------------------------------------------------- |
| macOS          | `brew install --cask t3-code`                                        |
| Windows        | `winget install T3Tools.T3Code` or `scoop install extras/t3code`     |
| Arch Linux     | `yay -S t3code-bin`                                                  |
| Nix            | `nix profile add github:NixOS/nixpkgs/nixos-unstable#t3code`         |
| Debian, Ubuntu | `.deb` from [Releases](https://github.com/pingdotgg/t3code/releases) |

If you haven't added the Extras bucket, run `scoop bucket add extras` before installing with Scoop.

### Command line

This installs the `t3` command. Run `t3` to start the server and open the web app.

```bash
curl -fsSL https://t3.codes/install.sh | sh
```

On Windows, in PowerShell:

```powershell
irm https://t3.codes/install.ps1 | iex
```

To try it once without an install, run `npx t3@latest`.

### Phone

Get the app from the [App Store](https://apps.apple.com/us/app/t3-code-remote-claude-more/id6787819824) or [Google Play](https://play.google.com/store/apps/details?id=com.t3tools.t3code). Then follow [remote access](./docs/user/remote-access.md) to connect it to your computer.

### Sign in to an agent

T3 Code needs one agent that is installed and signed in. For example, install [Claude Code](https://claude.com/product/claude-code) and run `claude auth login`, or install [Codex CLI](https://developers.openai.com/codex/cli) and run `codex login`.

[Provider setup](./docs/user/install.md#providers) has the steps for each agent. [Install T3 Code](./docs/user/install.md) covers nightly builds, AppImage, WSL, and NixOS.

## "Wait, what are you selling me?"

Nothing. We built T3 Code because we wanted the best possible development experience with agents. We were inspired by existing solutions like the Codex desktop app, Conductor, Claude Desktop and Cursor Glass, but none met our bar.

We wanted something performant, remote-ready, and truly open. If we ever go the wrong direction, we want you to have everything you need to fork the source code and build the tool that you want, under your own name and branding.

## Documentation

- [Install and first run](./docs/user/install.md)
- [Remote access from a phone or another machine](./docs/user/remote-access.md)
- [Permission modes](./docs/user/permission-modes.md)
- [Source control](./docs/user/source-control.md)
- [Connect outside agents over MCP](./docs/user/outside-agents.md)
- [FAQ](./docs/user/faq.md)

[All docs](./docs/README.md) has the full list.

## Contributing

We have limited review capacity. Small, focused fixes are the most likely to be merged. Features need an approved discussion first.

- Read [CONTRIBUTING.md](./CONTRIBUTING.md) before you report a bug or open a pull request.
- Put feature requests in [Ideas](https://github.com/pingdotgg/t3code/discussions/categories/ideas).
- Build from source with the [development runbook](./docs/operations/00_development.md#first-checkout). The [architecture overview](./docs/internals/01_architecture.md) explains how it works.
- Get help in [Discord](https://discord.gg/jn4EGJjrvv).

## License

The source code in this repository is licensed under the [MIT License](./LICENSE).

## Trademarks and forks

The MIT license applies **only to the source code**. It does not grant any rights to T3 Tools, Inc.'s trademarks, branding, or trade dress, including the **T3 Code** name, wordmark, logos, and application icons.

If you fork, redistribute, or build on T3 Code's source code:

- **Use your own branding.** Replace the T3 Code name, wordmark, logos, and application icons in any public fork, redistributed build, website, package, or app store listing.
- **Be explicitly clear that your project is unofficial.** Do not use the T3 Code name, wordmark, logo, or branding in your own projects without making it unmistakably clear that your project is unofficial and not affiliated with or endorsed by T3 Tools, Inc.

Using our name, wordmark, logo, or branding in a way that suggests official status or affiliation is trademark infringement and unlawful. **Any project indicating or implying that it is an official version of T3 Code when it is not will be pursued to the full extent of the law.**

See [TRADEMARK.md](./TRADEMARK.md) for the full trademark and branding policy.
