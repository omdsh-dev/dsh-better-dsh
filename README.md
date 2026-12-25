<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/omdsh-dev/dsh-better-dsh/main/docs/assets/hero-dark.svg">
    <img src="https://raw.githubusercontent.com/omdsh-dev/dsh-better-dsh/main/docs/assets/hero-light.svg" width="100%" alt="Better DSH — 装一次，让 DeepSeek Harness 扛得住长任务工程开发">
  </picture>
</p>

<h1 align="center">Better DSH (<code>dsh-better-dsh</code>)</h1>

<p align="center">
  <strong>装一次，让 DeepSeek Harness 真正扛得住长任务工程开发。</strong><br>
  一套开箱即用的 DSH 增强插件全家桶：长目标自动推进、Codex / Claude CLI 子代理、可视化上下文压缩、友好提问卡片与 PTC 超时豁免。
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/dsh-better-dsh"><img src="https://img.shields.io/npm/v/dsh-better-dsh.svg" alt="npm 版本"></a>
  <a href="LICENSE"><img alt="Apache-2.0" src="https://img.shields.io/github/license/omdsh-dev/dsh-better-dsh?color=blue"></a>
  <a href="package.json"><img alt="Node &gt;=24.22.3" src="https://img.shields.io/badge/node-%5E24.22.3%20%7C%7C%20%3E%3D26.13.1-339933?logo=node.js&amp;logoColor=white"></a>
  <a href="package.json"><img alt="DSH 0.3.0-rc.1" src="https://img.shields.io/badge/DSH-0.3.0--rc.1-246FA3"></a>
  <a href="https://github.com/omdsh-dev/dsh-better-dsh"><img alt="GitHub" src="https://img.shields.io/badge/GitHub-omdsh--dev-181717?logo=github"></a>
</p>

<p align="center">
  <a href="#它解决了什么问题">痛点与对比</a> ·
  <a href="#一次长任务如何协同发力">工作流</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#包含的五个插件">核心插件</a> ·
  <a href="#集成设置台">集成设置</a> ·
  <a href="#独立安装与可选生态">独立使用</a> ·
  <a href="#开发与文档">开发</a>
</p>

---

## 它解决了什么问题

用 DSH 做真实的多文件重构、长链路排障或持续跑测试时，经常会撞上五个卡点：每轮都得手动催进度、所有子任务挤在同一个模型、上下文一压缩就忘掉原目标、提问卡片写一半超时、PTC 脚本里等子代理直接耗光超时。

**Better DSH 把这五件事一次配齐**，并且附带两套工程预设和一个统一的集成设置台。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/omdsh-dev/dsh-better-dsh/main/docs/assets/capabilities-dark.svg">
    <img src="https://raw.githubusercontent.com/omdsh-dev/dsh-better-dsh/main/docs/assets/capabilities-light.svg" width="100%" alt="安装 Better DSH 前后的日常工程体验对比">
  </picture>
</p>

## 一次长任务如何协同发力

想象你在做一个需要几十轮工具调用的重构任务——五个插件会自动接力配合，你只需要在关键分叉口拍板：

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/omdsh-dev/dsh-better-dsh/main/docs/assets/workflow-dark.svg">
    <img src="https://raw.githubusercontent.com/omdsh-dev/dsh-better-dsh/main/docs/assets/workflow-light.svg" width="100%" alt="五个插件在一次复杂工程任务中的全链路接力">
  </picture>
</p>

## 快速开始

环境要求：Node.js `^24.22.3 || >=26.13.1`，验收基线为 **DSH `0.3.0-rc.1`**。

```sh
dsh plugin --profile <profile> add dsh-better-dsh
```

> 安装或升级后，请**重启对应 profile**（桌面端需完全退出重开），只刷新网页不会加载新的插件模块。

装完重启后，推荐立刻试试这三件事：

1. **切换到「工程（PTC）模式」（`eng-ptc`）**：自带通用工程纪律、工具脚本化调用与后台任务退场守卫；
2. **用 `/goal` 派一个多步任务**：例如 `/goal 把 packages/foo 迁移到新 API，直到 pnpm test 全绿`，模型会自动跨轮推进，你可以随时暂停、编辑或限制轮数；
3. **打开 Better DSH 详情页的「集成设置」**：按需开启 Codex / Claude CLI 子代理、调整压缩预算或提问超时策略。

<details>
<summary><strong>两种工程预设的区别</strong></summary>

| 预设（ID） | 适用场景 | 核心差异 |
| --- | --- | --- |
| **工程（PTC）模式**（`eng-ptc`，推荐） | 多步重构、批量检索汇总、长程任务 | 工具经 `run_code` 的 TypeScript SDK 调用，结合 `dsh-better-ptc` 实现等待不超时 |
| **工程模式（旧版）**（`eng`） | 传统原生工具调用场景 | 保留原生工具调用与 workflow 工具（新任务推荐直接用 `eng-ptc`） |

两套预设共享通用工程纪律（证据先行、修复根因、防过度设计、遵守命令与进程边界），并附带限时后台任务退出守卫（防止后台测试/构建尚未结束就提前终止回合；超时放行、不会强杀任务）。完整组装结果见 [prompts/eng-ptc.md](prompts/eng-ptc.md) 与 [prompts/eng.md](prompts/eng.md)。
</details>

