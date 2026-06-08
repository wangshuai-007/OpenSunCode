import {
  DEFAULT_COOKIE_DOMAINS,
  DEFAULT_COOKIE_NAMES,
  readCookieCloudEnv,
  splitCsv
} from "./config.js";
import { ensureDir, fileExists, readJsonFile, writeJsonFile } from "./files.js";

function normalizeString(value) {
  return String(value ?? "").trim();
}

function normalizeDomainKeywords(value, fallback = DEFAULT_COOKIE_DOMAINS) {
  if (Array.isArray(value)) {
    return value.map((item) => normalizeString(item)).filter(Boolean);
  }

  const parsed = splitCsv(value ?? "");
  return parsed.length ? parsed : [...fallback];
}

function hasConfiguredDomainKeywords(value) {
  if (Array.isArray(value)) {
    return value.some((item) => normalizeString(item));
  }

  return splitCsv(value ?? "").length > 0;
}

export function normalizeCookieCloudFileConfig(input = {}) {
  return {
    host: normalizeString(input.host),
    uuid: normalizeString(input.uuid),
    password: normalizeString(input.password),
    domainKeywords: normalizeDomainKeywords(input.domainKeywords)
  };
}

export async function loadCookieCloudFileConfig(runtimePaths) {
  if (!(await fileExists(runtimePaths.cookieCloudConfigFile))) {
    return normalizeCookieCloudFileConfig();
  }

  const payload = await readJsonFile(runtimePaths.cookieCloudConfigFile, {});
  return normalizeCookieCloudFileConfig(payload);
}

export async function saveCookieCloudFileConfig(runtimePaths, input) {
  const normalized = normalizeCookieCloudFileConfig(input);
  await ensureDir(runtimePaths.configDir);
  await writeJsonFile(runtimePaths.cookieCloudConfigFile, normalized);
  return normalized;
}

function pickFirstConfiguredString(candidates, fallback = "") {
  for (const candidate of candidates) {
    if (candidate && normalizeString(candidate.value)) {
      return {
        value: normalizeString(candidate.value),
        source: candidate.source
      };
    }
  }

  return {
    value: fallback,
    source: "default"
  };
}

function pickConfiguredDomains(candidates) {
  for (const candidate of candidates) {
    if (hasConfiguredDomainKeywords(candidate.value)) {
      return {
        value: normalizeDomainKeywords(candidate.value),
        source: candidate.source
      };
    }
  }

  return {
    value: [...DEFAULT_COOKIE_DOMAINS],
    source: "default"
  };
}

export async function loadResolvedCookieCloudConfig(
  runtimePaths,
  overrides = {},
  env = process.env
) {
  const fileConfig = await loadCookieCloudFileConfig(runtimePaths);
  const envConfig = readCookieCloudEnv(env);

  const host = pickFirstConfiguredString([
    { value: overrides.host, source: "override" },
    { value: envConfig.host, source: "env" },
    { value: fileConfig.host, source: "file" }
  ]);
  const uuid = pickFirstConfiguredString([
    { value: overrides.uuid, source: "override" },
    { value: envConfig.uuid, source: "env" },
    { value: fileConfig.uuid, source: "file" }
  ]);
  const password = pickFirstConfiguredString([
    { value: overrides.password, source: "override" },
    { value: envConfig.password, source: "env" },
    { value: fileConfig.password, source: "file" }
  ]);
  const domainKeywords = pickConfiguredDomains([
    { value: overrides.domainKeywords, source: "override" },
    { value: envConfig.domainKeywords, source: "env" },
    { value: fileConfig.domainKeywords, source: "file" }
  ]);

  return {
    fileConfig,
    effectiveConfig: {
      host: host.value,
      uuid: uuid.value,
      password: password.value,
      domainKeywords: domainKeywords.value,
      cookieNames: [...DEFAULT_COOKIE_NAMES]
    },
    sources: {
      host: host.source,
      uuid: uuid.source,
      password: password.source,
      domainKeywords: domainKeywords.source
    }
  };
}
