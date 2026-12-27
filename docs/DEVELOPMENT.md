# dsh-better-dsh 开发与实现说明

面向维护者、集成者和需要排查装配问题的用户。用户安装与配置请看 [README](../README.md)；本文保留 DSH 插件的实现细节、旧配置迁移、组合安装边界与验证方法。

当前版本与依赖清单以 [package.json](../package.json) 为唯一事实源；npm 包名是 `dsh-better-dsh`。TypeScript 源码经 `tsc` 编译为 ESM（`lib/`，含 `.d.ts`）；浏览器半边由 esbuild/tsdown 打成单个 closure factory。旧 `Apollo` 名称只保留在迁移、历史兼容和旧包 deprecate 说明里。

**仓库布局**：纯多仓架构——主仓只保留 bundle 本体，6 个独立子仓通过 `git submodule` 挂载在 `packages/*`（纳入根 `pnpm-workspace.yaml` 做本地联调）。submodule 指针规则、多仓发版顺序与依赖规范见 [RELEASE.md](RELEASE.md)。

`pnpm test:packages` 暂时排除 `dsh-lazy-session-list`：它已完成 TypeScript 构建迁移，但 `session-list.test.mjs` 需要完整的 DSH host 依赖闭包（本仓安装缺少 `dsh-session-title` 等 peer）。本仓至少跑 `node --test packages/dsh-lazy-session-list/tests/live-smoke.test.mjs`；需要完整回归时用匹配 host 单独运行 `pnpm test:lazy-session-list`。

### TypeScript 构建

- 源码：根包与迁移包的 host 逻辑是 `src/**/*.ts`；浏览器半边是 `src/client/**/*.ts(x)`；预设本地插件是 `presets/eng/plugins/*/src/index.ts`。
- 产物：`tsc` 输出 `lib/**/*.js`、`.d.ts` 与 source map；esbuild 输出根包/ask-user/goal/subagent 的 `lib/client.js`（单个 `window.__ModuleLoader__.load` closure）和 preset 的 `presets/eng/plugins/*/lib/index.js`；compact 用 tsdown 打包 `lib/index.js`、`lib/engine.js` 与 `lib/client.js`。
- `lib/` 是生成物，主仓与全部 6 个子仓（含 `dsh-better-compact`）均不提交 `lib/`；`pretest` 和 `prepare` 会构建，测试与打包都针对构建后的产物。
- `pnpm typecheck` 跑根包 server/client/preset 三份 tsconfig，并递归跑各子包的 `typecheck`。
- 根包与除 compact 外的子包，客户端测试使用 esbuild + `react-test-renderer`（不用 jsdom 替代真实渲染边界）；`dsh-better-compact` 的客户端测试沿用 `@testing-library/react` + jsdom。

## 目录

