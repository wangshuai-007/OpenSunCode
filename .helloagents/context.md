# 项目上下文

## 基本信息

- 名称：opensuncode
- 目标：保存微信开放社区受保护的小程序码图片
- 主要运行环境：Node.js 22+

## 技术上下文

- 语言：ESM JavaScript
- 运行库：Node.js 内置模块 + `playwright-core`
- 本地交互：原生 `http` 服务 + 本地静态页面
- 自动化场景：GitHub Actions + CookieCloud

## 项目概述

本项目拆分为两条抓取链路：

1. 本地链路：通过受控 Chrome/Edge 打开微信开放社区登录页，扫码成功后复用登录态抓图
2. CI 链路：通过 CookieCloud 拉取加密 cookie，解密后直接请求受保护图片接口

## 开发约定

- 登录态文件只保存在 `data/session/`
- 仓库内只追踪 `assets/suncodes/` 的图片与清单，不提交本地 cookie
- `config/apps.json` 用于批量同步 appid 列表
- `config/cookiecloud.local.json` 用于本地页面和 CLI 共享 CookieCloud 配置，不纳入 git

## 当前约束

- 图片地址依赖微信开放社区登录态
- 浏览器前端无法跨域直接读图，因此抓图逻辑必须在 Node 侧执行
- 当前只兼容 CookieCloud 常见的 `Salted__` 返回密文格式
