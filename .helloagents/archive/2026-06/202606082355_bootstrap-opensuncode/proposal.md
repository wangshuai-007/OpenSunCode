# proposal

- 方案包名称: bootstrap-opensuncode
- 创建日期: 2026-06-08
- 类型: implementation

## 1. 需求

### 背景

微信开放社区的小程序码图片地址依赖登录态，普通前端页面无法直接跨域读取并持久化。

### 目标

- 新建开源项目 `opensuncode`
- 提供本地扫码登录后抓图并落盘的能力
- 提供按 `appid` 的 CLI 快速抓图能力
- 提供 GitHub Action + CookieCloud 的自动同步能力

### 约束条件

- 本地浏览器必须可用
- CI 中不执行扫码登录，只使用 CookieCloud
- 只保存图片和索引，不提交本地 session cookie

### 验收标准

- 本地服务可以启动并发起扫码登录
- CLI 可以按 appid 执行抓图
- GitHub Action 可以按单个 appid 或配置文件批量同步

## 2. 方案

### 技术方案

- 本地链路：Node.js + `playwright-core` 启动受控 Chrome/Edge，完成扫码登录并提取 cookie
- 抓图链路：Node `fetch` 复用 cookie 请求 `personal/suncode/{appid}`，按内容类型保存图片
- CI 链路：Node 请求 CookieCloud `/get/{uuid}`，解密 `encrypted` 字段后提取 cookie，再执行同一套抓图逻辑

### 影响范围

- `src/server/`：本地服务与浏览器会话管理
- `src/cookiecloud/`：CookieCloud 解密与提取
- `src/downloader/`：图片抓取与索引更新
- `.github/workflows/`：自动同步工作流

### 风险评估

- 微信开放社区可能变更登录或图片接口
- CookieCloud 新密文格式可能需要扩展新的解密分支

## 3. 技术决策

### bootstrap-opensuncode#D001

本地场景不走浏览器页面直读图片，而走 Node 侧受控浏览器登录与服务端抓图；CI 场景不走扫码，只走 CookieCloud cookie 拉图。