## 包含的五个插件

Better DSH 是一站式装配入口；底层的五个能力依然保持为**完全独立、可单独安装**的开源插件：

| 插件 | 一句话作用 | 典型场景 |
| --- | --- | --- |
| **[dsh-better-goal](https://github.com/omdsh-dev/dsh-better-goal)** | 给会话装上持久化长期目标，自动跨轮推进，随时可暂停改向 | 跨多轮改代码、持续修测试直到全绿、重启后接着干 |
| **[@oh-my-dsh/dsh-better-subagent](https://github.com/omdsh-dev/dsh-better-subagent)** | 接入可续接的 Codex / Claude CLI 子代理，并支持 `fast` / `quality` 模型分档 | 轻活快查、重活精算，把外部 CLI 专才纳入原生子代理协作 |
| **[dsh-better-compact](https://github.com/omdsh-dev/dsh-better-compact)** | 让上下文压缩透明可控：6 种模式（默认 `handoff`）、拖拽预算条、思考等级继承、图片检查点与诊断 | 整段读入复用 KV 缓存，或用 Sidechat 核查生成交接文档 |
| **[dsh-better-ask-user](https://github.com/omdsh-dev/dsh-better-ask-user)** | 更清晰的 Markdown / 移动端提问卡片、输入自动续期与审批底线保护 | 复杂多选提问更好读、打字不催命、Plan 审批永不自动通过 |
| **[dsh-better-ptc](https://github.com/omdsh-dev/dsh-better-ptc)** | 共享 PTC 计时豁免服务，阻塞等待期间自动冻结 `run_code` 耗时 | 在 PTC 脚本里安心调用 `wait_agent`、`ask_user_question` 与计划审批 |

## 集成设置台

你不需要在插件列表里逐个翻找设置页。打开 Better DSH 详情页的 **「集成设置」**，即可在一个界面里按 **Core / Subagents / Compaction / Goals / Questions** 统一管理全部选项：

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/omdsh-dev/dsh-better-dsh/main/docs/assets/settings-dark.svg">
    <img src="https://raw.githubusercontent.com/omdsh-dev/dsh-better-dsh/main/docs/assets/settings-light.svg" width="100%" alt="Better DSH 统一集成设置台">
  </picture>
</p>

- **同一份配置**：每个分区直接复用对应子插件的原生设置界面，保存写回当前 profile，绝不产生第二份配置文件；
- **草稿自动保留**：在五个分区之间来回切换不会丢失未保存修改；
- **清晰区分生效时机**：大部分开关（子代理路由/分档、Goal 轮数与等待策略、提问超时、后台守卫）**保存即生效**；需要重新装配的项目（如压缩引擎快照、Goal 实现切换）会在界面明确提示重载 profile。

## 独立安装与可选生态

### 只安装其中某几个插件

如果你不需要全套工程预设，只想挑一两个最需要的功能，可以直接单独安装对应插件：

```sh
dsh plugin --profile <profile> add dsh-better-goal
dsh plugin --profile <profile> add @oh-my-dsh/dsh-better-subagent
dsh plugin --profile <profile> add dsh-better-compact
dsh plugin --profile <profile> add dsh-better-ask-user
dsh plugin --profile <profile> add dsh-better-ptc
```

> **注意：入口二选一即可**。不要在同一个 profile 里同时显式添加 `dsh-better-dsh` 和上面的某个独立插件，否则 DSH 会把重叠行的配置标记为只读。若遇到只读提示，移除重复入口并重启 profile 即可恢复。

### 可选独立生态插件：`dsh-lazy-session-list`

如果你本地积累了上千个历史会话、打开侧栏列表感觉沉重，可以额外安装同组织维护的独立宿主插件 **[dsh-lazy-session-list](https://github.com/omdsh-dev/dsh-lazy-session-list)**（不包含在 `dsh-better-dsh` 内，面向任意 DSH 插件组合）：

- 列表接口只保留 4 个原生核心索引键，其余大体积 projection 在点开单个会话时按需加载（1,272 个真实会话实测列表 JSON 体积减少 **92.3%**）；
- 完整适配 DSH `0.3.0-rc.1`，自带可视化 UI 设置页，勾选索引键或增删自定义白名单保存即热生效。

```sh
dsh plugin --profile <profile> add github:omdsh-dev/dsh-lazy-session-list
```

## 开发与文档

- 架构设计、行模型与运行时冒烟：[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)
- 视觉规范与 UI 验收清单：[docs/UI-KIT.md](docs/UI-KIT.md)
- 多仓发版与 submodule 协作流程：[docs/RELEASE.md](docs/RELEASE.md)

```sh
pnpm install --frozen-lockfile   # 安装工作区依赖
pnpm typecheck                   # 根包与全部子包类型检查
pnpm build:all                   # 构建根包与全部子包
pnpm test:all                    # 全量单元测试
```

## 许可

[Apache License 2.0](LICENSE)。Better DSH 与全部生态子包统一使用 Apache-2.0 许可。
