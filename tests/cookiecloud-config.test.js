import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntimePaths } from "../src/shared/config.js";
import {
  loadCookieCloudFileConfig,
  loadResolvedCookieCloudConfig,
  saveCookieCloudFileConfig
} from "../src/shared/cookiecloudConfig.js";

test("loadCookieCloudFileConfig returns defaults when file is missing", async () => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "opensuncode-"));
  const runtimePaths = createRuntimePaths(tempRoot);

  const config = await loadCookieCloudFileConfig(runtimePaths);

  assert.equal(config.host, "");
  assert.deepEqual(config.domainKeywords, ["developers.weixin.qq.com"]);
});

test("saveCookieCloudFileConfig writes normalized local config", async () => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "opensuncode-"));
  const runtimePaths = createRuntimePaths(tempRoot);

  const saved = await saveCookieCloudFileConfig(runtimePaths, {
    host: " https://cookie.example.com/ ",
    uuid: " uuid-123 ",
    password: " secret ",
    domainKeywords: "developers.weixin.qq.com, open.weixin.qq.com"
  });

  assert.deepEqual(saved, {
    host: "https://cookie.example.com/",
    uuid: "uuid-123",
    password: "secret",
    domainKeywords: ["developers.weixin.qq.com", "open.weixin.qq.com"]
  });
});

test("loadResolvedCookieCloudConfig merges env over local file", async () => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "opensuncode-"));
  const runtimePaths = createRuntimePaths(tempRoot);

  await saveCookieCloudFileConfig(runtimePaths, {
    host: "https://file.example.com",
    uuid: "file-uuid",
    password: "file-password",
    domainKeywords: ["developers.weixin.qq.com"]
  });

  const resolved = await loadResolvedCookieCloudConfig(
    runtimePaths,
    {},
    {
      COOKIE_CLOUD_HOST: "https://env.example.com",
      COOKIE_CLOUD_UUID: "",
      COOKIE_CLOUD_PASSWORD: "",
      COOKIE_CLOUD_DOMAIN_KEYWORDS: ""
    }
  );

  assert.equal(resolved.effectiveConfig.host, "https://env.example.com");
  assert.equal(resolved.effectiveConfig.uuid, "file-uuid");
  assert.equal(resolved.sources.host, "env");
  assert.equal(resolved.sources.uuid, "file");
});
