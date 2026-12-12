# AGENTS.md — Better DSH

Better DSH bundle 主仓；6 个子包各自维护独立 Git 仓库，以 `git submodule` 挂载在 `packages/*`（纳入根 pnpm workspace 联调）。版本与依赖以 `package.json` 为唯一事实源，不在本文件硬编码版本号。

## 常用命令

- `pnpm install --frozen-lockfile` — 校验锁文件安装
- `pnpm typecheck` — 根包与全部子包 TypeScript 检查
- `pnpm build:all` — 构建根包与全部子包（`lib/` 不提交）
- `pnpm test` / `pnpm test:packages` / `pnpm test:all` — 根包 / 子包 / 全量测试（根单测用 `node --test tests/*.test.mjs`，避免误扫 `packages/`）
- `pnpm --filter <pkg> test` — 单包构建并测试

## 全局规则

- **构建产物**：主仓与全部子仓均不提交 `lib/`；`pretest`/`prepare` 自动构建。
- **依赖红线**：主仓 `dependencies` 必须固定官方 npm registry 的精确版本，禁止提交 `workspace:*`、`file:`、`link:`、`git:`。
- **Submodule 红线**：`.gitmodules` 追踪各子仓 `main`；主仓发版前，全部子仓指针必须落在已推送且对应 npm 已发布版本的提交上。
- **工作区隔离**：保留无关未提交改动；需要隔离分支开发时使用 `.agents/worktrees/`，不在主检出切来切去。
- **密钥安全**：测试夹具与实验输出禁止使用 `{{…}}` 占位符（环境会替换为真实密钥）；发现泄漏先定位清理、不打印内容。
- **UI 与文案**：UI 改动遵循 `/uiux-design` 与 `docs/UI-KIT.md`；每改完一面须在真实 DSH 实例截浅色/深色/390px/脏态图确认；文案写清真实行为与代价，中英与术语表同步。
- **文档与许可**：保持中文文档与既有命名；保留根与子包 `third-party/` 的 NOTICE/LICENSE。

## 文档目录

| 文档 | 内容 |
|---|---|
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | 架构、行模型、配置迁移、测试边界与真实宿主冒烟 |
| [docs/RELEASE.md](docs/RELEASE.md) | 多仓发版顺序、submodule 指针约束、OIDC 发布与验证 |
| [docs/UI-KIT.md](docs/UI-KIT.md) | 视觉 Token、布局、文案术语表、测试契约与 UI 验收清单 |
| `packages/<pkg>/AGENTS.md` | 各子包独立命令、特有红线与本包文档索引 |
