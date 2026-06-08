import { DEFAULT_AUTH_TIMEOUT_MS, DEFAULT_STATUS_POLL_INTERVAL_MS } from "../shared/config.js";
import { resolveBrowserExecutablePath } from "../shared/browser.js";
import { loadCookiesFromFile, saveCookiesToFile } from "../shared/cookies.js";
import { ensureDir, safeRemoveDir, safeRemoveFile, writeJsonFile } from "../shared/files.js";
import { WECHAT_COMMUNITY_LOGIN_URL } from "../shared/wechat.js";
import { verifyCommunityLogin, downloadSuncodeImage } from "../downloader/fetcher.js";
import { saveDownloadedImage } from "../downloader/store.js";

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class SessionManager {
  constructor(runtimePaths, options = {}) {
    this.runtimePaths = runtimePaths;
    this.options = {
      browserPath: options.browserPath ?? null,
      headless: Boolean(options.headless),
      authTimeoutMs: Number(options.authTimeoutMs ?? DEFAULT_AUTH_TIMEOUT_MS)
    };
    this.context = null;
    this.page = null;
    this.resolvedBrowserPath = null;
  }

  async startLoginSession() {
    if (this.context) {
      return this.getStatus();
    }

    const { chromium } = await import("playwright-core");
    this.resolvedBrowserPath = resolveBrowserExecutablePath(this.options.browserPath);
    await ensureDir(this.runtimePaths.stateDir);

    this.context = await chromium.launchPersistentContext(
      this.runtimePaths.userDataDir,
      {
        executablePath: this.resolvedBrowserPath,
        headless: this.options.headless,
        viewport: {
          width: 1440,
          height: 960
        },
        args: ["--disable-dev-shm-usage"]
      }
    );
    this.context.on("close", () => {
      this.context = null;
      this.page = null;
    });

    this.page = this.context.pages()[0] ?? (await this.context.newPage());
    await this.page.goto(WECHAT_COMMUNITY_LOGIN_URL, {
      waitUntil: "domcontentloaded"
    });

    return this.getStatus();
  }

  async getCookies() {
    if (this.context) {
      const cookies = await this.context.cookies(
        "https://developers.weixin.qq.com",
        "https://open.weixin.qq.com"
      );
      if (cookies.length) {
        await saveCookiesToFile(this.runtimePaths.cookieFile, cookies);
      }
      return cookies;
    }

    return loadCookiesFromFile(this.runtimePaths.cookieFile);
  }

  async getStatus() {
    const cookies = await this.getCookies();
    if (!cookies.length) {
      return {
        isAuthenticated: false,
        message: this.context
          ? "浏览器已打开，等待扫码登录。"
          : "当前没有可用的微信开放社区登录态。",
        cookieCount: 0,
        browserReady: Boolean(this.context),
        browserPath: this.resolvedBrowserPath
      };
    }

    let authStatus;
    try {
      authStatus = await verifyCommunityLogin(cookies);
    } catch (error) {
      return {
        isAuthenticated: false,
        message: `登录态校验失败：${
          error instanceof Error ? error.message : String(error)
        }`,
        cookieCount: cookies.length,
        browserReady: Boolean(this.context),
        browserPath: this.resolvedBrowserPath
      };
    }
    const result = {
      ...authStatus,
      cookieCount: cookies.length,
      browserReady: Boolean(this.context),
      browserPath: this.resolvedBrowserPath
    };

    if (result.isAuthenticated) {
      await saveCookiesToFile(this.runtimePaths.cookieFile, cookies);
      await writeJsonFile(this.runtimePaths.authStateFile, {
        updatedAt: new Date().toISOString(),
        cookieCount: result.cookieCount,
        message: result.message
      });
    }

    return result;
  }

  async waitForAuthentication(timeoutMs = this.options.authTimeoutMs) {
    const deadline = Date.now() + timeoutMs;

    while (Date.now() < deadline) {
      const status = await this.getStatus();
      if (status.isAuthenticated) {
        return status;
      }

      await delay(DEFAULT_STATUS_POLL_INTERVAL_MS);
    }

    throw new Error(
      "等待扫码登录超时，请确认浏览器中的二维码已经完成扫码并授权。"
    );
  }

  async fetchAndSave(appid, source = "browser-session") {
    const status = await this.getStatus();
    if (!status.isAuthenticated) {
      throw new Error("当前没有有效登录态，请先执行扫码登录。");
    }

    const cookies = await this.getCookies();
    const image = await downloadSuncodeImage(appid, cookies);
    return saveDownloadedImage(this.runtimePaths, appid, image, source);
  }

  async clearSession() {
    if (this.context) {
      await this.context.close();
      this.context = null;
      this.page = null;
    }

    await safeRemoveFile(this.runtimePaths.cookieFile);
    await safeRemoveFile(this.runtimePaths.authStateFile);
    await safeRemoveDir(this.runtimePaths.userDataDir);
  }

  async close() {
    if (this.context) {
      await this.context.close();
      this.context = null;
      this.page = null;
    }
  }
}
