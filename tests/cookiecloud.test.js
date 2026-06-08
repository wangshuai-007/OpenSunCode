import crypto from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCookieCloudPassword,
  decryptCookieCloudEnvelope
} from "../src/cookiecloud/crypto.js";
import { extractCookieCloudCookies } from "../src/cookiecloud/client.js";

function evpBytesToKey(passwordBuffer, saltBuffer, keyLength, ivLength) {
  let derived = Buffer.alloc(0);
  let block = Buffer.alloc(0);

  while (derived.length < keyLength + ivLength) {
    block = crypto
      .createHash("md5")
      .update(Buffer.concat([block, passwordBuffer, saltBuffer]))
      .digest();
    derived = Buffer.concat([derived, block]);
  }

  return {
    key: derived.subarray(0, keyLength),
    iv: derived.subarray(keyLength, keyLength + ivLength)
  };
}

function encryptCookieCloudPayload(uuid, password, payload) {
  const salt = crypto.randomBytes(8);
  const passphrase = buildCookieCloudPassword(uuid, password);
  const { key, iv } = evpBytesToKey(Buffer.from(passphrase, "utf8"), salt, 32, 16);
  const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
  cipher.setAutoPadding(true);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(payload), "utf8"),
    cipher.final()
  ]);

  return Buffer.concat([Buffer.from("Salted__", "utf8"), salt, encrypted]).toString(
    "base64"
  );
}

test("decryptCookieCloudEnvelope decrypts Salted__ payloads", () => {
  const uuid = "uuid-123";
  const password = "password-456";
  const payload = {
    cookie_data: {
      "developers.weixin.qq.com": [
        {
          name: "wxuin",
          value: "80850825900115",
          domain: ".developers.weixin.qq.com",
          path: "/",
          secure: true
        }
      ]
    }
  };
  const encrypted = encryptCookieCloudPayload(uuid, password, payload);
  const decrypted = decryptCookieCloudEnvelope({
    uuid,
    password,
    encrypted
  });

  assert.deepEqual(decrypted, payload);
});

test("extractCookieCloudCookies flattens cookie_data and filters domains", () => {
  const cookies = extractCookieCloudCookies(
    {
      cookie_data: {
        "developers.weixin.qq.com": [
          {
            name: "openid",
            value: "one",
            domain: ".developers.weixin.qq.com",
            path: "/",
            secure: true
          },
          {
            name: "csrf_token",
            value: "two",
            domain: ".developers.weixin.qq.com",
            path: "/",
            secure: true
          },
          {
            name: "not-needed",
            value: "three",
            domain: ".developers.weixin.qq.com",
            path: "/",
            secure: true
          }
        ],
        "example.com": [
          {
            name: "other",
            value: "two",
            domain: ".example.com",
            path: "/",
            secure: true
          }
        ]
      }
    },
    ["developers.weixin.qq.com"]
  );

  assert.equal(cookies.length, 2);
  assert.deepEqual(
    cookies.map((cookie) => cookie.name).sort(),
    ["csrf_token", "openid"]
  );
});
