<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/omdsh-dev/dsh-better-compact/main/docs/assets/banner-dark.svg">
    <img src="https://raw.githubusercontent.com/omdsh-dev/dsh-better-compact/main/docs/assets/banner-light.svg" width="100%" alt="Part of Better DSH — dsh-better-compact">
  </picture>
</p>

<h1 align="center">dsh-better-compact</h1>

<p align="center">把压缩从黑盒变成可观察、可调节的过程，并让每一档设置立即反映到过程图。</p>

<p align="center">
  <a href="https://www.npmjs.com/package/dsh-better-compact"><img src="https://img.shields.io/npm/v/dsh-better-compact.svg" alt="npm 版本"></a>
  <a href="LICENSE"><img alt="Apache-2.0" src="https://img.shields.io/github/license/omdsh-dev/dsh-better-compact?color=blue"></a>
  <a href="package.json"><img alt="DSH 0.2.2-rc.2 / rc.3" src="https://img.shields.io/badge/DSH-0.2.2--rc.2%20%7C%20rc.3-4B32C3"></a>
  <a href="https://github.com/omdsh-dev/dsh-better-dsh"><img alt="Part of Better DSH" src="https://img.shields.io/badge/part%20of-dsh--better--dsh-2F80B7"></a>
</p>

<p align="center">
  <a href="https://github.com/omdsh-dev/dsh-better-dsh">Better DSH 插件集合</a> ·
  <a href="#安装">安装</a> ·
  <a href="#它拥有什么">它拥有什么</a> ·
  <a href="#设置">设置</a> ·
  <a href="#与-better-dsh-的关系">与 Better DSH 的关系</a>
</p>

## 它做什么

- native / goal / file-handoff / custom 四种模式（custom 提示词默认填入 goal 指令模板）
- 预算、阈值、headroom 与保留策略
- 摘要模型 / 路由 / 输出预留
- 检查点摘要可渲染成图片附加（[summaryImage](docs/SUMMARY-IMAGE.md)）：固定 Noto Sans SC 字体，设置页一键从 npm 下载（源站优先，镜像回退），跨设备排版一致；字号、行高、边距与页码可在设置页调整，默认 12px/17px/22px/无页码
- 只读诊断与实时过程可视化

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/omdsh-dev/dsh-better-compact/main/docs/assets/ownership-dark.svg">
    <img src="https://raw.githubusercontent.com/omdsh-dev/dsh-better-compact/main/docs/assets/ownership-light.svg" width="100%" alt="dsh-better-compact 与 Better DSH 的装配关系">
  </picture>
</p>

## 安装

```sh
# 只安装这个插件
dsh plugin --profile <profile> add dsh-better-compact@0.5.3-alpha.1

# 或安装 Better DSH（会自动带上所有独立插件）
dsh plugin --profile <profile> add dsh-better-dsh@0.11.7
```

包内直接带预构建的 `lib/`，安装即用，不需要本地构建。

> 安装 / 升级 / 换包后必须重启对应 profile；只刷新网页不够。

## 它拥有什么

| | |
|---|---|
| 稳定行 id | `dsh-better-compact + dsh-better-compact-engine` |
| 入口 / 工具 | 压缩引擎行 · `/better-compact/api/inspect` · 压缩设置页 |
| 设置 | 模式、auto、阈值 / headroom / 保留、摘要模型、重试、模型规则 |
| npm 包 | `dsh-better-compact@0.5.3-alpha.1` |
| 仓库 | https://github.com/omdsh-dev/dsh-better-compact |

## 设置

可以在 Plugins 页的 `dsh-better-compact + dsh-better-compact-engine` 行设置，也可以在 Better DSH 详情页的「集成设置」里打开同名页面。两个入口共用同一份配置和同一个设置组件，不会产生第二份存储。

- 引擎使用载入时冻结的快照；保存设置后需要重载 profile 才会被采用。
- Better DSH 的两套工程预设内直接带 engine 行；移除独立 bundle 不会移除它。

## 与 Better DSH 的关系

- **同一个稳定行**：独立安装或由 `dsh-better-dsh` 装配，行 id 和设置命名空间都不变。
- **旧入口兼容**：早期 Apollo 集成使用的行配置键仍然注册，指向同一份配置。
- **可以单独使用**：不安装 Better DSH 也能工作；只是不会得到工程预设、流程技能或后台 job 守卫。
- **Apache-2.0**：本仓库与 Better DSH 的其他仓库统一使用 Apache License 2.0。

## 开发

源码是 TypeScript，`lib/` 是 tsdown 的预构建产物并随仓库提交；改源码后必须重建。

```sh
npm install                        # 构建与测试工具链
node scripts/link-dsh-types.mjs    # 指向已安装的 DSH 运行时，取到 @deepseek-ai/* 类型
npm run typecheck                  # tsc --noEmit（host 面 + client 面）
npm test                           # 单元 / 组件测试（图片渲染用仓库内的字体子集夹具）
npm run build                      # tsdown + tsc 声明，重建 lib/
npm run font:fetch                 # 预取固定字体（图片检查点的真实字体，约 29 MB）
npm run smoke                      # 真实 profile 运行时冒烟（需要 rc.2 / rc.3 宿主）
```

以源码形态装进 profile 时用本地路径，改完重建 `lib/` 再重启：

```sh
dsh plugin --profile <profile> add /absolute/path/to/dsh-better-compact
```

实现与测试说明见 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。

## 许可

[Apache License 2.0](LICENSE)。
