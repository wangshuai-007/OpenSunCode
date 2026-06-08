# opensuncode

`opensuncode` 是一个面向微信开放社区受保护小程序码图片的抓取工具集，目标是把这条链路拆成两个稳定场景：

- 本地场景：启动一个简易服务或命令行，拉起受控浏览器完成扫码登录，然后抓取 `developers.weixin.qq.com/community/ngi/personal/suncode/{appid}` 图片并保存到仓库。
- CI 场景：GitHub Action 通过 `CookieCloud` 拉取加密后的 cookie，解密后直接请求图片地址，并把新图片提交回仓库。

## 为什么要这样做

这个图片地址不是公开静态资源，而是依赖微信开放社区登录态的受保护接口。普通前端页面即使能显示登录二维码，也无法在浏览器里直接跨域读取图片响应并上传服务器，所以需要把“登录态复用”和“图片抓取”放到 Node 侧完成。

## 功能概览

- 本地简易服务：提供登录状态查看、扫码登录、按 `appid` 抓取并保存图片
- 命令行：
  - `opensuncode login`
  - `opensuncode fetch <appid>`
  - `opensuncode sync --config config/apps.json`
  - `opensuncode cookiecloud-fetch <appid>`
- 图片保存：
  - 输出目录：`assets/suncodes/`
  - 清单文件：`assets/suncodes/index.json`
  - 公开引用：优先用 `relativePath`，发布后自动补 `pagesUrl` 和 `jsdelivrUrl`
- GitHub Action：
  - 支持手动触发单个 `appid`
  - 支持按 `config/apps.json` 批量同步
  - 使用 `CookieCloud` 拉取 cookie，不在 Action 中执行扫码登录

## 目录结构

```text
.
├─ .github/workflows/
├─ assets/suncodes/
├─ config/
├─ data/
├─ src/
│  ├─ cookiecloud/
│  ├─ downloader/
│  ├─ server/
│  └─ shared/
├─ tests/
└─ web/
```

## 本地使用

### 1. 安装依赖

```bash
npm install
```

### 2. 启动本地服务

```bash
npm run serve
```

默认会启动到 `http://127.0.0.1:4626`。

服务里的“启动扫码登录”会拉起一个受控 Chrome/Edge 窗口。扫码成功后，项目会把登录态 cookie 存到 `data/session/developers.weixin.cookies.json`，后续抓取会优先复用这份 cookie。

### 3. 命令行快速抓图

```bash
npm run fetch -- wxcff7381e631cf54e
```

如果本地没有有效登录态，CLI 会自动尝试打开浏览器登录页并等待扫码完成。

### 4. 批量同步

先按需修改 `config/apps.json`：

```json
{
  "apps": [
    {
      "appid": "wxcff7381e631cf54e",
      "name": "微信开发者助手"
    }
  ]
}
```

然后执行：

```bash
npm run sync
```

## CookieCloud 集成

CI 或无头场景不做扫码登录，只依赖 CookieCloud。

支持以下环境变量：

- `COOKIE_CLOUD_HOST`
- `COOKIE_CLOUD_UUID`
- `COOKIE_CLOUD_PASSWORD`
- `COOKIE_CLOUD_DOMAIN_KEYWORDS`，可选，逗号分隔，默认只过滤 `developers.weixin.qq.com`

CookieCloud 读取后，项目会只保留下面 4 个关键 cookie：

- `openid`
- `csrf_token`
- `s_rand_info`
- `s_sid`

如果你更习惯从页面配置，本地服务现在支持直接编辑并保存到：

- `config/cookiecloud.local.json`

这个文件默认不会提交到 git；CLI 和本地服务都会优先读取它，再被环境变量覆盖。

示例：

```bash
set COOKIE_CLOUD_HOST=https://your-cookiecloud.example.com
set COOKIE_CLOUD_UUID=your-uuid
set COOKIE_CLOUD_PASSWORD=your-password
npm run cookiecloud-fetch -- wxcff7381e631cf54e
```

## GitHub Action

仓库内置了 `.github/workflows/sync-suncode.yml`，会：

1. 安装 Node 依赖
2. 从 CookieCloud 拉取 cookie
3. 按手动输入的 `appid` 或 `config/apps.json` 批量抓图
4. 把更新后的 `assets/suncodes/` 提交回仓库

需要在仓库 Secrets 中配置：

- `COOKIE_CLOUD_HOST`
- `COOKIE_CLOUD_UUID`
- `COOKIE_CLOUD_PASSWORD`

## 公开图片引用

项目内推荐始终以 `assets/suncodes/index.json` 为入口，而不是手写图片 URL。

每个图片条目会保留：

- `relativePath`：仓库内最稳定的引用方式，适合本地服务、fork 和二次部署
- `pagesUrl`：适合发布到 GitHub Pages 后的公开访问
- `jsdelivrUrl`：适合第三方站点直接热链
- `publicUrls`：兼容对象，保留 `githubPages / jsdelivr` 两个字段

自动生成规则：

1. 如果当前项目已经关联 GitHub remote，后续抓图时会自动推导公开链接
2. 如果在 GitHub Action 中运行，会优先使用 Actions 环境里的仓库信息
3. 如果当前目录还不是 git 仓库，`pagesUrl / jsdelivrUrl` 会暂时为空，等初始化远程仓库并再次同步图片后自动补齐

对 fork 用户来说，这样的好处是：

- `relativePath` 永远稳定
- fork 后重新同步图片，新的公开 URL 会自动改成 fork 自己的仓库
- 不需要手动把原仓库的 `raw.githubusercontent.com` 地址逐个替换

## 浏览器要求

本地登录默认优先使用以下浏览器：

- `C:\Program Files\Google\Chrome\Application\chrome.exe`
- `C:\Program Files (x86)\Google\Chrome\Application\chrome.exe`
- `C:\Program Files\Microsoft\Edge\Application\msedge.exe`
- `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`

也可以显式指定：

```bash
set OPENSUNCODE_BROWSER_PATH=C:\Custom\Chrome\chrome.exe
npm run serve
```

## 安全说明

- 只建议同步你自己有权访问的微信开放社区登录态
- 不要把本地 `data/session/` 下的 cookie 文件提交到仓库
- GitHub Action 使用的 CookieCloud 凭据请放在 Secrets，不要明文写进代码

## 当前边界

- 已兼容 CookieCloud 常见的 `Salted__` 加密返回格式
- GitHub Action 不负责扫码登录，只负责用已有 cookie 拉图
- 如果微信开放社区后续调整了图片接口或登录校验策略，需要相应调整抓取逻辑
