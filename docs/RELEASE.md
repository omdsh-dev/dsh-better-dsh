# 多仓协作与发布规范

本文档定义 `dsh-better-dsh` 主仓与 6 个独立子仓（挂载在 `packages/*`）的 Git Submodule 协作、依赖版本管理与 npm 发布流程。

## 1. 仓库拓扑与 Submodule 规则

- **纯多仓 + Submodule**：主仓只承载 Better DSH bundle 本体；6 个子包各自维护独立 GitHub 仓库（`omdsh-dev/<pkg>`），通过 `git submodule` 统一挂载在 `packages/*`。
- **分支追踪**：`.gitmodules` 统一追踪各子仓 `main` 分支。克隆完整工作区使用 `git clone --recursive`。
- **指针更新规则**：
  - 日常开发可在子仓提交并在主仓更新 submodule 指针，用于本地 pnpm workspace 联调。
  - **主仓发版前强约束**：6 个子仓的 submodule 指针必须全部落在**已推送到远端**且**与 npm 已发布版本一致**的提交上（无未推送提交、无脏工作区）。
- **构建产物统一**：主仓与全部 6 个子仓（含 `dsh-better-compact`）均不向 Git 提交 `lib/` 构建产物；构建由 `pretest` / `prepare` 在测试与发布前完成。
- **隔离开发**：保留无关未提交改动；需要隔离分支开发时在 `.agents/worktrees/` 新建 worktree，不在主检出上反复切换。

## 2. 依赖与版本约定

- **精确 npm 版本**：主仓 `package.json` 的 `dependencies` 必须固定为已在官方 npm registry 发布的精确版本号（以 `package.json` 为唯一事实源，不在文档中重复维护硬编码版本清单）。
- **禁止提交本地协议**：不得提交 `workspace:*`、`file:`、`link:`、`git:` 或范围说明符作为正式依赖。
- **官方 Registry 校验**：发布验证必须使用 `https://registry.npmjs.org/`，避免国内镜像（如 npmmirror）同步滞后导致误判。
- **宿主 Schema 对账**：若子包对 DSH 官方工具做了影子注册（如 `dsh-better-ask-user` 在 PTC 根下内置官方 schema），发布前必须核对内置 schema 与当前目标 DSH 版本一致，否则会在 PTC 根下静默退回官方工具。

## 3. 发布顺序

由于子包之间及主仓对子包存在精确版本依赖，发布必须严格遵循依赖拓扑顺序：

1. **`dsh-better-ptc`**（底层单例 PTC deadline 豁免服务）
2. **其余子包**（依赖 `dsh-better-ptc` 或独立的包）：
   - `dsh-better-ask-user`
   - `@oh-my-dsh/dsh-better-subagent`
   - `dsh-better-goal`
   - `dsh-better-compact`
   - `dsh-lazy-session-list`（按需独立发版，不在 bundle 依赖中）
3. **`dsh-better-dsh` 主仓 bundle**（待全部依赖子包在官方 registry 可取得后发布）

## 4. 子包发布流程

1. 确认基于子仓最新 `main`（或已 rebase 到最新基线），不从旧分支发版。
2. 更新子包 `package.json` 版本与依赖，跑通 `pnpm typecheck` 与测试。
3. 创建 `v<version>` tag 与 GitHub Release（由各子仓 release workflow 通过 OIDC trusted publishing 发布；预发布版本必须带 `--tag alpha`，否则 npm 拒绝发布）。
4. 在 `https://registry.npmjs.org/` 确认新版本可取得。
5. 若在 `release/*` 分支发版，发版后将其 fast-forward 合回该子仓 `main` 并推送（发布 workflow 仅在 `release: published` 触发，推送 `main` 不会重发）；推送前确认 `main` 是祖先、tag 已在 `HEAD` 上、无未解除的 branch protection。

## 5. 主仓 Bundle 发布流程

1. 确认当前分支已 rebase 到最新 `main` / release 基线。
2. 确认 6 个 `packages/*` submodule 指针均已指向各子仓已推送且对应已发布 npm 版本的提交。
3. 更新主仓 `package.json` 版本号与 5 个子包精确依赖版本，执行 `pnpm install` 刷新 `pnpm-lock.yaml`，再以 `pnpm install --frozen-lockfile` 验证干净安装。
4. 运行全量校验：
   ```sh
   pnpm test:all
   ```
   （若本机有真实目标 DSH 安装，额外设置 `DSH_PACKAGE_ROOT` 跑漂移与冒烟测试，见 [DEVELOPMENT.md](DEVELOPMENT.md)。）
5. 创建 `v<version>` tag 与 GitHub Release。`.github/workflows/release.yml` 使用 pnpm 安装、构建、测试，并通过 npm trusted publishing（OIDC）发布；仓库不存放 npm token。预发布版本必须使用 `--tag alpha`。
6. Release 完成后在官方 registry 验证干净安装与运行时装配。