1. [交付面与行模型](#交付面与行模型)
2. [Apollo 行：保留与弃用](#apollo-行保留与弃用)
3. [工程预设内部](#工程预设内部)
4. [旧配置迁移](#旧配置迁移)
5. [提示词归属与快照](#提示词归属与快照)
6. [独立安装、组合与只读限制](#独立安装组合与只读限制)
7. [安装、升级与卸载](#安装升级与卸载)
8. [测试与冒烟](#测试与冒烟)
9. [历史兼容](#历史兼容)
10. [实现入口、打包与发布](#实现入口打包与发布)

## 交付面与行模型

### 包清单

[package.json](../package.json) 声明了三份 bundle patch，按以下顺序加载：

1. [cordis.patch.yml](../cordis.patch.yml)：顶层宿主行；
2. [presets/eng.patch.yml](../presets/eng.patch.yml)：`eng` 预设；
3. [presets/eng-ptc.patch.yml](../presets/eng-ptc.patch.yml)：`eng-ptc` 预设。

浏览器半边由 `dsh.client` 的注入列表发现；`exports["./client"]` 指向构建后的 `lib/client.js`（源码为 [src/client/index.ts](../src/client/index.ts)，由 esbuild 打成单 closure）。`exports["./presets/*"]` 让预设里的本地插件通过裸子路径引用本包内的模块。

精确运行时依赖（**不提交 file/link/Git/范围说明符**）：

| 依赖 | 版本 | 所有权 |
|---|---|---|
| `dsh-better-goal` | `0.4.9` | 目标域（`questionTimeoutSeconds` 已弃用、仅保留读取；`spinHintSeconds` 控制空转提示） |
| `@oh-my-dsh/dsh-better-subagent` | `0.5.9` | 子代理 CLI/child guard/分档/设置页；注册官方 `wait_agent` 的 PTC 豁免；委派提示词由 `delegation.prompt` 单独控制 |
| `dsh-better-compact` | `0.5.4` | 压缩 companion + engine + 设置页/诊断 |
| `dsh-better-ask-user` | `0.3.10` | 官方 `ask_user_question` 入参/返回 + 插件超时等待 + 历史预览行；注册 PTC 豁免；PTC 根下用内置官方 schema 注册影子；旧 goal 等待迁移 |
| `dsh-better-ptc` | `0.2.6` | 单例 PTC deadline 豁免服务 |
| `@deepseek-ai/schemastery` | `~3.20.0` | Better DSH 行 Config |
| `react` | peer | 宿主提供 |

发布前隔离验证使用本地 tarball；发布顺序中每个依赖在官方 registry 可取得后，再用 pnpm 重新生成真实 registry lock，并干净安装验证。manifest 始终保留精确 npm 版本，不伪造 registry URL。正式发布提交可直接运行：

```sh
pnpm install --frozen-lockfile
```

发布顺序必须是先 PTC、再依赖它的子包及其余子包、最后 Better DSH（见[发布](#实现入口打包与发布)）。

### 顶层 patch 与稳定行

[cordis.patch.yml](../cordis.patch.yml) 携带：

禁用行（只按 id 生效，不能带 name/config）：

- `goal`、`goal-round-driver`、`command-goal`、`tool-goal`、`ui-goal` —— 原生 goal 域；
- `compaction-basic` —— 原生 host-plane 压缩默认实现。

插入行（id/name 与独立 bundle 逐字相同）：

- `dsh-better-goal` / `dsh-better-goal`；
- `dsh-better-compact` / `dsh-better-compact`；
- `dsh-better-compact-engine` / `dsh-better-compact/engine`；
- `dsh-better-subagent` / `@oh-my-dsh/dsh-better-subagent`；
- `apollo-skills` / `dsh-better-dsh`。

为什么 Better DSH 要自己携带独立插件的行：DSH 只把**直接安装**的 bundle 加入 `dsh.profile.bundles`，不会自动应用传递依赖的 bundle patch。行 id 是 Loader 的去重键：两个 bundle 同时插入同名行时仍只激活一个实例；浏览器模块按包 manifest 的 name 解析，不能把 node/client 半边拆成两行。预设行不经过 node 插件加载，所以可以各自作为独立的 bundle patch。

[tests/assembly.test.mjs](../tests/assembly.test.mjs) 解析三份 patch 与已安装独立包的 patch，断言：

- Apollo 与独立 bundle 的原生禁用行、goal/subagent/compact/engine 插入行的 id/name 完全一致；
- 预设内的 engine 行 id/name 与独立 `better-compact` 预设中的 engine 行一致；
- 每个稳定 id 在顶层只出现一次；
- 预设不携带第二个 subagent registry、wait 工具或 compact companion 行；
- 依赖是精确版本，manifest 的包名/版本/repository/files 正确。

### 预设 ID 与历史会话

`presets/eng.patch.yml` 和 `presets/eng-ptc.patch.yml` 是预设行清单的唯一事实源。`config.id` 必须保持 `eng` / `eng-ptc`，因为历史会话按预设 ID 恢复；`config.order` 分别是 10 和 11。`eng` 显示为“工程模式(旧版，不建议使用)”，`eng-ptc` 仍为“工程(PTC)模式”；仅改显示名，不自动迁移或切换历史会话。`eng-noask` 已在 0.4.0 删除。`presets/eng/` 只承载两套预设共用的本地插件模块（exit-guard、mode-instructions），不承载第二份行清单。

## Apollo 行：保留与弃用

`apollo-skills` 是 Apollo 的主宿主插件行，只承担：

1. 挂载正式行 Config（[src/config.ts](../src/config.ts)）与最小浏览器行页；
2. 一次性只读导入旧 `<dshHome>/eng.json`（或 `atlas.json`）里的 `exitGuard`，并驱动一次性旧配置迁移（[src/migrate.ts](../src/migrate.ts)）；
3. 行配置 `declareOwnsHost: true` 时给 index HTML 注入 `__DSH_TRANSPORT__.ownsHost`（[src/owns-host.ts](../src/owns-host.ts)）。

不再捆绑工作流技能：本行不注册 skill provider，包内 `skills/` 目录与相关第三方署名已删除。

**不再负责**：CLI 协议/适配/身份 KV、官方 `wait_agent`、能力/模型/路由 HTTP 探针、子代理设置页、模型分档与委派提示词生成、运行中子代理退出判断。Apollo 不注册任何 HTTP 路由；`/apollo/api/*` 由 better-subagent 作为只读兼容别名拥有，重复注册同一 `(kind, path)` 会被 webServer 拒绝。

PTC deadline 豁免由独立的 `dsh-better-ptc` 单例行提供（无浏览器半边、无设置页）：它包裹挂载的 PTC runtime 的 prototype `run`，在已注册工具（`wait_agent` / `ask_user_question` / `exit_plan_mode`）在途时暂停 `run_code` 的 elapsed budget，返回后继续剩余预算；普通嵌套工具仍消耗预算。ask-user 与 subagent 都只插入同一个稳定行并调用 `ctx.betterPtc.register(...)`，Loader 去重保证只有一份服务和一层包装。服务自身默认注册 `exit_plan_mode`，其计划审批不设置超时、不自动批准，且不受普通问题的超时默认选择影响；取消和卸载仍能中止等待。保留宿主 `run(spec)` 与 numeric/null timeout 契约，不增加另一层包装。

### 配置分类

```js
{
  exitGuard: false,                       // 活跃：只拦运行中后台 job
  exitGuardWaitSeconds: 2400,             // 活跃：最长拦截时长；0 = 无期限
  tiers: { fast: {...}, quality: {...} }, // deprecated，仅旧 profile 装载/迁移
  subagents: { eng: true, global: false, codex: {...}, claude: {...} }, // deprecated
  trustedHosts: [],                       // deprecated（新插件拥有自己的）
  declareOwnsHost: false,                 // 活跃部署标志（可编辑；装配时读取）
}
```

- `exitGuard`、`exitGuardWaitSeconds`、`tiers.*`、`subagents.*`、`declareOwnsHost` 是 volatile：旧 profile 能保存/装载，不需要重挂。
- `trustedHosts` 是非 volatile 部署字段，仅为旧 profile 装载保留。
- `declareOwnsHost` 虽走 volatile 写入路径，但 index tap 只在装配时读取：保存后需重载 profile 并刷新页面才应用（页面对此有明确提示）。
- deprecated 字段在运行时**没有消费方**：job 守卫只读 `exitGuard`，工程提示词只读 `exitGuard`，客户端只展示 `exitGuard` 与 `declareOwnsHost`。它们存在只为旧 profile 的 schema 兼容与迁移读取。保留旧默认值：
  - `subagents.eng = true`、`subagents.global = false`；
  - 两个 CLI `enabled = false`，Codex `permissionMode = read-only`、Claude `plan`；
  - 模型列表 `[]`、`defaultModel = ""`；
  - `trustedHosts = []`。
- 模型条目的旧形状 `{ id, efforts[], defaultEffort }` 仍被 `normalizeConfig` 规整，迁移时保留顺序与元数据。

`normalizeConfig(value)` 对任意来源（volatile 引用、旧 JSON、残缺对象）回退默认且不抛错；`currentConfig(ctx)` 经 configEditor 读取活 fiber 配置，找不到时用调用方 fallback（job 守卫、mode-instructions 使用）。`tests/config.test.mjs` 复刻宿主的 `volatileForm` / `projectForm` / `isVolatilePath` 纯函数锁定投影契约：deprecated 字段仍可编辑但不再被运行时消费，`declareOwnsHost` 在表单内（装配时生效），`trustedHosts` 在表单之外。

### 最小行页

[src/client/index.ts](../src/client/index.ts) 只注册 `<包名>#apollo-skills` 与旧名 `<旧包名>#apollo-skills` 两个 `plugins.row.config` 键，closure id 必须是 npm 包名。页面：

- `summary` 只回一行；
- `page` 渲染 `exitGuard` 开关（开启后显示 `exitGuardWaitSeconds` 数字输入）、「连接与访问」折叠组里的 `declareOwnsHost` 开关、保存/放弃、只读/不可用状态与迁移说明；
- 保存只提交实际改动的 `{op:'set', path:[...], value}`，带宿主 revision；`declareOwnsHost` 变更后提示重载 profile；
- 不 fetch 任何 `/apollo/api/*`，不注册新插件的页面键。

`exitGuard` 是 volatile：保存后不重挂本行；job 守卫下一次 `agent/turn-stopping` 即读取新值。

### 旧 eng.json 导入

[src/settings.ts](../src/settings.ts) 保留一次性只读导入：

- 文件：`<dshHome>/eng.json` 优先，损坏/缺失回退 `atlas.json`；
- 只导入 `exitGuard`（布尔）；
- 当前 profile 显式值优先（存在即优先，含显式 false）；
- 生效值与旧值相同就不写盘；旧文件永不改写/删除；
- 写入经 `settings.update('apollo-skills', patch, revision)`，volatile 不重挂。

`mountSettings` 返回 `{legacyImport}` Promise，迁移模块用它排序：先完成旧文件导入，再读取旧行值。行页面策略用 `settings.configure({ auto: false }, ctx.fiber)` 登记，避免宿主按 schema 再生成一页；策略失败只告警。headless 组合没有 settings/webServer 时其余装配照常。

### 反代部署标志

`declareOwnsHost` 为 true 时在 index HTML 的 `<head>` 起始注入：

```html
<script>globalThis.__DSH_TRANSPORT__={ownsHost:true}</script>
```

让官方 client 把反代页面当作 loopback，恢复 host 持久化的设置镜像。**它依赖反向代理本身的信任边界，不是身份认证**；代理仍需自行配置访问控制。`trustedHosts` 在 Apollo 行已弃用，不再影响任何 HTTP 路由（新插件各自拥有自己的 `trustedHosts`）。

## 工程预设内部

### eng / eng-ptc

[presets/eng.patch.yml](../presets/eng.patch.yml) 是 DSH 内置 `standard` 预设的整块 fork，差异：

- compaction 组内 `compaction-basic` → `dsh-better-compact-engine`（`dsh-better-compact/engine`），保留 `command-compact` 与 `tool-result-pruner`；engine 位于预设自己的 `isolate: { compaction, toolResultPruner }` 域，host-plane engine 检测到 preset-owned engine 后不重复压缩；
- 不挂 `tool-wait-subagent`（由 better-subagent 宿主行提供唯一工具）；
- 不挂 `tool-schedule`；
- 不挂原生 `command-goal` / `tool-goal`（goal 由独立插件提供）；
- `tool-jobs.maxConsecutiveWakes = 5000`；
- `tool-result-pruner` 阈值是上游 2 倍（16384/8192/2048）；
- 保留 `eng-exit-guard`、`eng-mode-instructions` 两个本地插件；
- 原生 delegation 工具行、tool-subagent 行保持一份，作为宿主 registry 的消费者；
- `tool-ask-user` 不再固定 `timeout`：基础行保留为 fallback/shadow 探针，新 ask-user 宿主行在每个 Agent 上注册 `ask_user_question` 影子，等待时长与超时行为来自 ask-user 行设置。PTC 根只回答 `run_code`，`eng-ptc` 下影子改由 `packages/dsh-better-ask-user/src/official-ask.ts` 内置的官方 legacy schema 构建（Agent 作用域注册会赢得 PTC 绑定列表），内置 schema 与宿主官方行由 `tests/ptc-shadow.test.mjs` 在真机对账。

`eng-ptc` 是 eng 的拷贝，差异恰为上游 `ptc` 相对 `standard` 的差异：`tool-presentation { mode: ptc }`、`workflow-ptc` / `tool-workflow` disabled。0.5.0 起不再有 `eng-mode-instructions` 的 `ptc` 开关；better-subagent 自己识别 `eng-ptc` 追加 fan-out 规则。

[tests/upstream-drift.test.mjs](../tests/upstream-drift.test.mjs) 把 engine 行归一化回原生 `compaction-basic` 后，与上游预设逐字节比较；`eng-ptc` 与 `eng` 的差异必须恰好是上述 PTC 增量。设置 `DSH_PACKAGE_ROOT` 时严格运行，否则跳过（跳过不等于通过）。

### 退出守卫（job-only）

[presets/eng/plugins/exit-guard/src/index.ts](../presets/eng/plugins/exit-guard/src/index.ts)：

- 监听 `agent/turn-stopping`；`exitGuard` 开启且本会话仍有非终态后台 job 时 `agent.steer()` 注入提醒；
- 拦截有时限（`exitGuardWaitSeconds`，默认 2400 秒）：超时即放行回合结束并 `logger.warn` 一次，后台 job 不被取消、之后仍可 `job_output` 收取；`0` 恢复旧的无期限拦截。计时有 `WeakMap` 按代理保存首次拦截时刻，一旦本代理没有运行中 job 即清零，使下一次阻塞事件重新起算；
- 本代理有 **armed goal**（`ctx.goals.get(agent)` 的 `phase === 'active' && activation === 'armed'`）时完全不拦：goal 回合的等待由 dsh-better-goal 的驱动在「上一回合结束 → 排下一轮」之间负责，两处都拦会叠加成双倍等待。`ctx.goals` 是宿主声明的服务，与 `ctx.jobs` 同构；goal 行缺失时读不到，守卫退回限时拦截；
- **不检查子代理**：运行中直接子代理由 better-subagent 的 `childExitGuard` 拥有；
- jobs 经 `ctx.get('jobs').list(agent.id)` 读取（0.1.7 起参数是 SessionId；传 Agent 对象不会报错但恒不匹配）；
- 查询/注入失败 fail-open（告警放行）；用户中断（`payload.signal.aborted`）不触发；
- steer 消息 source 使用生产者自有 kind `better-apollo-job-exit-guard`（session format v4 拒绝旧的 `{kind:'plugin', plugin}` 形状；cold restore 也接受该非空自定义 kind）；
- 无豁免清单；外部常驻进程用 pm2/systemd/nohup 管理，不进 job 注册表。

### 工程模式提示词

[presets/eng/plugins/mode-instructions/src/index.ts](../presets/eng/plugins/mode-instructions/src/index.ts)（`eng:mode-instructions`，order 1）只保留：

- 通用工程纪律：KISS/YAGNI、检查先行、修复根因、一个连贯变更、既有约定、防过度设计与过度防御、验证与汇报、权限/Git 身份/依赖边界、命令与进程纪律；
- `exitGuard` 开启时的 job-only 退出守卫说明，其中写明最长拦截时长与「超时后任务继续运行、可稍后收取」；`exitGuardWaitSeconds: 0` 时不写上限。

不含委派纪律、模型分档、PTC fan-out、CLI 目录或 child guard；这些是 better-subagent 的 per-Agent section，Apollo 不再生成第二份。文本是函数，每次组装读取活配置；改设置会让下一次请求的前缀缓存失效一次。

## 旧配置迁移

[src/migrate.ts](../src/migrate.ts) 在 Apollo apply 后运行，`mountMigration` 使用 `ctx.inject(['settings'])`；顺序为：

1. 有 Loader 时等待装配完成（`loader.await()`，有界）；
2. 等待 `legacyImport`（旧 eng.json）完成；
3. 有界轮询 `settings.describe()`，直到 `dsh-better-subagent` 与 `dsh-better-compact` 两个命名空间都出现（默认 5s，50ms 间隔）；
4. 子代理迁移 → 恢复 Apollo job 开关 → 压缩迁移，各自写入后重读验证；
5. 返回状态并记录日志（complete / pending / blocked / error）。

若目标命名空间一直不可读/不可写（例如双显式 bundle 导致写入被拒），日志明确要求重载 profile，迁移保持幂等，下次启动会再试；不宣告成功。迁移不删除旧值，也不创建迁移 sidecar。

来源缺失（旧预设行已被删除、或默认预设行不可读）时报告 `source-missing` 与需要处理的 row id；显式导入路径是把旧原生键手工写进 `dsh-better-compact` 行，或从升级前的 `cordis.patch.yml` 备份恢复该预设行。两个预设显式配置不同且无法确定活跃预设时报告 `ambiguous`，不猜。

### 子代理迁移

来源：`apollo-skills` 的**有效配置**。volatile 字段来自 `describe().value`；非 volatile 的 `trustedHosts` 来自旧行 raw config（`describe().value` 只投影 volatile 表单，不能用来判断 trustedHosts）。

**0.5.1 修复**：DSH 把 profile 覆盖行的 `name` 当 guard。旧 profile 若保留历史 `name: dsh-apollo`，Loader 会跳过该覆盖，`describe().value` 只剩默认值（例如用户显式 `subagents.eng: false` 会被看成默认 `true`）。迁移现在额外读取 `configEditor.configuration()` 中该行的 `override`，递归合并到有效配置之上：普通对象逐键合并，数组与所有标量（含 `false`/`0`/`""`/`[]`）整体覆盖。这样被跳过的显式值仍会迁移。`preset-eng` / `preset-eng-ptc` 的预设覆盖也按同样方式合并（`plugins` 数组整体替换），再读取原生 `compaction-basic`。

历史 name guard 同样会让仍活跃的 Apollo job `exitGuard` 静默回退到默认 false。现在迁移还会只把这个开关经 `settings.update` 恢复到 Apollo，并重读验证；不会激活其他已弃用字段。宿主 `describe().user` 会投影被跳过的旧覆盖，因此优先检查活动 Apollo entry 的 raw config：它已声明 `exitGuard` 时（尤其当前 scoped 行显式 false），不覆盖。child 目标仍按自己的 `user.childExitGuard` 存在性判断，不让两个开关互相覆盖。旧 unscoped 行保留，重复执行不重写。仅在子代理迁移完成/无需写入后恢复 job 开关，避免新 scoped 行遮蔽尚未导入的旧来源；写入拒绝为 pending，重读不一致为 error，均纳入顶层状态。

目标：`dsh-better-subagent` 的 `settings.describe()`：

- `target.user` 的存在性表示显式值（含 false/0/""/[]）；
- `target.base` 是目标继承层默认值；
- 只有目标缺失且来源值与目标默认值不同才写入，避免把默认值固化成覆盖层。

映射与规则：

| 来源（Apollo） | 目标 | 规则 |
|---|---|---|
| `tiers.fast` / `tiers.quality` | 同名 | 目标该档已有任一显式字段 → 整档不混写；否则来源档与目标默认不同才写 |
| `subagents.eng` / `global` | 同名 | 目标缺字段且值不同才写；显式 false 是值 |
| `subagents.codex/claude.*` | 同名 | 逐叶补齐：enabled、executable、profile（仅 codex）、permissionMode、defaultModel、models（含顺序/effort 元数据） |
| `exitGuard` | Apollo `exitGuard` + `childExitGuard` | 两份相同初值，随后独立配置；当前目标显式值（含 false）各自优先 |
| `trustedHosts` | `trustedHosts` | 目标字段为 volatile；迁移仍走 `configEditor.edit` 写 raw config（目标未声明且来源非空才写） |

写入：volatile 用 `settings.update(ns, patch, revision)`；`trustedHosts` 例外地走 target entry 的 `configEditor.edit` raw-config 路径。`settings.update` 会触发 reconcile，可能替换目标 entry 对象，因此写 `trustedHosts` 前重新从 `entries()` 取目标 entry。写后重新 `describe()`/读 raw config 校验，任何字段不一致按 `error` 报告。

### 压缩迁移

来源：活跃 Apollo 预设（`preset-eng` / `preset-eng-ptc`）里的原生 `compaction-basic` **显式**配置。预设内部行不出现在 `configEditor.entries()`；Apollo 从预设声明行的 `options.config.plugins` 读取。

- 预设行从 `configEditor.entries()` 里按 `name === '@deepseek-ai/dsh-agent-preset'` 找到；
- `config.plugins` 内递归查找 `cordis:group` 里的 `compaction-basic` 行；没有 `config` 或空对象表示没有来源；
- 默认预设身份取 `agentPresets.defaultId`：
  - 它是 `eng` / `eng-ptc` → 该预设权威；
  - 否则只有一个预设带显式配置 → 用它；两个显式配置相同 → 用共同值；
  - 两个显式配置不同且无法确定活跃预设 → `ambiguous`，不写、不猜，报告需要处理的预设行。
- 携带字段：`auto`、`thresholdRatio`、`headroomTokens`、`retainRatio` / `retainTokens`（互斥，同时出现则拒绝）、`summarizationProvider` / `summarizationModel`（半对则拒绝）、`maxTokens`、`compactionRetries`、`maxOverflowRetries`、`modelPolicies`；
- 目标 `user` 已有显式值优先；等于目标默认值不写；
- 迁移发生实际写入且目标未显式设置 `mode`、目标默认不是 `goal` 时补 `mode: 'goal'`；
- 写入 `settings.update('dsh-better-compact', patch, revision)`，重读按 effective value 校验。

原生默认值不会变成目标显式值：只有来源行里显式存在的键才会被携带。压缩配置是 volatile 保存、引擎载入时冻结快照；迁移后的设置需要重载 profile 才会被运行中引擎采用（inspect 的 `requiresReload` 可观察）。

Apollo 在迁移挂载时先登记启动门禁：验证完成前，`agent/pre-step` 阻止任务步骤，`llm/stream` 同时阻止不经过 pre-step 的手动摘要调用。迁移 pending/blocked/error 不得按默认配置继续执行；应检查日志后修复来源或目标并重载。若本次迁移改变 compact 的载入快照，持久化验证完成后仍要求重载，重载后确认无差异才放行。普通后续设置保存不关闭已通过的启动门禁，仍按原有“当前快照继续、重载后应用新值”语义处理。

宿主行明确 `disabled: true` 时，跳过该增强的迁移，不将其缺少 settings namespace 误判为全宿主故障；活动行缺失 namespace 仍报 pending。子代理增强被禁用时保留尚未迁出的旧来源，并暂缓会遮蔽该来源的旧 job 开关恢复，待重新启用后再迁移；已生效的 Apollo job 配置不变。停用 compact 增强时仍需按卸载说明启用原生 `compaction-basic`，以恢复 `/compact`；启动门禁不替用户改写禁用选择。

### 迁移测试

- [tests/migrate.test.mjs](../tests/migrate.test.mjs)：纯函数与 fake host 编排。覆盖显式 false/空值、目标优先（分档整档、models 空列表、保留方式二选一）、缺失来源、ambiguity、trustedHosts、写入拒绝、幂等、重读验证、有界等待。
- [tests/migration.runtime.test.mjs](../tests/migration.runtime.test.mjs)：真实 headless temp profile（需 `DSH_PACKAGE_ROOT`）。seed 0.4.x 风格 `apollo-skills` 配置与旧 `preset-eng-ptc` 原生压缩配置，启动 Apollo 后等待迁移，断言两个目标行的 effective 值、trustedHosts raw config、旧来源保留、无 CLI KV、第二次 `runMigration` 为 no-change 且 profile patch 不变。

## 提示词归属与快照

| 来源 | section | 内容 |
|---|---|---|
| Apollo | `eng:mode-instructions` | 通用工程纪律 + job-only Exit guard |
| better-subagent | `better-subagent:delegation` | 委派纪律 + fast/quality 分档；`eng-ptc` 追加 PTC fan-out |
| better-subagent | `better-subagent:child-guard` | 仅 `childExitGuard` 开启 |
| better-subagent | `better-subagent:cli-subagents` | 仅 CLI 后端在范围内且启用时 |

[scripts/render-prompts.mjs](../scripts/render-prompts.mjs)：

- 用临时 `DSH_HOME` 建 headless profile；
- 按各包 `files` 清单复制 Apollo、goal、better-subagent、better-compact 的发布布局到 profile `node_modules`（可用 `APOLLO_GOAL_SOURCE` / `APOLLO_SUBAGENT_SOURCE` / `APOLLO_COMPACT_SOURCE` 指向源码目录）；
- 配置 Apollo 行 `exitGuard:false` 与 better-subagent 行的占位分档；
- 真实装配 `eng` / `eng-ptc`，写出 [prompts/eng.md](../prompts/eng.md) / [prompts/eng-ptc.md](../prompts/eng-ptc.md)。

[tests/prompts.test.mjs](../tests/prompts.test.mjs)：

- 从快照 JSON 设置块重渲染 Apollo 段并断言包含在快照中；
- 断言 `better-subagent:delegation` 真实出现在 sections 列表，分档占位值来自设置块（不硬编码第二份新插件文案）；
- child guard 默认不出现；`eng-ptc` 的 fan-out 规则出现。

改了 Apollo 提示词、独立插件版本的提示词、或 DSH 预设后运行：

```sh
DSH_PACKAGE_ROOT="/…/node_modules/@deepseek-ai/dsh" npm run prompts
```

## 独立安装、组合与只读限制

### 独立 bundle 与 Apollo 的关系

- 行 id/name、浏览器页面键、CLI 身份路由都不因独立/集成而改变；
- Better DSH 集成槽别名由独立包注册（`dsh-better-dsh#<row>`、旧 `@menghuan1918/dsh-apollo#<row>`、`dsh-apollo#<row>`），全部指向同一行同一份配置；
- 独立安装不需要 Apollo 的 `eng` / `eng-ptc` 预设；better-subagent 在无这些预设时用 `subagents.global` 决定是否渲染/路由；
- 不复制 CLI 身份 KV：命名空间仍是 `apollo_cli_<sha256(profile.dir)[:16]>`，包名变化不重命名、不复制、不清空。

### 双显式 bundle 限制（DSH 0.2.2-rc.2）

同一 profile 同时显式选择 Apollo 与独立 better-subagent / better-compact 时：

- Loader 按行 id 只激活**一个**实例；工具、提示词 section、压缩引擎不重复；
- `configEditor.entries()` 仍能看到该行，`settings.describe()` 仍能读到值；
- 但 `settings.update` / `configEditor.edit` 的写入被宿主拒绝（实测信息：`Configuration for "<id>" is overridden by a home patch or command-line overlay`），即配置**只读**；
- Web 插件管理器里的“组合行 unaddressable”标记属于 UI；headless 冒烟只验证了实际写入限制，未点验该标签。

恢复：只保留一个显式入口（移除独立 bundle 或移除 Apollo），重启 profile。不要用两份入口做“保险”。

`node scripts/runtime-smoke.mjs both` 用真实 Loader/settings/configEditor 验证：每行一个实例、目标行可读、两个目标写入都被拒绝、单实例工具/提示词仍工作。

### 禁用与回退

- bundle 与有效 row 不是一回事：移除独立 bundle 不会移除 Apollo 插入的同名行；反之亦然。
- compact：Apollo 预设内声明了 engine 行，**只禁用独立 compact bundle 不会恢复预设内的原生压缩**；要恢复原生实现需移除 Apollo 或恢复使用 `compaction-basic` 的预设覆盖。
- subagent：移除 Apollo（或禁用其 `dsh-better-subagent` 行）后原生 subagent 工具仍可用；CLI-only 旧会话需要重装 better-subagent 才能续接。
- 卸载不删除原生压缩事件、goal 日志或 CLI KV；handoff 文件不是必需依赖，删除后仍从原生 checkpoint 恢复。
- 0.5.0 不保留双套并行执行：旧 Apollo 实现已删除，回退需换回 0.4.x 包并重启 profile；升级前备份 `cordis.patch.yml`。

## 安装、升级与卸载

### npm 安装

```sh
dsh plugin --profile <profile> add dsh-better-dsh@0.12.2-alpha.2
```

包发布后即可用此命令安装，并带入五个精确依赖、应用三份 bundle patch。安装后需要重启对应 profile 的 DSH 进程。本轮版本与精确依赖见上述包清单；发布后需重新验证 registry 干净安装。

> `0.11.4` 起支持 DSH `0.2.2-rc.2`；更早的 `0.11.3` 及子包旧版本会被 rc.2 的 `engines.dsh` 门禁跳过。

### GitHub 源码安装

```sh
dsh plugin --profile <profile> add github:omdsh-dev/dsh-better-dsh
```

GitHub main 仍是源码安装选项。它同样按 `package.json` 解析精确依赖；五个子包在 registry 可取得前，源码安装会因依赖 404 失败。

### 本地 link 安装

```sh
cd /absolute/path/to/dsh-better-dsh
# 五个子包尚未发布时不要直接 npm install（会因精确依赖 404 失败）。
# 先把本地目录/tarball 装进 bundle 的 node_modules；本工作区已经就绪。
npm install --no-save ./packages/dsh-better-ptc ./packages/dsh-better-ask-user \
  ./packages/dsh-better-subagent ./packages/dsh-better-goal \
  ./packages/dsh-better-compact
dsh plugin --profile <profile> add link:/absolute/path/to/dsh-better-dsh
```

注意：

- `dsh plugin add link:` 只链接 Apollo 本身，不会代装它的依赖；必须先 `npm install`（子包未发布时用本地目录/tarball `--no-save` 仅作验证）；
- 不要提交 `file:` / `link:` / Git 依赖；发布版必须保持精确 npm 版本；
- 不需要启动额外服务或构建 Web 资源；宿主提供 React。

### 核对

```sh
dsh --profile <profile> --dump-config
```

应看到 `apollo-skills`、`dsh-better-goal`、`dsh-better-compact`、`dsh-better-compact-engine`、`dsh-better-subagent`、`dsh-better-ptc`、`dsh-better-ask-user` 行和两个工程预设；`ui-user-questions` 应被禁用。若缺少独立插件的行，先确认依赖是否安装；若同时显式选中了独立 bundle，参考上面的只读限制。

### 升级

- 升级包后重启 profile；0.4.x → 0.5.x 的迁移见 [旧配置迁移](#旧配置迁移)；
- 迁移写入的 compact 设置需要再重载一次才会被运行中引擎采用；
- 升级 DSH 后先跑 `pnpm test`，漂移测试会按目标 DSH 安装比较预设；
- 版本契约：Node `^24.22.3 || >=26.13.1`，DSH `>=0.4.0-rc.1 <0.5.0`（验收基线 `0.4.0-rc.1`，配套 `@deepseek-ai/cordis@4.3.0`、`@deepseek-ai/schemastery@~3.21.0`）；更早 `0.3.0-rc.x` 版本不再提供兼容层。

### 卸载

```sh
dsh plugin --profile <profile> remove @menghuan1918/dsh-apollo   # 旧包；新包用 remove dsh-better-dsh
```

旧 unscoped 安装使用 `remove dsh-apollo`。卸载 Apollo 后，Apollo 插入的 goal / subagent / compact 行也会消失；如果之前单独安装过独立 bundle，需要按各自说明处理。卸载不删除 CLI KV、goal 日志或原生压缩历史。

### npm 发布顺序

本轮按以下顺序通过 GitHub Release 发布 npm；仅推送隔离发布分支与 tag，不修改共享 main，不升级/重启现有 3384 GUI。

当前阶段仍使用迁移前各子包的独立发布流程（归档的子仓里保留原 `.github/workflows/release.yml`）；monorepo 统一的子包发布 workflow 尚未完成。根包 `dsh-better-dsh` 用 GitHub Release 触发根 `.github/workflows/release.yml`，通过 npm trusted publishing（OIDC）发布，仓库里不存 npm token。tag 必须是 `v<package.json 的 version>`，CI 会先校验再跑测试和 `npm publish --provenance`。

1. 先发布变更的子包（本轮为 `dsh-better-ask-user@0.3.9-alpha.2`；其余四个保持 `dsh-better-ptc@0.2.4-alpha.1`、`@oh-my-dsh/dsh-better-subagent@0.5.7-alpha.1`、`dsh-better-goal@0.4.8-alpha.1`、`dsh-better-compact@0.5.3-alpha.1`，各自仓库的 Release）；
2. 在官方 registry（`https://registry.npmjs.org/`）确认所需版本可取得、可安装；
3. 再把 Better DSH 的精确依赖指向已发布版本，推已验证的发布提交及 tag 并发布 Better DSH Release（本轮为 `v0.12.2-alpha.2`）；
4. 子包版本可取得前，不要把指向它们的精确依赖推到 Apollo main，否则 `pnpm install` / GitHub 源码安装会 404。

## 测试与冒烟

### 0.2.3-alpha.3 验证契约

- 精确 npm 宿主：`@deepseek-ai/dsh@0.2.3-alpha.3`，Node `^24.22.3 || >=26.13.1`。`PROFILE_TEMPLATES` 从 `dsh-official-bundles` 导入，不再从 `dsh-app-boot` 导入。
- 工具准入：先用 `ToolStep.capture(ctx.tools, agent)`（`@deepseek-ai/dsh-tools/pipeline`）捕获本步声明，再把它作为 `toolStep` 传给 prompt assemble 与 batch `tools.execute({ calls, agent, signal, toolStep })`；alpha.3 已移除 `tools.resolve()`、`ToolSet.dispose()` 与 `ctx.tools.executable()`。pipeline 在进入 `tools/execute` 包装前就解析好定义，包装里不再需要准入查询。
- `ctx.tools.get()` 经所选根解析：PTC 根只回答 `run_code`，官方 `ask_user_question` 在 PTC 组合里对 `get()` 不可见但仍绑定在程序中；ask-user 影子必须用内置 schema 注册到 Agent 作用域，才能覆盖 PTC 绑定。
- projection 注册必须等待完成再读取；turn boundary 改走 AgentRegistry 的公开接口。compact 不通过覆盖宿主私有 `compactPressure` 扩展行为。
- 两套预设对齐 alpha.3 上游：standard 行用 `tool-document`（`tool-office` 已移除）、不再设置 `tool-fs.applyPatch`；PTC 使用 `tool-registry-ptc`（`tool-executor-ptc` 已移除）。`list_agents` 由原生 control 提供，不再挂已删除的额外子路径。
- 临时 profile 禁用 headless parser 后，需显式替换 `sandbox-policy` 的 `inject` 与配置，否则新版 headless bundle 引入的 `headlessStartup` 依赖会让 fs/shell/PTC 一直 pending。测试 profile 使用 `danger-full-access` 并显式固定 `permission.defaultPreset`，避免无 workspace-write 后端的主机拒绝执行或产生 `custom` 权限组合。
- `engines.dsh` 是硬门禁：根 bundle 不匹配会被 Loader 跳过；profile preflight 还会逐行检查插入的插件包，子包的 `engines.dsh` 不匹配时对应行会被禁用。根包与五个子包统一声明 `>=0.2.3-alpha.3 <0.3.0`（验收 `0.2.3-alpha.3`）；lazy-session-list 声明 `>=0.2.1-rc.2 <0.3.0`；改宿主版本必须同步改全部清单并重跑真实装配。
- 0.2.3-alpha.3 相对 alpha.2 的宿主差异：客户端插槽契约与标准 props 全部改从 `@deepseek-ai/dsh-client-ui-slots/client` 导入和扩展；`dsh-client-ui-primitives` / `dsh-client-ui-slots` 的包根变成宿主侧空插件，浏览器实现在 `/client`；`ctx.tools.get()/getAll()` 返回所选根的条目（PTC 根只有 `run_code`），插件必须先有选中根（native 或 PTC）才能查询，且不能再假定 `get()` 能看到 PTC 绑定；renderer 插件 `inject: ['modules']`，测试 harness 需挂载 client-modules 插件；run_code 的程序返回值不再进 `value.result`，模型可见输出改为脚本内 `inspect(...)`；新增 `dsh-client-ui-connectors`、`dsh-office-frame-forwarding-bundle`、`dsh-read-aloud-bundle` 等包。本地验证仍有 `APOLLO_PLUGIN_SOURCE_ROOT=$PWD/packages`。
- rc.2 子代理是具名、多层协作：原生 `subagent` 工具返回 `{kind:'activation', name}`；`list_agents` 展示树内名字；`send_message` 按名字寻址；`interrupt_agent` 在预设中默认关闭。等待由官方 `wait_agent` 提供（等收件箱的下一条输入，含子代理完成通知）；Better Subagent 不再注册自己的等待工具。
- rc.2 PTC 按运行时限限制工具调用总量，并支持显式环境 reset；`dsh-better-ptc` 的 deadline 暂停包装不得绕过 host 在调用前算出的 `maxSubCalls`，超限中止也不能被误报成 PTC 超时。
- 预设对齐 alpha.3 上游：`eng` 用 `tool-document`、保留 `tool-cordis`、`tool-subagent-control.interrupt:false` 与 standard 专属的 `skill-filesystem.customSkillDirs`；`eng-ptc` 只跟随 ptc 的增量（含 `tool-registry-ptc`），但按 eng 派生保留 `tool-cordis`，不复制 standard 专属 skill 目录。
- 解析锚点必须是临时 profile 的 manifest，并通过 `runProfile.resolvedProfile` 传入；不得从宿主安装目录的祖先误加载旧插件。helper 对自有 bundle 的实际 `packageDir` 作断言。共享 host 的依赖保持只读。
- `tests/plan-review.runtime.test.mjs` 覆盖真实 plan-mode → userQuestions → PTC Node runtime，等待超过 elapsed budget 和普通提问超时后仍需明确决策，且验证取消与剩余预算恢复。
- 当前 GUI 不作为 next 运行环境；模块/DOM 验证与真实浏览器、WebSocket、桌面实机验收分开记录。


### 0.3.0-rc.1 验证契约

- 宿主 `@deepseek-ai/dsh@0.3.0-rc.1`；Node 同上，Cordis 升到 `4.2.0`、Schemastery `3.20.0`，`pnpm-workspace.yaml` 的 `minimumReleaseAgeExclude` 整批同步到 `0.3.0-rc.1`。npmmirror 可能尚未同步该 alpha，安装用 `--registry=https://registry.npmjs.org/`。
- `Session` / `SessionStore` 在 `@deepseek-ai/dsh-session` 只剩接口：具体类在 `@deepseek-ai/dsh-session-store`，且每个 Session 绑定创建它的 `sessionData` 服务（`@deepseek-ai/dsh-session-data`）。脱离 Store 的冷会话用 `checkSessionLog` + `ArraySessionData(log, ctx.sessionData)` + `Session.fromData(data, { mode: 'restore', projections })`；测试里挂一个内存 provider（`createData` 返回 `ArraySessionData`），建存储会话再 `ctx.sessions.prepare/enter/announce`。
- `@deepseek-ai/dsh-session/surface` 子路径移除；浏览器安全的 surface 谓词改从 `@deepseek-ai/dsh-session/types` 取。
- `configEditor.configuration().override` 只投影 `name` 守卫匹配的行；被旧 `name: dsh-apollo` 跳过的历史值改从宿主 `dsh-app-boot` 的 `loadProfileDirectory(...).patches` 读取（根 bundle 把它声明为可选 peer）。
- `dsh-session-projection` 的 `checkpoint` / `restore` / `cachedSnapshot` 等已移除；测试改用 `readonlyView().getStates()` 编码行，再用内存 provider 重放。
- 版本闸门按 `includePrerelease` 语义会把 `0.3.0-rc.1` 算进旧的 `<0.3.0` 声明，所以旧 `engines.dsh` 会放行后在运行期踩缺失 API；本轮根包与五个子包统一改为 `>=0.3.0-rc.1 <0.4.0`，lazy-session-list 同步为 `>=0.3.0-rc.1 <0.4.0`。
- 真实宿主验证：`DSH_PACKAGE_ROOT=/path/to/0.3.0-rc.1/node_modules/@deepseek-ai/dsh APOLLO_PLUGIN_SOURCE_ROOT=$PWD/packages pnpm test`；`pnpm test:packages` 用工作区 0.3.0 devDeps 跑全部子包。

### 0.4.0-rc.1 验证契约

- 宿主 `@deepseek-ai/dsh@0.4.0-rc.1`，Node `^24.22.3 || >=26.13.1`，配套 `@deepseek-ai/cordis@4.3.0`、`@deepseek-ai/schemastery@~3.21.0`、`cosmokit@1.11.0`。根包与全部 6 个子包统一声明 `engines.dsh: ">=0.4.0-rc.1 <0.5.0"` 与 `peerDependencies["@deepseek-ai/cordis"]: "~4.3.0"`；安装需走官方源 `--registry=https://registry.npmjs.org/`。
- **Cordis 4.3.0 适配**：
  - 关联子服务改用 P19 冒号命名：`remote:userQuestions`、`remote:goals`、`connection:authentication`（`dsh-better-ask-user`、`dsh-better-goal`、`dsh-better-compact` 均已迁移）；
  - `ctx.on()` / `ctx.once()` 移除 `boolean` 简写，统一使用 `EventOptions`；
  - 接入 `fiber.signal` 协同卸载取消（`dsh-better-ptc` 运行时豁免、`dsh-better-ask-user` 客户端 claim/timeout、`dsh-better-dsh` 后台配置迁移均响应 fiber 卸载中断，避免自锁或悬挂轮询）。
- **预设与包体对齐**：上游移除 `dsh-workflow*`、`dsh-tool-workflow`、`dsh-agent-tool-presentation`、`dsh-tool-exec-host` 等包并在 `standard`/`ptc` 预设新增 `progress-updates`、扁平化原 `delegation` 分组；`presets/eng.patch.yml`、`presets/eng-ptc.patch.yml` 与 `dsh-better-compact/presets/better-compact.patch.yml` 全部同步对齐并通过逐字节漂移检查。
- **PTC 运行时与工具 SDK**：`dsh-ptc-runtime-node` 移除 `per-call` 与 `vm-script`，仅保留 `persistent-in-memory`（`programFormat: 'scoped-repl'`）；PTC 工具声明格式更新为 `tools.<name>:`。
- **用户提问与超时倒计时**：`AskUserQuestionRequest` 改为联合类型；`dsh-better-ask-user` 客户端补齐阻塞式 `request.timeout` 的 `watchTimeout` 倒计时与 `holdTimeout` 交互挂起。
- **压缩引擎对齐**：`dsh-compaction-basic` 新增 `retainTail`（默认 `false`）、`quote*` 与已回答回合边界的 `selectCompactableRange`，并将自动压力/切模型压缩改走内部 `compactRange()` 与 `agent/request-finish` 事件；`dsh-better-compact` 通过 `retainTail: true` 保持既有尾保留语义，同步 `selectCompactableRange` 与 `agent/request-finish` 门控，并在增强模式下将 `compactRange`（`owner: 'current-turn'`）桥接回 `compactRegion()`，同时将 `agents.createFromData` 迁移到 `AgentStartOptions`。
- **认证与测试宿主**：`connection.authenticatedUrl` 迁至 `@deepseek-ai/dsh-host-authentication-token`（经 `webserver/entry-url` 获取入口 URL）；`AgentRegistry.register` 移除，测试改用 `enter` + `announce`；`dsh-lazy-session-list` 支持通过 `DSH_PACKAGE_ROOT` 在 0.4.0-rc.1 宿主闭包下零跳过全量运行。

### 单元、组件与契约测试

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build:all
pnpm test:all

# 严格指定真实 DSH 安装（漂移、真实迁移测试）
DSH_PACKAGE_ROOT=/path/to/node_modules/@deepseek-ai/dsh pnpm test
```

测试栈使用 Node 内置 `node:test`。普通测试依赖 `js-yaml`、React 和 React TestRenderer；启用真实 next 客户端专项时，还须安装独立支持环境（不进入发布包、不修改宿主依赖）：

```sh
npm ci --prefix tests/fixtures/client-support
DSH_PACKAGE_ROOT=/path/to/node_modules/@deepseek-ai/dsh node --test tests/client.runtime.test.mjs
```

可用 `DSH_CLIENT_TEST_ROOT` 指向另一支持环境目录。该目录锁定真实 shell seed、DOM、Markdown 与 RemoteMock 所需依赖；目标版官方 client-test-runtime 发布入口仍引用未交付的源码路径，不能直接 Node 导入，因此专项使用真实 ClientModuleSystem、renderer 和 shell seeds，只为 CSS 提供 Node hook，不替换 JS 实现。无需启动 Web 服务。测试文件：

| 文件 | 覆盖重点 |
|---|---|
| [tests/apply.test.mjs](../tests/apply.test.mjs) | 插件导出契约；不再注册技能 provider；只注入 settings（不再注入 webServer） |
| [tests/assembly.test.mjs](../tests/assembly.test.mjs) | 顶层 patch 的禁用/插入行；精确依赖；与已安装独立 bundle 的跨包稳定行/engine 行比对；预设无第二份 registry/wait |
| [tests/client.test.mjs](../tests/client.test.mjs) | 行页保存/冲突/只读；集成设置 tab 漫游与草稿保留、共享表单订阅、外部更新及连续保存 revision |
| [tests/client.runtime.test.mjs](../tests/client.runtime.test.mjs) | 真实 next loader、全部 inject、SlotRegistry、ConfigForms、Modal、实际 Host YAML 保存与旧 revision CAS 拒绝 |
| [tests/plan-review.runtime.test.mjs](../tests/plan-review.runtime.test.mjs) | standalone/Apollo 的真实计划审批等待、批准/继续/取消、剩余预算和外层取消 |
| [tests/preset-compat.runtime.test.mjs](../tests/preset-compat.runtime.test.mjs) | eng/eng-ptc 同 profile 冷恢复：原 sessionId/header/history/title、预设投影驱动挂载、prompt 与工具可用性 |
| [tests/config.test.mjs](../tests/config.test.mjs) | 常量、默认值与权限枚举、volatile 投影、normalize 规则、活配置读取 |
| [tests/dsh-home.test.mjs](../tests/dsh-home.test.mjs) | `DSH_HOME` 的默认、绝对、`~`、相对与空白处理 |
| [tests/exit-guard.test.mjs](../tests/exit-guard.test.mjs) | job-only 判断、终态过滤、source kind、SessionId 参数、fail-open、用户中断、无豁免 |
| [tests/migrate.test.mjs](../tests/migrate.test.mjs) | 迁移纯函数与 fake host 编排（见上） |
| [tests/migration.runtime.test.mjs](../tests/migration.runtime.test.mjs) | 真实 temp-profile 迁移；含旧 `name: dsh-apollo` 被 Loader 跳过时从 `configuration().override` 恢复显式值的回归（无宿主时跳过） |
| [tests/mode-instructions.test.mjs](../tests/mode-instructions.test.mjs) | 只含通用纪律 + job 守卫；无委派/分档/CLI/PTC 文本；不依赖 tiers |
| [tests/owns-host.test.mjs](../tests/owns-host.test.mjs) | `declareOwnsHost` tap 注入位置、开关、去重、零路由 |
| [tests/packaging.test.mjs](../tests/packaging.test.mjs) | 真实 `npm pack --dry-run`：Specs/tests/scripts/prompts/tarball 不在清单 |
| [tests/prompts.test.mjs](../tests/prompts.test.mjs) | 快照与 Apollo 段一致；新插件 section 真实装配 |
| [tests/settings.test.mjs](../tests/settings.test.mjs) | 旧配置读取/导入优先级、Loader 等待、行页面策略、反代 tap、headless 降级 |
| [tests/upstream-drift.test.mjs](../tests/upstream-drift.test.mjs) | 预设结构、与上游 standard/ptc 差异白名单、engine 归一化、导出解析、engines 覆盖 |

`tests/upstream-drift.test.mjs` 与 `tests/migration.runtime.test.mjs` 在未设置 `DSH_PACKAGE_ROOT` 时跳过；显式设置后，无效路径/不兼容版本/缺失导出直接失败，而不是静默跳过。

### 真实宿主集成冒烟（无凭据、脚本化 LLM）

[scripts/runtime-smoke.mjs](../scripts/runtime-smoke.mjs) 使用 [scripts/lib/profile.mjs](../scripts/lib/profile.mjs) 建临时 home/profile，按各包 `files` 清单复制 Apollo + 五个独立包，注册脚本化适配器（不启动真实 CLI、不需要模型凭据）：

```sh
DSH_PACKAGE_ROOT=/path/to/node_modules/@deepseek-ai/dsh \
APOLLO_PLUGIN_SOURCE_ROOT=$PWD/packages node scripts/runtime-smoke.mjs apollo
# 或 standalone / both / all；APOLLO_PLUGIN_SOURCE_ROOT 让冒烟使用本地适配后的子包
```

| 场景 | 覆盖 |
|---|---|
| `apollo` | 每个稳定行恰好一个实例；迁移旧行/旧预设配置并重载采用 engine 快照；真实 `eng` 回合与 prompt section；native `subagent` 返回名字 → 官方 `wait_agent` 等完成通知；手动 `/compact` 经 better-compact 预设 engine；HTTP inspect；真实后台 job 退出守卫（启动 job → steer → 模型 job_kill → 回合收尾）；保存 compact 设置 → `requiresReload` → 重启 → `activeConfig` 更新 |
| `standalone` | 只选两个独立 bundle；无 Apollo 行/预设；global 范围渲染 delegation；`wait_agent`/host-plane engine/手动压缩/inspect |
| `both` | Apollo + 两个独立 bundle 同时显式选中；每行一个实例；行可读但写入被拒（rc.2 只读限制）；单实例工具/提示词仍工作 |

通过标准：输出 `APOLLO_INTEGRATION_SMOKE_PASSED` 且进程退出码为 0。脚本不会修改用户当前 profile，也不会启动 Web GUI。默认复制 `node_modules` 中的安装包；联合验证尚未发布的子插件时，可设置 `APOLLO_PLUGIN_SOURCE_ROOT=/path/to/dsh-apollo/plugins`，按包名从本地子仓库复制同样的发布文件布局。registry 安装验证应不设该变量。

### PTC 阻塞等待验证

```sh
DSH_PACKAGE_ROOT=/path/to/node_modules/@deepseek-ai/dsh \
APOLLO_PLUGIN_SOURCE_ROOT=/path/to/Code node scripts/ptc-smoke.mjs
```

脚本启动真实临时 `eng-ptc` profile，由确定性模型适配器发出 `run_code`，经真实工具注册表调用子代理与提问。1 秒程序预算下验证 2.5 秒子代理等待和提问不会提前超时，普通计算/普通嵌套工具仍会超时，阻塞调用结束后恢复剩余计时，用户取消传播到问题 carrier，后台 job 可被收集。它不调用付费模型或重启当前 GUI。PTC 包另有真实 Node worker 回归，覆盖并发等待、嵌套预算、rc.2 调用总量限制、环境 reset 和合法特殊工具名。

### 真实验证边界

- 本仓库不运行真实 Codex/Claude CLI；两个子包各自的 `cli-smoke` / runtime smoke 负责真实 CLI 生命周期。
- 真实模型摘要保真、缓存命中率、S3 可视化页面的 GUI 验收不在 Apollo 侧冒烟内。
- 本轮未升级或重启当前 `http://127.0.0.1:3081` GUI；rc.2 验证使用独立 `DSH_HOME`、临时 web profile 与 3399 端口。客户端专项使用真实模块加载器与隔离 DOM，不等于浏览器/WebSocket E2E 或桌面实机。
- 单元测试通过不等于 registry 发布/安装路径通过；每次 Release 后均需核对 registry 和干净安装。

## 历史兼容

### 旧版交付机制

早期版本用 `<dshHome>/.agent-presets` 同步预设副本。DSH 0.2.1 起预设由 bundle patch 的 `config.plugins` 直接承载，旧副本机制已删除。升级后残留旧目录不再被读取，可手动清理。

### CLI 身份与续接

- 外部 provider 仍是 `codex` / `claude`，内部 durable 路由仍是 `apollo-cli-codex` / `apollo-cli-claude`（定义在 better-subagent，Apollo 不复制）；
- CLI 身份 KV 命名空间 `apollo_cli_<sha256(profile.dir)[:16]>`、version、`sessions` 表与 per-record 布局不变；同 profile 路径升级后可续接；
- 会话 header 中的 child/parent、cwd、delivered、`remoteId`、profile 哈希含义不变；不为新包名伪造“同名子代理”；
- 已启动但没有可靠 `remoteId` 的会话拒绝恢复；发布后的失败轮次不自动重投已记 delivered 的输入（由 better-subagent 负责）。

### goal 与压缩

- 目标域继续使用原生 goal/change v1 日志与 projection（由 better-goal 拥有），安装/升级不自动改 phase、预算或 activation；
- 原生压缩事件/checkpoint 格式不变；better-compact 只替换公共 summarize 扩展并保留原生事务；回退原生压缩后仍可重放标准 checkpoint；
- `eng` / `eng-ptc` 预设 ID 不变；会话仍按这两个 ID 恢复。

### 版本范围

根包与五个子包的 `engines.dsh` 统一为 `>=0.3.0-rc.1 <0.4.0`，验收基线 `0.3.0-rc.1`；Node `^24.22.3 || >=26.13.1`，Cordis `~4.2.0`、Schemastery `~3.20.0`。升级 DSH 后仍须重新运行漂移与真实运行时测试，不能仅放宽版本声明。历史配置键、包名、row ID、预设 ID 和兼容 URL 别名保留，不等于维护旧宿主 API 分支。当前根 bundle 为 `0.12.4`，五个依赖已指向 registry 上的正式版；发布顺序仍是先子包、后根包。

## 实现入口、打包与发布

### 文件地图

| 文件 | 职责 |
|---|---|
| [package.json](../package.json) | 包元数据、bundle patch 顺序、浏览器注入、精确依赖 |
| [cordis.patch.yml](../cordis.patch.yml) | 原生 goal/compaction/官方 Web 提问卡片禁用；goal、compact companion/engine、subagent、shared ptc、ask-user、`apollo-skills` 顶层行 |
| [presets/eng.patch.yml](../presets/eng.patch.yml) / [presets/eng-ptc.patch.yml](../presets/eng-ptc.patch.yml) | 两套预设的行清单唯一事实源 |
| [presets/eng/plugins/exit-guard/src/index.ts](../presets/eng/plugins/exit-guard/src/index.ts) | job-only 退出守卫（构建到 `lib/index.js`） |
| [presets/eng/plugins/mode-instructions/src/index.ts](../presets/eng/plugins/mode-instructions/src/index.ts) | 工程纪律 + job 守卫提示词（构建到 `lib/index.js`） |
| [src/index.ts](../src/index.ts) | 主宿主行入口：settings、旧配置迁移（无技能 provider） |
| [src/config.ts](../src/config.ts) | 正式配置 schema、deprecated 字段、规整与活配置读取 |
| [src/settings.ts](../src/settings.ts) | 行页面策略、旧文件导入、legacyImport 就绪 Promise |
| [src/owns-host.ts](../src/owns-host.ts) | `declareOwnsHost` index tap（唯一 web helper） |
| [src/migrate.ts](../src/migrate.ts) | 子代理/压缩迁移、有界等待、重读验证、pending/ambiguity |
| [src/client/index.ts](../src/client/index.ts) | 通用行设置与集成设置工作台；构建为 `lib/client.js` closure |
| [scripts/render-prompts.mjs](../scripts/render-prompts.mjs) / [prompts/](../prompts/) | 真实装配的系统提示词快照及生成脚本 |
| [scripts/runtime-smoke.mjs](../scripts/runtime-smoke.mjs) | 三组合真实宿主集成冒烟 |
| [scripts/lib/profile.mjs](../scripts/lib/profile.mjs) | 临时 profile、发布布局复制、鉴权与行计数 helper |

### 打包与 Specs 排除

私有设计 Specs（`docs/specs/`）不得进入 Git 或 npm：

- 本仓库 Git 私有排除规则忽略该目录（worktree 共享主仓库 `.git/info/exclude`）；
- `package.json` 的 `files` 列出 `lib/**/*.js`、`lib/**/*.d.ts`、`lib/**/*.js.map`、preset 的构建产物、`docs/DEVELOPMENT.md`、`third-party`、`cordis.patch.yml`、`README.md`、`LICENSE`；
- [.npmignore](../.npmignore) 再次排除 `docs/specs/`、tests/scripts/prompts/.github/tarball/package-lock、TS 源码与 `lib/client.cjs`；
- [tests/packaging.test.mjs](../tests/packaging.test.mjs) 跑真实 `npm pack --dry-run --json` 断言清单。

### 发布

完整的多仓发版顺序、submodule 指针约束、OIDC trusted publishing 与验证清单见 [RELEASE.md](RELEASE.md)。

## 许可与致谢

本包采用 **Apache-2.0**，全文见 [LICENSE](../LICENSE)。

| 内容 | 来源 | 许可 |
|---|---|---|
| `presets/eng.patch.yml` / `presets/eng-ptc.patch.yml` 的 `config.plugins` 块（改编自 DSH 标准 / PTC 预设） | DeepSeek Harness | MIT，见 [presets/eng/NOTICE](../presets/eng/NOTICE) 与 [third-party/LICENSE-MIT-dsh-standard-preset](../third-party/LICENSE-MIT-dsh-standard-preset) |

子代理与压缩实现及第三方内容分别在各自仓库保留版权/许可声明。