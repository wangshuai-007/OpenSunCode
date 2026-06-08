import { decryptCookieCloudEnvelope } from "./crypto.js";
import {
  DEFAULT_COOKIE_DOMAINS,
  DEFAULT_COOKIE_NAMES
} from "../shared/config.js";
import { dedupeCookies, normalizeCookie } from "../shared/cookies.js";

function flattenCookieNodes(node, collector) {
  if (!node) {
    return;
  }

  if (Array.isArray(node)) {
    for (const item of node) {
      flattenCookieNodes(item, collector);
    }
    return;
  }

  if (typeof node !== "object") {
    return;
  }

  const normalized = normalizeCookie(node);
  if (normalized) {
    collector.push(normalized);
    return;
  }

  for (const value of Object.values(node)) {
    flattenCookieNodes(value, collector);
  }
}

export function extractCookieCloudCookies(
  payload,
  domainKeywords = DEFAULT_COOKIE_DOMAINS,
  cookieNames = DEFAULT_COOKIE_NAMES
) {
  const collector = [];
  const cookieSource = payload?.cookie_data ?? payload;
  flattenCookieNodes(cookieSource, collector);

  const cookies = dedupeCookies(collector);
  const scopedByDomain = !domainKeywords?.length
    ? cookies
    : cookies.filter((cookie) =>
        domainKeywords.some((keyword) => cookie.domain.includes(keyword))
      );

  if (!cookieNames?.length) {
    return scopedByDomain;
  }

  const cookieNameSet = new Set(cookieNames);
  return scopedByDomain.filter((cookie) =>
    cookieNameSet.has(cookie.name)
  );
}

export async function pullCookiesFromCookieCloud({
  host,
  uuid,
  password,
  domainKeywords = DEFAULT_COOKIE_DOMAINS,
  cookieNames = DEFAULT_COOKIE_NAMES
}) {
  if (!host || !uuid || !password) {
    throw new Error(
      "CookieCloud 需要 host、uuid 和 password，可通过命令参数或环境变量传入。"
    );
  }

  const normalizedHost = host.replace(/\/+$/, "");
  const response = await fetch(`${normalizedHost}/get/${encodeURIComponent(uuid)}`, {
    headers: {
      accept: "application/json"
    }
  });

  if (!response.ok) {
    throw new Error(`CookieCloud 请求失败：${response.status} ${response.statusText}`);
  }

  const json = await response.json();
  if (!json?.encrypted) {
    throw new Error("CookieCloud 响应中没有 encrypted 字段。");
  }

  const payload = decryptCookieCloudEnvelope({
    uuid,
    password,
    encrypted: json.encrypted
  });
  const cookies = extractCookieCloudCookies(payload, domainKeywords, cookieNames);

  if (!cookies.length) {
    throw new Error(
      "CookieCloud 中没有匹配 developers.weixin.qq.com 且名称命中关键集合的 cookie。"
    );
  }

  const existingCookieNames = new Set(cookies.map((cookie) => cookie.name));
  const missingCookieNames = cookieNames.filter(
    (cookieName) => !existingCookieNames.has(cookieName)
  );

  if (missingCookieNames.length) {
    throw new Error(
      `CookieCloud 缺少关键 cookie：${missingCookieNames.join(", ")}`
    );
  }

  return cookies;
}
