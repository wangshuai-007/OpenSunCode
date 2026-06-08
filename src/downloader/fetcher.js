import {
  buildGetUserInfoUrl,
  buildSuncodeUrl,
  WECHAT_COMMUNITY_REFERER
} from "../shared/wechat.js";
import { buildCookieHeader } from "../shared/cookies.js";

const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36";

function detectFileExtension(buffer, contentType) {
  const normalizedType = (contentType ?? "").toLowerCase();

  if (normalizedType.includes("jpeg") || normalizedType.includes("jpg")) {
    return "jpg";
  }
  if (normalizedType.includes("png")) {
    return "png";
  }
  if (normalizedType.includes("gif")) {
    return "gif";
  }
  if (normalizedType.includes("webp")) {
    return "webp";
  }
  if (normalizedType.includes("svg")) {
    return "svg";
  }

  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) {
    return "jpg";
  }
  if (
    buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    )
  ) {
    return "png";
  }
  if (buffer.subarray(0, 4).toString("ascii") === "RIFF") {
    return "webp";
  }
  if (buffer.subarray(0, 3).toString("ascii") === "GIF") {
    return "gif";
  }

  return "bin";
}

function buildRequestHeaders(cookies, targetUrl, accept) {
  return {
    accept,
    cookie: buildCookieHeader(cookies, targetUrl),
    referer: WECHAT_COMMUNITY_REFERER,
    "user-agent": DEFAULT_USER_AGENT
  };
}

export async function verifyCommunityLogin(cookies) {
  const url = buildGetUserInfoUrl();
  const response = await fetch(url, {
    headers: buildRequestHeaders(
      cookies,
      url,
      "application/json, text/plain, */*"
    )
  });
  const text = await response.text();
  let json = null;

  try {
    json = JSON.parse(text);
  } catch {
    return {
      isAuthenticated: false,
      message: `登录校验返回了非 JSON 内容：${text.slice(0, 120)}`,
      raw: text
    };
  }

  if (json?.success) {
    const nickname =
      json.nick_name ?? json.user_name ?? json.nickname ?? json.userInfo?.nickname;
    return {
      isAuthenticated: true,
      message: nickname ? `已登录为 ${nickname}` : "已检测到有效登录态。",
      raw: json
    };
  }

  return {
    isAuthenticated: false,
    message: json?.msg ?? "未检测到有效登录态。",
    raw: json
  };
}

export async function downloadSuncodeImage(appid, cookies) {
  if (!appid) {
    throw new Error("抓取图片时必须提供 appid。");
  }

  const url = buildSuncodeUrl(appid);
  const response = await fetch(url, {
    headers: buildRequestHeaders(
      cookies,
      url,
      "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8"
    )
  });
  const buffer = Buffer.from(await response.arrayBuffer());
  const contentType = response.headers.get("content-type") ?? "application/octet-stream";

  if (contentType.toLowerCase().startsWith("image/")) {
    return {
      buffer,
      contentType,
      extension: detectFileExtension(buffer, contentType),
      sourceUrl: url
    };
  }

  const text = buffer.toString("utf8");
  try {
    const json = JSON.parse(text);
    throw new Error(json?.msg ?? `抓图失败：${response.status} ${response.statusText}`);
  } catch (error) {
    if (error instanceof Error && error.message !== text) {
      throw error;
    }
    throw new Error(
      `抓图失败，返回内容不是图片：${text.slice(0, 160) || response.statusText}`
    );
  }
}
