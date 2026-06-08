import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_COOKIE_NAMES,
  DEFAULT_SERVER_HOST,
  DEFAULT_SERVER_PORT
} from "../shared/config.js";
import { listSavedImages } from "../downloader/store.js";
import {
  loadResolvedCookieCloudConfig,
  saveCookieCloudFileConfig
} from "../shared/cookiecloudConfig.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = path.resolve(__dirname, "../../web");

async function readBody(request) {
  const chunks = [];

  for await (const chunk of request) {
    chunks.push(chunk);
  }

  const body = Buffer.concat(chunks).toString("utf8");
  if (!body) {
    return {};
  }

  return JSON.parse(body);
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8"
  });
  response.end(`${JSON.stringify(payload, null, 2)}\n`);
}

async function sendStaticFile(response, fileName, contentType) {
  const filePath = path.join(WEB_ROOT, fileName);
  const contents = await fs.readFile(filePath);
  response.writeHead(200, {
    "content-type": contentType
  });
  response.end(contents);
}

async function sendRepositoryFile(response, absolutePath) {
  const extension = path.extname(absolutePath).toLowerCase();
  const contentType =
    extension === ".png"
      ? "image/png"
      : extension === ".jpg" || extension === ".jpeg"
        ? "image/jpeg"
        : extension === ".gif"
          ? "image/gif"
          : extension === ".webp"
            ? "image/webp"
            : extension === ".svg"
              ? "image/svg+xml"
              : "application/octet-stream";
  const contents = await fs.readFile(absolutePath);
  response.writeHead(200, {
    "content-type": contentType
  });
  response.end(contents);
}

export async function startHttpServer(runtimePaths, sessionManager, options = {}) {
  const host = options.host ?? DEFAULT_SERVER_HOST;
  const port = Number(options.port ?? DEFAULT_SERVER_PORT);

  const server = http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? "/", `http://${request.headers.host}`);

      if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
        await sendStaticFile(response, "index.html", "text/html; charset=utf-8");
        return;
      }

      if (request.method === "GET" && url.pathname === "/app.js") {
        await sendStaticFile(response, "app.js", "text/javascript; charset=utf-8");
        return;
      }

      if (request.method === "GET" && url.pathname === "/styles.css") {
        await sendStaticFile(response, "styles.css", "text/css; charset=utf-8");
        return;
      }

      if (
        request.method === "GET" &&
        url.pathname.startsWith("/assets/suncodes/")
      ) {
        const relativePath = url.pathname.replace(/^\//, "");
        const absolutePath = path.resolve(runtimePaths.rootDir, relativePath);
        const normalizedAssetsRoot = path.resolve(runtimePaths.assetsDir);
        if (!absolutePath.startsWith(normalizedAssetsRoot)) {
          sendJson(response, 403, {
            ok: false,
            message: "非法的资源访问路径。"
          });
          return;
        }
        await sendRepositoryFile(response, absolutePath);
        return;
      }

      if (request.method === "GET" && url.pathname === "/api/status") {
        const [status, images] = await Promise.all([
          sessionManager.getStatus(),
          listSavedImages(runtimePaths)
        ]);
        sendJson(response, 200, {
          status,
          images
        });
        return;
      }

      if (request.method === "GET" && url.pathname === "/api/cookiecloud-config") {
        const resolved = await loadResolvedCookieCloudConfig(runtimePaths);
        sendJson(response, 200, {
          ok: true,
          config: resolved.fileConfig,
          effectiveConfig: {
            host: resolved.effectiveConfig.host,
            uuid: resolved.effectiveConfig.uuid,
            domainKeywords: resolved.effectiveConfig.domainKeywords,
            hasPassword: Boolean(resolved.effectiveConfig.password)
          },
          sources: resolved.sources,
          configPath: path.relative(runtimePaths.rootDir, runtimePaths.cookieCloudConfigFile),
          requiredCookieNames: DEFAULT_COOKIE_NAMES,
          precedence: "命令行参数/环境变量 > 本地配置文件 > 默认值"
        });
        return;
      }

      if (request.method === "POST" && url.pathname === "/api/cookiecloud-config") {
        const body = await readBody(request);
        const savedConfig = await saveCookieCloudFileConfig(runtimePaths, body);
        const resolved = await loadResolvedCookieCloudConfig(runtimePaths);
        sendJson(response, 200, {
          ok: true,
          config: savedConfig,
          effectiveConfig: {
            host: resolved.effectiveConfig.host,
            uuid: resolved.effectiveConfig.uuid,
            domainKeywords: resolved.effectiveConfig.domainKeywords,
            hasPassword: Boolean(resolved.effectiveConfig.password)
          },
          sources: resolved.sources,
          configPath: path.relative(runtimePaths.rootDir, runtimePaths.cookieCloudConfigFile),
          requiredCookieNames: DEFAULT_COOKIE_NAMES,
          message: "CookieCloud 本地配置已保存。"
        });
        return;
      }

      if (request.method === "POST" && url.pathname === "/api/login") {
        const status = await sessionManager.startLoginSession();
        sendJson(response, 200, {
          ok: true,
          status,
          message: "登录浏览器已启动，请在新窗口完成扫码。"
        });
        return;
      }

      if (request.method === "POST" && url.pathname === "/api/fetch") {
        const body = await readBody(request);
        const appid = String(body.appid ?? "").trim();
        if (!appid) {
          sendJson(response, 400, {
            ok: false,
            message: "缺少 appid。"
          });
          return;
        }

        const result = await sessionManager.fetchAndSave(appid);
        sendJson(response, 200, {
          ok: true,
          result
        });
        return;
      }

      if (request.method === "POST" && url.pathname === "/api/session/clear") {
        await sessionManager.clearSession();
        sendJson(response, 200, {
          ok: true,
          message: "本地登录态已清理。"
        });
        return;
      }

      sendJson(response, 404, {
        ok: false,
        message: "未找到请求的资源。"
      });
    } catch (error) {
      sendJson(response, 500, {
        ok: false,
        message: error instanceof Error ? error.message : String(error)
      });
    }
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });

  return {
    host,
    port,
    server,
    close() {
      return new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }

          resolve();
        });
      });
    }
  };
}
