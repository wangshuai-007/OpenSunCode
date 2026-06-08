# 模块索引

| 模块 | 职责 | 关键文件 |
| --- | --- | --- |
| cli | 命令解析、本地抓图、批量同步、CookieCloud 同步入口 | `src/cli.js` |
| session | 本地浏览器登录、cookie 持久化、登录态校验 | `src/server/sessionManager.js` |
| cookiecloud | CookieCloud 拉取、解密与 cookie 扁平化 | `src/cookiecloud/*.js` |
| downloader | 登录校验、图片抓取、文件落盘、索引更新 | `src/downloader/*.js` |
