import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

function encodePathSegments(relativePath) {
  return relativePath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function parseGitHubRepositoryReference(value) {
  const trimmed = String(value ?? "").trim().replace(/\.git$/i, "");
  const match = trimmed.match(/^([^/]+)\/([^/]+)$/);
  if (!match) {
    return null;
  }

  return {
    owner: match[1],
    repo: match[2]
  };
}

export function parseGitHubRemoteUrl(remoteUrl) {
  const trimmed = String(remoteUrl ?? "").trim();
  if (!trimmed) {
    return null;
  }

  const sshMatch = trimmed.match(/^git@github\.com:([^/]+)\/(.+?)(?:\.git)?$/i);
  if (sshMatch) {
    return {
      owner: sshMatch[1],
      repo: sshMatch[2]
    };
  }

  const httpsMatch = trimmed.match(
    /^(?:https|ssh):\/\/(?:git@)?github\.com\/([^/]+)\/(.+?)(?:\.git)?$/i
  );
  if (httpsMatch) {
    return {
      owner: httpsMatch[1],
      repo: httpsMatch[2]
    };
  }

  return null;
}

async function tryRunGit(args, cwd) {
  try {
    const { stdout } = await execFileAsync("git", args, {
      cwd,
      timeout: 3000,
      windowsHide: true
    });
    return String(stdout ?? "").trim();
  } catch {
    return "";
  }
}

export async function resolveRepositoryContext(rootDir, env = process.env) {
  const explicitRepo =
    parseGitHubRepositoryReference(env.OPENSUNCODE_PUBLIC_REPOSITORY) ??
    parseGitHubRepositoryReference(env.GITHUB_REPOSITORY);

  const explicitRef =
    String(env.OPENSUNCODE_PUBLIC_REF ?? "").trim() ||
    String(env.GITHUB_REF_NAME ?? env.GITHUB_HEAD_REF ?? "").trim();

  const explicitPagesBaseUrl = String(
    env.OPENSUNCODE_PAGES_BASE_URL ?? ""
  ).trim();

  let repoInfo = explicitRepo;
  let repoSource = explicitRepo ? "env" : "none";

  if (!repoInfo) {
    const remoteUrl = await tryRunGit(["remote", "get-url", "origin"], rootDir);
    repoInfo = parseGitHubRemoteUrl(remoteUrl);
    repoSource = repoInfo ? "git" : "none";
  }

  let ref = explicitRef;
  let refSource = explicitRef ? "env" : "none";
  if (!ref) {
    ref = await tryRunGit(["branch", "--show-current"], rootDir);
    refSource = ref ? "git" : "none";
  }

  if (!repoInfo) {
    return null;
  }

  const pagesBaseUrl =
    explicitPagesBaseUrl ||
    (repoInfo.repo.toLowerCase() === `${repoInfo.owner.toLowerCase()}.github.io`
      ? `https://${repoInfo.owner}.github.io`
      : `https://${repoInfo.owner}.github.io/${repoInfo.repo}`);

  return {
    owner: repoInfo.owner,
    repo: repoInfo.repo,
    ref: ref || null,
    pagesBaseUrl,
    sources: {
      repo: repoSource,
      ref: refSource,
      pagesBaseUrl: explicitPagesBaseUrl ? "env" : "derived"
    }
  };
}

export function buildPublicUrls(repositoryContext, relativePath) {
  if (!repositoryContext) {
    return {
      githubPages: null,
      jsdelivr: null
    };
  }

  const encodedPath = encodePathSegments(relativePath);
  const githubPages = `${repositoryContext.pagesBaseUrl}/${encodedPath}`;
  const jsdelivr = repositoryContext.ref
    ? `https://cdn.jsdelivr.net/gh/${repositoryContext.owner}/${repositoryContext.repo}@${encodeURIComponent(repositoryContext.ref)}/${encodedPath}`
    : null;

  return {
    githubPages,
    jsdelivr
  };
}

export function buildPublicUrlFields(repositoryContext, relativePath) {
  const publicUrls = buildPublicUrls(repositoryContext, relativePath);

  return {
    pagesUrl: publicUrls.githubPages,
    jsdelivrUrl: publicUrls.jsdelivr,
    publicUrls
  };
}

export function toRepositoryManifest(repositoryContext) {
  if (!repositoryContext) {
    return null;
  }

  return {
    owner: repositoryContext.owner,
    repo: repositoryContext.repo,
    ref: repositoryContext.ref,
    pagesBaseUrl: repositoryContext.pagesBaseUrl,
    sources: repositoryContext.sources
  };
}
