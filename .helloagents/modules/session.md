# session 模块

## 职责

- 启动受控 Chrome/Edge
- 打开微信开放社区登录页
- 轮询登录状态并持久化 cookie

## 行为规范

- cookie 文件写入 `data/session/developers.weixin.cookies.json`
- 清理登录态时同时删除本地缓存 cookie 与浏览器 profile
- 登录校验统一通过 `getuserinfo` 接口判断

## 依赖关系

- 依赖 `playwright-core`
- 依赖 `downloader/fetcher` 的登录校验逻辑
