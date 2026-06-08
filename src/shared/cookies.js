import { fileExists, readJsonFile, writeJsonFile } from "./files.js";

function normalizeSameSite(value) {
  if (!value) {
    return "Lax";
  }

  const normalized = String(value).toLowerCase();
  if (normalized === "strict") {
    return "Strict";
  }
  if (normalized === "none" || normalized === "no_restriction") {
    return "None";
  }
  return "Lax";
}

function normalizeExpires(value) {
  if (value === undefined || value === null || value === "" || value === -1) {
    return -1;
  }

  const numeric = Number(value);
  if (Number.isFinite(numeric)) {
    return numeric;
  }

  const dateValue = new Date(value).getTime();
  if (!Number.isNaN(dateValue)) {
    return Math.floor(dateValue / 1000);
  }

  return -1;
}

export function normalizeCookie(rawCookie) {
  if (!rawCookie || typeof rawCookie !== "object") {
    return null;
  }

  const name = rawCookie.name ?? rawCookie.Name;
  const value = rawCookie.value ?? rawCookie.Value;
  const domain = rawCookie.domain ?? rawCookie.Domain;

  if (!name || value === undefined || value === null || !domain) {
    return null;
  }

  return {
    name: String(name),
    value: String(value),
    domain: String(domain),
    path: String(rawCookie.path ?? rawCookie.Path ?? "/"),
    expires: normalizeExpires(
      rawCookie.expires ??
        rawCookie.expiry ??
        rawCookie.expirationDate ??
        rawCookie.Expires
    ),
    httpOnly: Boolean(rawCookie.httpOnly ?? rawCookie.HttpOnly),
    secure: Boolean(rawCookie.secure ?? rawCookie.Secure),
    sameSite: normalizeSameSite(rawCookie.sameSite ?? rawCookie.SameSite)
  };
}

export function dedupeCookies(cookies) {
  const lookup = new Map();

  for (const cookie of cookies.map(normalizeCookie).filter(Boolean)) {
    const key = `${cookie.name}|${cookie.domain}|${cookie.path}`;
    lookup.set(key, cookie);
  }

  return [...lookup.values()];
}

export function matchesCookieDomain(hostname, cookieDomain) {
  const normalizedDomain = String(cookieDomain).replace(/^\./, "");
  return (
    hostname === normalizedDomain ||
    hostname.endsWith(`.${normalizedDomain}`)
  );
}

export function matchesCookiePath(pathname, cookiePath) {
  const normalizedPath = cookiePath || "/";
  return pathname.startsWith(normalizedPath);
}

export function filterCookiesForUrl(cookies, targetUrl) {
  const { hostname, pathname, protocol } = new URL(targetUrl);

  return dedupeCookies(cookies).filter((cookie) => {
    if (!matchesCookieDomain(hostname, cookie.domain)) {
      return false;
    }

    if (!matchesCookiePath(pathname, cookie.path)) {
      return false;
    }

    if (cookie.secure && protocol !== "https:") {
      return false;
    }

    if (cookie.expires > 0 && cookie.expires * 1000 < Date.now()) {
      return false;
    }

    return true;
  });
}

export function buildCookieHeader(cookies, targetUrl) {
  return filterCookiesForUrl(cookies, targetUrl)
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");
}

export async function saveCookiesToFile(filePath, cookies) {
  await writeJsonFile(filePath, {
    updatedAt: new Date().toISOString(),
    cookies: dedupeCookies(cookies)
  });
}

export async function loadCookiesFromFile(filePath) {
  if (!(await fileExists(filePath))) {
    return [];
  }

  const payload = await readJsonFile(filePath, { cookies: [] });
  return dedupeCookies(payload.cookies ?? []);
}
