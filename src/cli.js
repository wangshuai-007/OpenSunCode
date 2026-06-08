import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import {
  createRuntimePaths,
  DEFAULT_COOKIE_NAMES
} from "./shared/config.js";
import { loadCookiesFromFile, saveCookiesToFile } from "./shared/cookies.js";
import { pullCookiesFromCookieCloud } from "./cookiecloud/client.js";
import { downloadSuncodeImage, verifyCommunityLogin } from "./downloader/fetcher.js";
import { saveDownloadedImage } from "./downloader/store.js";
import { loadResolvedCookieCloudConfig } from "./shared/cookiecloudConfig.js";

function parseArgv(argv) {
  const positionals = [];
  const flags = new Map();

  for (let index = 0; index < argv.length; index += 1) {
    const current = argv[index];
    if (!current.startsWith("--")) {
      positionals.push(current);
      continue;
    }

    const trimmed = current.slice(2);
    const [key, inlineValue] = trimmed.split("=", 2);
    if (inlineValue !== undefined) {
      flags.set(key, inlineValue);
      continue;
    }

    const next = argv[index + 1];
    if (next && !next.startsWith("--")) {
      flags.set(key, next);
      index += 1;
      continue;
    }

    flags.set(key, true);
  }

  return {
    positionals,
    flags
  };
}

function getFlag(flags, key, fallback = undefined) {
  return flags.has(key) ? flags.get(key) : fallback;
}

function readBooleanFlag(flags, key) {
  const value = getFlag(flags, key, false);
  if (value === true || value === "true" || value === "1") {
    return true;
  }
  if (value === false || value === "false" || value === "0") {
    return false;
  }
  return Boolean(value);
}

async function loadAppConfig(configPath) {
  const payload = JSON.parse(await fs.readFile(configPath, "utf8"));
  const apps = payload.apps ?? payload.appids ?? [];

  return apps
    .map((item) => {
      if (typeof item === "string") {
        return {
          appid: item
        };
      }

      return {
        appid: item.appid,
        name: item.name ?? null
      };
    })
    .filter((item) => item.appid);
}

async function fetchWithCookies(runtimePaths, appid, cookies, source) {
  const auth = await verifyCommunityLogin(cookies);
  if (!auth.isAuthenticated) {
    throw new Error(`登录态不可用：${auth.message}`);
  }

  const image = await downloadSuncodeImage(appid, cookies);
  return saveDownloadedImage(runtimePaths, appid, image, source);
}

async function createLocalSessionManager(runtimePaths, flags) {
  const { SessionManager } = await import("./server/sessionManager.js");
  return new SessionManager(runtimePaths, {
    browserPath: getFlag(flags, "browser-path", null),
    headless: readBooleanFlag(flags, "headless"),
    authTimeoutMs: Number(getFlag(flags, "timeout-ms", 180000))
  });
}

function printHelp() {
  console.log(`opensuncode

用法:
  opensuncode serve [--port 4626] [--browser-path <path>]
  opensuncode login [--browser-path <path>] [--timeout-ms 180000]
  opensuncode fetch <appid> [--browser-path <path>]
  opensuncode sync [--config config/apps.json] [--browser-path <path>]
  opensuncode cookiecloud-fetch <appid>
  opensuncode cookiecloud-sync [--config config/apps.json]

CookieCloud 环境变量:
  COOKIE_CLOUD_HOST
  COOKIE_CLOUD_UUID
  COOKIE_CLOUD_PASSWORD
  COOKIE_CLOUD_DOMAIN_KEYWORDS
`);
}

