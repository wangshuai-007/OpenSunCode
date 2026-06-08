import path from "node:path";

export const DEFAULT_SERVER_HOST = "127.0.0.1";
export const DEFAULT_SERVER_PORT = 4626;
export const DEFAULT_AUTH_TIMEOUT_MS = 180000;
export const DEFAULT_STATUS_POLL_INTERVAL_MS = 2500;
export const DEFAULT_COOKIE_DOMAINS = ["developers.weixin.qq.com"];
export const DEFAULT_COOKIE_NAMES = [
  "openid",
  "csrf_token",
  "s_rand_info",
  "s_sid"
];

export function resolveProjectRoot(explicitRoot) {
  return path.resolve(explicitRoot ?? process.cwd());
}

export function createRuntimePaths(explicitRoot) {
  const rootDir = resolveProjectRoot(explicitRoot);
  const dataDir = path.join(rootDir, "data");
  const stateDir = path.join(dataDir, "session");
  const assetsDir = path.join(rootDir, "assets", "suncodes");
  const configDir = path.join(rootDir, "config");

  return {
    rootDir,
    dataDir,
    stateDir,
    assetsDir,
    configDir,
    userDataDir: path.join(stateDir, "chromium-profile"),
    cookieFile: path.join(stateDir, "developers.weixin.cookies.json"),
    authStateFile: path.join(stateDir, "auth-state.json"),
    manifestFile: path.join(assetsDir, "index.json"),
    defaultConfigFile: path.join(configDir, "apps.json"),
    cookieCloudConfigFile: path.join(configDir, "cookiecloud.local.json")
  };
}

export function readCookieCloudEnv(env = process.env) {
  return {
    host: env.COOKIE_CLOUD_HOST?.trim() ?? "",
    uuid: env.COOKIE_CLOUD_UUID?.trim() ?? "",
    password: env.COOKIE_CLOUD_PASSWORD?.trim() ?? "",
    domainKeywords: splitCsv(
      env.COOKIE_CLOUD_DOMAIN_KEYWORDS ??
        DEFAULT_COOKIE_DOMAINS.join(",")
    )
  };
}

export function splitCsv(input) {
  return String(input ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
