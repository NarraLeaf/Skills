<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/NarraLeaf/.github/refs/heads/master/doc/banner-md-transparent.png">
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/NarraLeaf/.github/refs/heads/master/doc/banner-md-light.png">
  <img alt="NarraLeaf Project" src="https://raw.githubusercontent.com/NarraLeaf/.github/refs/heads/master/doc/banner-md-light.png">
</picture>

<h1 align="center">NarraLeaf Skills</h1>

<h4 align="center">通过 MCP 在 NarraLeaf Studio 中制作完整视觉小说的 Agent Skill</h4>

<p align="center"><a href="https://www.narraleaf.com/zh/docs/studio/agent">文档</a></p>

<p align="center"><a href="README.md">English</a> | 简体中文</p>

NarraLeaf Skills 为 AI Agent 提供在 [NarraLeaf Studio](https://github.com/NarraLeaf/NarraLeaf-Studio) 中制作完整、可游玩的视觉小说所需的 Skill；Agent 对项目的每次编辑均会实时显示在已打开的项目中；本仓库适用于支持 MCP（Model Context Protocol）的 Agent，包括 Claude Code、Claude Desktop、opencode、Codex、Cursor、Gemini CLI 等

当前仓库的 Skill 以 Studio 2.0.0、Player 1.0.0、Team 1.2.0 与 NarraLeaf React 1.5.1 正式版为基线

实际编辑由 Studio 执行，Skill 定义 Agent 的操作流程；Studio 内置 MCP 服务器为 Agent 提供创建项目、导入资产、编写场景、重构界面、试玩与构建的工具；本仓库中的 Skill 规定工作顺序、文本格式、界面约定与需要规避的问题

## 功能

- **完整游戏流程**：从需求说明、剧本与美术目录开始，覆盖项目、资产、角色、分支剧情、界面重构、翻译、配音、画廊、验证与打包
- **实时可见与可撤销**：每次编辑实时显示在已打开的 Studio 中，大多数编辑支持单步撤销；少数不可撤销的操作（项目设置、配色、重命名场景、选择入口场景、导入或生成资产）在 Studio 自身编辑器中同样无法撤销（Team 项目中仅项目设置无法撤销）；`narraleaf-make-game/SKILL.md` 按工具列出这些操作；状态栏显示 Agent 当前编辑内容，并支持在状态栏暂停 Agent
- **多 Agent 兼容**：指南采用开放的 `SKILL.md` 格式与纯 Markdown 编写，Studio MCP 服务器也可向不支持 Skill 的 Agent 提供相同指南
- **预置连接配置**：[`mcp-configs/`](mcp-configs/) 包含 Claude Code、Claude Desktop、opencode、Codex、Cursor 与 Gemini CLI 的配置
- **插件制作**：`narraleaf-make-plugin` 可根据自然语言需求创建可构建、可安装并可提交至插件商店的 Studio 插件，插件界面遵循 Studio 设计规范；该 Skill 不依赖 MCP 连接
- **React 应用制作**：`narraleaf-react` Skill 指导 Agent 在现有 React 或 Next.js 应用中使用 NarraLeaf React 1.5.1 构建交互叙事，涵盖依赖版本、客户端边界、场景与分支、自定义对话框与选项界面、存档、偏好设置、预加载与浏览器验证；该 Skill 附带 Vite + React 19 + TypeScript 起始模板，不依赖 MCP 连接

> **Ren'Py 游戏移植已迁移**：`narraleaf-port-renpy` 已不在本仓库中，现位于 [Ren2Leaf](https://github.com/MewBaka/Ren2Leaf)，与 Ren2Leaf 向导一同维护；该向导是用于扫描 Ren'Py 游戏、捕获界面并生成交接包的本地工具；安装该 Skill 仍需本仓库中的 `narraleaf-make-game`，使用说明与安全注意事项见 Ren2Leaf 仓库 README

```
NarraLeaf-Skills/
  README.md                  本文件
  AGENTS.md                  供读取 AGENTS.md 的 Agent 使用的指引
  mcp-configs/               各 Agent 的预置连接配置
  narraleaf-make-game/       Skill 本体（SKILL.md + references/ + assets/）
    references/catalog/      全部蓝图节点、控件属性、故事命令、快捷键与帮助主题，
                             名称与 Studio 界面一致（中英双语）；
                             由 Studio 源码生成，不得手动编辑
  narraleaf-make-plugin/     插件 Skill（SKILL.md + references/ + scripts/ + assets/）
    references/plugin-ui-design.md   插件界面须遵循的 Studio 设计规范
    assets/template/         插件注册表模板仓库副本
    assets/studio-classes/   插件可用的 Tailwind 类，提取自 Studio 2.0.0 正式版
  narraleaf-react/           NarraLeaf React Skill（SKILL.md + references/ + scripts/ + assets/）
    assets/template/         Vite + React 19 + TypeScript 起始模板
```

## 快速开始

### 1. 在 Studio 中启用 Agent 接入

1. 打开 NarraLeaf Studio
2. 在 **设置 ▸ Agent 接入** 中启用 **允许 Agent 连接**，也可使用菜单栏 *Agent* 菜单中的 *启用 Agent 接入*
3. 需要 Agent 修改项目时，启用 **允许 Agent 修改项目**；未启用时 Agent 仅可读取
4. 可选：在 **允许 Agent 导入的文件夹** 中添加存放美术与音频的目录；也可跳过此步骤：Agent 需要项目以外的目录时，Studio 会弹出窗口询问，允许后将其加入列表；**允许 Agent 完全访问** 允许 Agent 无需询问即可修改项目并读取任意目录（Studio 自身目录仍不开放）；除非确有需要，否则保持关闭
5. 在 **Agent 应用** 中选择所用 Agent（Claude Code、Claude Desktop、Codex、opencode、Gemini CLI、Cursor 或其他）：Studio 会显示该 Agent 的连接配置，其中已填写地址（`http://127.0.0.1:<PORT>/mcp`，端口通常为 47219）与访问令牌，并提供复制按钮、配置存放位置说明，同时为该 Agent 安装本 Skill；*Agent* 菜单中的 **复制连接配置** 提供相同配置；同一页面的 **端点端口** 用于更改端口；更改后，需为先前已配置的 Agent 重新复制配置；端口被其他程序占用或被系统保留时，端点不会启动，设置页面与 *Agent* 菜单会显示提示；可在该页面另选端口

服务器仅监听本机（127.0.0.1），并拒绝任何不带令牌的请求；访问令牌应按凭据管理，不得提交至版本控制或共享；可在同一设置页面重新生成

Agent 工作期间，Studio 状态栏显示其当前编辑内容；点击状态栏中的 **暂停 Agent** 可立即停止 Agent，**Ctrl+Z**（Cmd+Z）可像撤销用户编辑一样撤销 Agent 的上一次编辑（*功能* 中列出的少数不可撤销编辑除外）

### 2. 连接 Agent

将 `<PORT>` 与 `<TOKEN>` 替换为所复制连接配置中的值；`mcp-configs/` 中的文件包含相同配置；配置文件应保存在本目录以外的副本中，或将副本命名为 `*.local.json`（`.local.toml`、`.local.sh`）以便 git 忽略；不得提交真实令牌

#### Claude Code

```sh
claude mcp add --scope user --transport http narraleaf http://127.0.0.1:<PORT>/mcp --header "Authorization: Bearer <TOKEN>"
```

`--scope user` 使这些工具在所有目录中可用，因此终端位于任意目录时均可请求制作游戏（不加该参数，或将 `mcp-configs/claude-code.mcp.json` 保存为某个目录中的 `.mcp.json` 时，工具仅在该目录中可用）；可使用 `claude mcp list` 检查，或在 Claude Code 中使用 `/mcp`

游戏制作通常涉及上百次工具调用，而 Claude Code 默认在每次调用前询问；可在首次询问时为 narraleaf 工具选择 *Yes, and don't ask again*，或预先在 `~/.claude/settings.json` 中允许全部工具：

```json
{ "permissions": { "allow": ["mcp__narraleaf"] } }
```

仍可通过 Studio 暂停 Agent；Agent 的修改权限始终由 Studio 开关控制

#### Claude Desktop

Claude Desktop 配置文件用于启动本地程序，Studio 可作为该程序：以 `--mcp-stdio` 启动时，Studio 不打开窗口，并将连接转发给已打开的 Studio；建立连接不会启动 Studio（Claude Desktop 每次启动时都会连接），但 Studio 未运行时，Agent 的首次工具调用会启动它；在 Studio 中，*复制连接配置 ▸ Claude Desktop* 会给出已填写 Studio 路径的条目；将该条目合并到 `claude_desktop_config.json`（*Settings -> Developer -> Edit Config*），或将 `mcp-configs/claude-desktop.json` 中的 `<STUDIO_EXECUTABLE>` 替换后合并，然后重启 Claude Desktop；路径指向程序本身，例如 macOS 上的 `/Applications/NarraLeaf Studio.app/Contents/MacOS/NarraLeaf Studio`；该条目不包含令牌：桥接程序从 Studio 设置中读取令牌

如果上述方式不可用，`mcp-configs/claude-desktop-mcp-remote.json` 可通过第三方 npm 包 `mcp-remote` 实现相同连接（需要 Node.js；填写 `<PORT>` 与 `<TOKEN>`）；如果所用 Claude Desktop 支持通过 URL 添加自定义连接器，也可在其中填写地址与令牌

#### opencode

将 `mcp-configs/opencode.json` 合并到工作目录中的 `opencode.json`，或合并到 `~/.config/opencode/opencode.json` 以用于所有目录；可使用 `opencode mcp list` 检查

#### Codex CLI

将 `mcp-configs/codex.toml` 追加到 `~/.codex/config.toml`；可使用 `codex mcp list` 检查，或在 Codex 中使用 `/mcp`

#### Cursor

将 `mcp-configs/cursor.mcp.json` 复制到工作目录中的 `.cursor/mcp.json`，或复制到 `~/.cursor/mcp.json` 以用于所有目录；然后在 *Cursor Settings -> MCP* 中启用该服务器

#### Gemini CLI

将 `mcp-configs/gemini-settings.json` 合并到 `~/.gemini/settings.json`（或工作目录中的 `.gemini/settings.json`）；其中的 `context.fileName` 条目使 Gemini 读取 `AGENTS.md`；可在 Gemini CLI 中使用 `/mcp` 检查

#### 其他 MCP 客户端

传输方式为 Streamable HTTP，URL 为 `http://127.0.0.1:<PORT>/mcp`，请求头为 `Authorization: Bearer <TOKEN>`；对于只能启动本地（stdio）程序的客户端，可使用 `--mcp-stdio` 运行 Studio 本身（*复制连接配置 ▸ Claude Desktop* 会给出该条目），或使用 `mcp-remote` 等桥接程序，配置方式与 Claude Desktop 示例相同

### 3. 为 Agent 安装 Skill

Skill 位于 `narraleaf-make-game/` 目录；可通过 `npx skills` 安装、手动安装，或从 Studio 安装：*设置 ▸ Agent 接入 ▸ Agent 应用* 中的 *安装 Agent Skill*（首次启动设置中同样提供）、*Agent ▸ 导出 Agent Skill…*、首次启动设置为 Claude Desktop 保存的 zip 文件，或 Studio MCP 服务器提供的指南（`make_game`、`agent_guide`、`narraleaf://guide/...`）

移植 Ren'Py 游戏需要本 Skill **以及** [Ren2Leaf](https://github.com/MewBaka/Ren2Leaf) 中的 `narraleaf-port-renpy`；后者按该仓库说明安装；该 Skill 会读取游戏源码并在本机运行游戏，适用于可在本地目录与终端中工作的 Agent（Claude Code、Codex、opencode、Cursor、Gemini CLI）

#### 使用 npx

安装 Node.js 后，[`skills`](https://github.com/vercel-labs/skills) 命令（Vercel Labs 提供的第三方工具）会将 Skill 复制到各 Agent 读取的目录：

```sh
npx skills add NarraLeaf/Skills -g
```

该命令会询问要安装的 Skill 与目标 Agent；也可通过以下命令预先指定：

```sh
npx skills add NarraLeaf/Skills -g --skill narraleaf-make-game -a claude-code -a codex
```

`-a codex` 写入 `~/.agents/skills/`，opencode、Cursor 与 Gemini CLI 也会读取该目录，因此这两项可覆盖上述五个 Agent；`-g` 为当前用户安装，Skill 在所有目录中可用；不加该参数时，Skill 安装到运行命令时所在的项目中；之后可使用 `npx skills update` 获取新版本

#### 手动安装

将完整目录（不仅限于 `SKILL.md`）复制到 Agent 查找 Skill 的位置：

| Agent | 个人（所有目录） | 单个项目 |
|---|---|---|
| Claude Code | `~/.claude/skills/narraleaf-make-game/` | `.claude/skills/narraleaf-make-game/` |
| Codex、opencode、Cursor、Gemini CLI | `~/.agents/skills/narraleaf-make-game/` | `.agents/skills/narraleaf-make-game/` |
| Claude Desktop / claude.ai | 将目录压缩为 zip（每个 Skill 一个 zip），在 *Settings -> Capabilities -> Skills* 中上传 | - |

`~/.agents/skills/` 是上述四个 Agent 均会读取的目录；部分 Agent 还提供独立目录（`~/.config/opencode/skills/`、`~/.cursor/skills/`、`~/.gemini/skills/`）；Cursor 与 opencode 也会读取 `~/.claude/skills/`，因此两处同时存在时可能重复列出；复制到任意一处均可

**统一配置方式**：在 `NarraLeaf-Skills` 目录中启动 Agent；读取 `AGENTS.md` 的 Agent（opencode、Codex、Cursor、按上文配置的 Gemini CLI 及其他支持该文件的 Agent）会自动找到指向该 Skill 的说明

**即使未完成上述配置，Agent 仍可通过 Studio MCP 服务器获取游戏制作指南**：

- **`make_game` 提示词**：在显示 MCP 提示词的客户端中（通常为斜杠命令，例如 `/make_game`，在 Claude Code 中为 `/mcp__narraleaf__make_game`），用于启动完整工作流程
- **`agent_guide` 工具**：Agent 可调用该工具获取任意章节（`workflow`、`story-format`、`ui-format`、`blueprint-format`、`ui-design`、`script-adaptation`、`layered-sprites`、`verify-and-ship`、`localization-and-voice`、`troubleshooting`）
- 相同章节也以 MCP 资源形式提供，地址为 `narraleaf://guide/<chapter>`

因此在任意 MCP 客户端中均可使用以下初始消息：

> 使用 NarraLeaf Studio 工具；调用 `agent_guide`，chapter 参数为 `"workflow"`，并按其中步骤制作游戏

#### 更新 Skill

Skill 描述 Studio 功能，并随 Studio 版本更新；按原方式重新安装后开启新的 Agent 会话；已运行的会话继续使用已读取的内容：

- **从 Studio 更新**：更新 Studio 后，在 *设置 ▸ Agent 接入 ▸ Agent 应用* 中选择所用 Agent，并点击 *重新安装*；该操作替换本 Skill 文件，不影响其他 Skill；已安装的 `SKILL.md` 与当前 Studio 附带的版本不同（旧版本或经过手动修改）时，Studio 会先询问；对于 Claude Desktop，需再次 *保存 zip 文件…* 并上传，以替换旧 Skill
- **使用 npx 更新**：运行 `npx skills update`，或再次运行同一条 `npx skills add` 命令
- **手动更新**：重新复制目录并覆盖旧目录
- **Studio 提供的指南**（`make_game`、`agent_guide`）无需更新：其内容始终对应当前打开的 Studio

本仓库版本可能包含较新 Studio 的功能；Studio 安装的副本始终与对应 Studio 版本匹配；从本仓库获取的副本可能描述较新 Studio 的功能，相关差异在指南中注明版本

### 4. 制作游戏

向 Agent 提交任务描述，例如：

> 使用 `~/Documents/my-novel/script.txt` 中的剧本和 `~/Documents/my-novel/art` 中的美术制作一部视觉小说：中文文本，1920x1080，两个结局

Agent 会检查连接，与用户确认简要需求，基于骨架模板创建项目，导入资产（缺失内容生成带标注的占位资产），设置角色与变量，逐个场景编写剧情，重构界面，检查并试玩每条路线，然后构建游戏；整个过程可在 Studio 中查看，用户可在任意阶段介入

Agent 也可将完成的游戏逐个场景翻译为其他语言，并将目录中的配音录音关联到对应台词：

> 将游戏翻译为英文，然后关联 `~/Documents/my-novel/voice-ja` 中的日语配音，并列出仍未配音的台词

### 5. 制作插件

`narraleaf-make-plugin` 是用于编写 Studio 插件的独立 Skill，可创建面板与编辑器标签页、蓝图节点、故事命令、对白文本效果、游戏内行为以及供 Agent 使用的工具；安装方式与游戏 Skill 相同（`npx skills add NarraLeaf/Skills -g --skill narraleaf-make-plugin`，或手动复制目录；Studio 的 *安装 Agent Skill* 仅安装 `narraleaf-make-game`）；该 Skill 可在任何能够于目录中运行命令的 Agent 中使用，不依赖 MCP 连接；MCP 连接存在时，Agent 可借助其检查已安装的插件

> 制作一个 NarraLeaf Studio 插件，添加掷骰子的故事命令，并将结果写入变量

Agent 会将需求映射到插件接口，编写简要方案，使用注册表模板创建仓库，编写插件，完成类型检查、构建与检查，然后说明安装方式（**启动器 ▸ 插件 ▸ 从文件夹安装**，再批准其权限）；插件面板与对话框遵循 Skill 附带的 Studio 设计规范（`references/plugin-ui-design.md`），`scripts/check-plugin.mjs` 会检查所用类是否存在于 Studio 样式表中；经用户明确授权后，Agent 会从插件仓库发布，并向[插件商店](https://github.com/NarraLeaf/Plugins)提交注册 PR

### 6. 制作 NarraLeaf React 应用

`narraleaf-react` 是独立 Skill，用于在现有 React 或 Next.js 应用中使用 `narraleaf-react` 1.5.1 播放器框架嵌入或制作视觉小说；安装方式为 `npx skills add NarraLeaf/Skills -g --skill narraleaf-react`，也可手动复制目录；该 Skill 不依赖 Studio MCP 连接；Studio 的 *安装 Agent Skill* 仅安装 `narraleaf-make-game`

> 在 React 应用中使用 NarraLeaf React 制作一个简短的悬疑故事，包含自定义对话框、两个选项与 localStorage 存档

Agent 会检查已安装的 React、React DOM、Motion 与 `narraleaf-react` 版本，确定客户端边界，创建或接入播放器，编写故事与界面，然后运行类型检查、生产构建、`scripts/check-project.mjs` 与浏览器冒烟测试；附带的 `assets/template/` 是 Vite + React 19 + TypeScript 起始模板；Skill 同时说明如何将 `narraleaf-react` 接入现有应用，以及能力边界（不包含可视化编辑器、桌面打包、账号系统或云同步）

## 连接故障排查

- **Agent 未提供 NarraLeaf 工具**：Studio 未启动、Agent 接入未开启，或端口与令牌有误；从 Studio 重新复制配置并重启 Agent
- **"writes_disabled"**：启用 *允许 Agent 修改项目*
- **导入时出现 "path_not_allowed"**：Studio 的文件夹询问被拒绝或尚未回应（在 Studio 窗口中查看）；在该询问中允许该目录，或将其添加到 *允许 Agent 导入的文件夹*
- **Agent 编辑了错误的项目**：打开多个项目时，Agent 必须指明项目目录；也可关闭其他项目

## 许可证

MIT，详见 [LICENSE](LICENSE)