async function runServe(runtimePaths, flags) {
  const sessionManager = await createLocalSessionManager(runtimePaths, flags);
  const { startHttpServer } = await import("./server/httpServer.js");
  const host = getFlag(flags, "host", "127.0.0.1");
  const port = Number(getFlag(flags, "port", 4626));
  const serverHandle = await startHttpServer(runtimePaths, sessionManager, {
    host,
    port
  });

  console.log(`本地服务已启动: http://${serverHandle.host}:${serverHandle.port}`);
  console.log("按 Ctrl+C 停止服务。");

  const shutdown = async () => {
    await sessionManager.close();
    await serverHandle.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

async function runLogin(runtimePaths, flags) {
  const manager = await createLocalSessionManager(runtimePaths, flags);
  try {
    const initial = await manager.startLoginSession();
    console.log(initial.message);
    const status = await manager.waitForAuthentication();
    console.log(status.message);
  } finally {
    await manager.close();
  }
}

async function runFetch(runtimePaths, flags, appid) {
  const manager = await createLocalSessionManager(runtimePaths, flags);
  try {
    let status = await manager.getStatus();
    if (!status.isAuthenticated) {
      console.log("未检测到有效登录态，正在启动扫码登录浏览器...");
      await manager.startLoginSession();
      status = await manager.waitForAuthentication();
      console.log(status.message);
    }

    const result = await manager.fetchAndSave(appid);
    console.log(`已保存 ${appid} -> ${result.fullPath}`);
  } finally {
    await manager.close();
  }
}

async function runSync(runtimePaths, flags) {
  const configPath = path.resolve(
    getFlag(flags, "config", runtimePaths.defaultConfigFile)
  );
  const apps = await loadAppConfig(configPath);
  if (!apps.length) {
    throw new Error(`配置文件 ${configPath} 中没有可同步的 appid。`);
  }

  const manager = await createLocalSessionManager(runtimePaths, flags);
  try {
    let status = await manager.getStatus();
    if (!status.isAuthenticated) {
      console.log("未检测到有效登录态，正在启动扫码登录浏览器...");
      await manager.startLoginSession();
      status = await manager.waitForAuthentication();
      console.log(status.message);
    }

    for (const app of apps) {
      const result = await manager.fetchAndSave(app.appid);
      console.log(`已同步 ${app.appid} -> ${result.fullPath}`);
    }
  } finally {
    await manager.close();
  }
}

async function runCookieCloudFetch(runtimePaths, flags, appid) {
  const resolved = await loadResolvedCookieCloudConfig(runtimePaths, {
    host: getFlag(flags, "cookiecloud-host", undefined),
    uuid: getFlag(flags, "cookiecloud-uuid", undefined),
    password: getFlag(flags, "cookiecloud-password", undefined),
    domainKeywords: getFlag(flags, "cookiecloud-domains", undefined)
  });
  const cookies = await pullCookiesFromCookieCloud({
    ...resolved.effectiveConfig,
    cookieNames: DEFAULT_COOKIE_NAMES
  });
  await saveCookiesToFile(runtimePaths.cookieFile, cookies);
  const result = await fetchWithCookies(
    runtimePaths,
    appid,
    cookies,
    "cookiecloud"
  );
  console.log(`已通过 CookieCloud 保存 ${appid} -> ${result.fullPath}`);
}

async function runCookieCloudSync(runtimePaths, flags) {
  const configPath = path.resolve(
    getFlag(flags, "config", runtimePaths.defaultConfigFile)
  );
  const apps = await loadAppConfig(configPath);
  if (!apps.length) {
    throw new Error(`配置文件 ${configPath} 中没有可同步的 appid。`);
  }

  const resolved = await loadResolvedCookieCloudConfig(runtimePaths, {
    host: getFlag(flags, "cookiecloud-host", undefined),
    uuid: getFlag(flags, "cookiecloud-uuid", undefined),
    password: getFlag(flags, "cookiecloud-password", undefined),
    domainKeywords: getFlag(flags, "cookiecloud-domains", undefined)
  });
  const cookies = await pullCookiesFromCookieCloud({
    ...resolved.effectiveConfig,
    cookieNames: DEFAULT_COOKIE_NAMES
  });
  await saveCookiesToFile(runtimePaths.cookieFile, cookies);

  for (const app of apps) {
    const result = await fetchWithCookies(
      runtimePaths,
      app.appid,
      cookies,
      "cookiecloud"
    );
    console.log(`已通过 CookieCloud 同步 ${app.appid} -> ${result.fullPath}`);
  }
}

export async function runCli(argv) {
  const { positionals, flags } = parseArgv(argv);
  const command = positionals[0] ?? "help";
  const runtimePaths = createRuntimePaths(getFlag(flags, "root", process.cwd()));

  switch (command) {
    case "serve":
      await runServe(runtimePaths, flags);
      return;
    case "login":
      await runLogin(runtimePaths, flags);
      return;
    case "fetch":
      if (!positionals[1]) {
        throw new Error("fetch 命令缺少 appid。");
      }
      await runFetch(runtimePaths, flags, positionals[1]);
      return;
    case "sync":
      await runSync(runtimePaths, flags);
      return;
    case "cookiecloud-fetch":
      if (!positionals[1]) {
        throw new Error("cookiecloud-fetch 命令缺少 appid。");
      }
      await runCookieCloudFetch(runtimePaths, flags, positionals[1]);
      return;
    case "cookiecloud-sync":
      await runCookieCloudSync(runtimePaths, flags);
      return;
    case "status": {
      const cookies = await loadCookiesFromFile(runtimePaths.cookieFile);
      const status = cookies.length
        ? await verifyCommunityLogin(cookies)
        : {
            isAuthenticated: false,
            message: "当前没有本地缓存的登录态。"
          };
      console.log(status.message);
      return;
    }
    case "help":
    default:
      printHelp();
  }
}
