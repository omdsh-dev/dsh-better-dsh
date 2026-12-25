<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/omdsh-dev/dsh-better-dsh/main/docs/assets/hero-dark.svg">
    <img src="https://raw.githubusercontent.com/omdsh-dev/dsh-better-dsh/main/docs/assets/hero-light.svg" width="100%" alt="Better DSH — 装一次，让 DeepSeek Harness 扛得住长任务工程开发">
  </picture>
</p>

<h1 align="center">Better DSH (<code>dsh-better-dsh</code>)</h1>

<p align="center">
  <strong>装一次，让 DeepSeek Harness 真正扛得住长任务工程开发。</strong>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/dsh-better-dsh"><img src="https://img.shields.io/npm/v/dsh-better-dsh.svg" alt="npm 版本"></a>
  <a href="LICENSE"><img alt="Apache-2.0" src="https://img.shields.io/github/license/omdsh-dev/dsh-better-dsh?color=blue"></a>
  <a href="package.json"><img alt="Node" src="https://img.shields.io/badge/node-%5E24.22.3%20%7C%7C%20%3E%3D26.13.1-339933?logo=node.js&amp;logoColor=white"></a>
  <a href="package.json"><img alt="DSH 0.3.x" src="https://img.shields.io/badge/DSH-0.3.x-246FA3"></a>
  <a href="https://github.com/omdsh-dev/dsh-better-dsh"><img alt="GitHub" src="https://img.shields.io/badge/GitHub-omdsh--dev-181717?logo=github"></a>
</p>

<p align="center">
  <a href="#快速开始">快速开始</a> ·
  <a href="#为什么用-better-dsh">痛点对比</a> ·
  <a href="#多插件协同工作流">协同工作流</a> ·
  <a href="#包含的五个插件">核心插件</a> ·
  <a href="#集成设置台">集成设置</a>
</p>

## 快速开始

```sh
dsh plugin --profile <profile> add dsh-better-dsh
```

> 安装或升级后请**重启对应 profile**（桌面端需完全退出重开），Node.js `^24.22.3 || >=26.13.1`，适配 **DSH `0.3.x`**。

1. **切换「工程（PTC）模式」（`eng-ptc`）**：脚本化工具调用 + 后台任务退出守卫。
2. **用 `/goal` 派发多步任务**：自动跨轮推进，随时可暂停、编辑或收尾。
3. **打开「集成设置」**：统一配置子代理路由、压缩策略与提问超时。

<details>
<summary><strong>两种工程预设对比（eng-ptc / eng）</strong></summary>

| 预设（ID） | 适用场景 | 核心差异 |
| --- | --- | --- |
| **工程（PTC）模式**（`eng-ptc`，推荐） | 多步重构、批量检索、长程任务 | 工具经 `run_code` 调用，配合 `dsh-better-ptc` 阻塞等待免超时 |
| **工程模式（旧版）**（`eng`） | 传统原生工具调用 | 保留原生工具调用与 workflow 工具 |

完整组装结果见 [prompts/eng-ptc.md](prompts/eng-ptc.md) 与 [prompts/eng.md](prompts/eng.md)。
</details>

## 为什么用 Better DSH

五项高频工程痛点一次配齐，附带两套工程预设与统一设置台。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/omdsh-dev/dsh-better-dsh/main/docs/assets/capabilities-dark.svg">
    <img src="https://raw.githubusercontent.com/omdsh-dev/dsh-better-dsh/main/docs/assets/capabilities-light.svg" width="100%" alt="安装 Better DSH 前后的日常工程体验对比">
  </picture>
</p>

## 多插件协同工作流

几十轮工具调用的长程任务里，五个插件自动接力，你只在关键分叉口拍板。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/omdsh-dev/dsh-better-dsh/main/docs/assets/workflow-dark.svg">
    <img src="https://raw.githubusercontent.com/omdsh-dev/dsh-better-dsh/main/docs/assets/workflow-light.svg" width="100%" alt="五个插件在一次复杂工程任务中的全链路接力">
  </picture>
</p>

## 包含的五个插件

| 插件 | 一句话作用 | 典型场景 |
| --- | --- | --- |
| **[dsh-better-goal](https://github.com/omdsh-dev/dsh-better-goal)** | 持久化长期目标，自动跨轮推进、可随时暂停改向 | 跨多轮重构、持续修测试直到全绿 |
| **[@oh-my-dsh/dsh-better-subagent](https://github.com/omdsh-dev/dsh-better-subagent)** | 可续接 Codex / Claude CLI 子代理 + `fast` / `quality` 分档 | 轻活快查、重活精算，CLI 专才无缝协同 |
| **[dsh-better-compact](https://github.com/omdsh-dev/dsh-better-compact)** | 6 种模式（默认 `handoff`）、拖拽预算条、思考等级继承与诊断 | 整段读入复用 KV 缓存，或 Sidechat 写交接文件 |
| **[dsh-better-ask-user](https://github.com/omdsh-dev/dsh-better-ask-user)** | HTML 原型可视化工作台（`visualPath` 沙盒预览/全屏对比）、Markdown 卡片、输入续期与审批底线 | 可视化方案选型，打字不催命，Plan 审批永不自动通过 |
| **[dsh-better-ptc](https://github.com/omdsh-dev/dsh-better-ptc)** | 共享 PTC 计时豁免服务，阻塞等待冻结 `run_code` 耗时 | 脚本内安心等待 `wait_agent` / 提问 / 审批 |

<details>
<summary><strong>需要单独安装某几个插件？</strong></summary>

```sh
dsh plugin --profile <profile> add dsh-better-goal
dsh plugin --profile <profile> add @oh-my-dsh/dsh-better-subagent
dsh plugin --profile <profile> add dsh-better-compact
dsh plugin --profile <profile> add dsh-better-ask-user
dsh plugin --profile <profile> add dsh-better-ptc
```

入口二选一：不要同时显式添加 `dsh-better-dsh` 和上面的某个独立插件，否则重叠配置会变为只读。
</details>

> [!NOTE]
> **可选生态插件**：会话数上千时可额外安装独立的 **[dsh-lazy-session-list](https://github.com/omdsh-dev/dsh-lazy-session-list)**（不包含在本套装内，1,272 个真实会话列表体积减少 **92.3%**）。

## 集成设置台

打开 Better DSH 详情页的 **「集成设置」**，按 **Core / Subagents / Compaction / Goals / Questions** 集中管理全部选项：

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/omdsh-dev/dsh-better-dsh/main/docs/assets/settings-dark.svg">
    <img src="https://raw.githubusercontent.com/omdsh-dev/dsh-better-dsh/main/docs/assets/settings-light.svg" width="100%" alt="Better DSH 统一集成设置台">
  </picture>
</p>

- **单一事实源**：直接复用各子插件原生设置界面，写回当前 profile。
- **草稿自动保留**：在五个分区间切换不丢失未保存改动。
- **生效时机清晰**：热更新项保存即生效；需重载项在界面明确提示。

<details>
<summary><strong>开发与文档</strong></summary>

```sh
pnpm install --frozen-lockfile   # 安装工作区依赖
pnpm typecheck                   # 根包与全部子包类型检查
pnpm build:all                   # 构建根包与全部子包
pnpm test:all                    # 全量单元测试
```

文档：[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) · [docs/UI-KIT.md](docs/UI-KIT.md) · [docs/RELEASE.md](docs/RELEASE.md)
</details>

## 许可

[Apache License 2.0](LICENSE) — Better DSH 与全部生态子包统一使用 Apache-2.0 许可。
