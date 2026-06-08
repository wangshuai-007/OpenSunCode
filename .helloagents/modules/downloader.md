# downloader 模块

## 职责

- 校验微信开放社区登录态
- 请求受保护的小程序码图片接口
- 按 `appid` 保存图片并更新 `assets/suncodes/index.json`

## 行为规范

- 非图片响应统一按错误处理
- 同一 `appid` 重新抓取时会替换旧文件
- 输出清单包含来源、大小、保存时间与相对路径

## 依赖关系

- 依赖 `shared/cookies` 生成请求头
- 被 `session` 和 `cli` 共同使用
