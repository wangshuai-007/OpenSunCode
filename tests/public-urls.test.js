import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPublicUrlFields,
  buildPublicUrls,
  parseGitHubRemoteUrl,
  parseGitHubRepositoryReference,
  toRepositoryManifest
} from "../src/shared/publicUrls.js";

test("parseGitHubRepositoryReference parses owner and repo", () => {
  assert.deepEqual(parseGitHubRepositoryReference("foo/bar"), {
    owner: "foo",
    repo: "bar"
  });
  assert.equal(parseGitHubRepositoryReference("invalid"), null);
});

test("parseGitHubRemoteUrl parses https and ssh remotes", () => {
  assert.deepEqual(
    parseGitHubRemoteUrl("https://github.com/foo/bar.git"),
    {
      owner: "foo",
      repo: "bar"
    }
  );
  assert.deepEqual(
    parseGitHubRemoteUrl("git@github.com:foo/bar.git"),
    {
      owner: "foo",
      repo: "bar"
    }
  );
});

test("buildPublicUrls creates pages and jsdelivr urls", () => {
  const urls = buildPublicUrls(
    {
      owner: "foo",
      repo: "bar",
      ref: "main",
      pagesBaseUrl: "https://foo.github.io/bar"
    },
    "assets/suncodes/demo image.jpg"
  );

  assert.deepEqual(urls, {
    githubPages:
      "https://foo.github.io/bar/assets/suncodes/demo%20image.jpg",
    jsdelivr:
      "https://cdn.jsdelivr.net/gh/foo/bar@main/assets/suncodes/demo%20image.jpg"
  });
});

test("buildPublicUrlFields exposes flat url fields and compatibility object", () => {
  const fields = buildPublicUrlFields(
    {
      owner: "foo",
      repo: "bar",
      ref: "main",
      pagesBaseUrl: "https://foo.github.io/bar"
    },
    "assets/suncodes/demo image.jpg"
  );

  assert.deepEqual(fields, {
    pagesUrl: "https://foo.github.io/bar/assets/suncodes/demo%20image.jpg",
    jsdelivrUrl:
      "https://cdn.jsdelivr.net/gh/foo/bar@main/assets/suncodes/demo%20image.jpg",
    publicUrls: {
      githubPages:
        "https://foo.github.io/bar/assets/suncodes/demo%20image.jpg",
      jsdelivr:
        "https://cdn.jsdelivr.net/gh/foo/bar@main/assets/suncodes/demo%20image.jpg"
    }
  });
});

test("toRepositoryManifest returns null when repository is unavailable", () => {
  assert.equal(toRepositoryManifest(null), null);
});
