import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCookieHeader,
  dedupeCookies,
  matchesCookieDomain,
  normalizeCookie
} from "../src/shared/cookies.js";

test("normalizeCookie keeps common fields", () => {
  const cookie = normalizeCookie({
    name: "sessionid",
    value: "abc123",
    domain: ".developers.weixin.qq.com",
    path: "/",
    secure: true,
    httpOnly: true
  });

  assert.deepEqual(cookie, {
    name: "sessionid",
    value: "abc123",
    domain: ".developers.weixin.qq.com",
    path: "/",
    expires: -1,
    httpOnly: true,
    secure: true,
    sameSite: "Lax"
  });
});

test("matchesCookieDomain handles leading dot domains", () => {
  assert.equal(
    matchesCookieDomain("developers.weixin.qq.com", ".developers.weixin.qq.com"),
    true
  );
  assert.equal(
    matchesCookieDomain(
      "community.developers.weixin.qq.com",
      ".developers.weixin.qq.com"
    ),
    true
  );
  assert.equal(matchesCookieDomain("example.com", ".developers.weixin.qq.com"), false);
});

test("buildCookieHeader filters cookies by target url", () => {
  const header = buildCookieHeader(
    [
      {
        name: "community",
        value: "one",
        domain: ".developers.weixin.qq.com",
        path: "/",
        secure: true,
        expires: -1
      },
      {
        name: "other",
        value: "two",
        domain: ".example.com",
        path: "/",
        secure: true,
        expires: -1
      }
    ],
    "https://developers.weixin.qq.com/community/ngi/getuserinfo"
  );

  assert.equal(header, "community=one");
});

test("dedupeCookies keeps the last cookie for identical name/domain/path", () => {
  const cookies = dedupeCookies([
    {
      name: "sessionid",
      value: "old",
      domain: ".developers.weixin.qq.com",
      path: "/",
      secure: true
    },
    {
      name: "sessionid",
      value: "new",
      domain: ".developers.weixin.qq.com",
      path: "/",
      secure: true
    }
  ]);

  assert.equal(cookies.length, 1);
  assert.equal(cookies[0].value, "new");
});
