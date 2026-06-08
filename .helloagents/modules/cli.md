# cli 模块

## 职责

- 解析命令行参数
- 统一调度本地登录链路与 CookieCloud 链路
- 输出本地服务、单个 appid 抓图、批量同步的执行结果

## 行为规范

- `fetch`：本地无登录态时自动尝试启动扫码登录
- `sync`：读取 `config/apps.json` 批量抓图
- `cookiecloud-fetch` / `cookiecloud-sync`：只依赖 CookieCloud cookie，不拉起浏览器

## 依赖关系

- 依赖 `session` 模块完成本地登录
- 依赖 `cookiecloud` 模块完成 CI cookie 获取
- 依赖 `downloader` 模块完成图片下载与保存
