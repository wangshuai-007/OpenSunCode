# cookiecloud 模块

## 职责

- 请求 CookieCloud `/get/{uuid}` 接口
- 解密 `encrypted` 密文
- 从 `cookie_data` 中提取 `developers.weixin.qq.com` 相关 cookie

## 行为规范

- 当前支持 `Salted__` 格式密文
- 默认过滤 `developers.weixin.qq.com` 与 `open.weixin.qq.com`
- 提取后的 cookie 会被标准化并去重

## 依赖关系

- 依赖 Node `crypto`
- 被 `cli` 与 GitHub Action 复用
