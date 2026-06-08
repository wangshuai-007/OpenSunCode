## [0.1.0] - 2026-06-08

### 新增
- **[bootstrap]**: 初始化 opensuncode 项目，交付本地扫码登录抓图、CLI、CookieCloud 集成与 GitHub Action 自动同步能力 — by unknown
  - 方案: [202606082355_bootstrap-opensuncode](archive/2026-06/202606082355_bootstrap-opensuncode/)
  - 决策: bootstrap-opensuncode#D001(本地链路使用受控浏览器登录，CI 链路使用 CookieCloud cookie 拉图)

### 快速修改
- **[cookiecloud]**: 增加页面可编辑的 CookieCloud 本地配置，并让 CLI/服务端共享 `config/cookiecloud.local.json` — by unknown
  - 类型: 快速修改（无方案包）
  - 文件: src/shared/cookiecloudConfig.js, src/server/httpServer.js, web/index.html, web/app.js
