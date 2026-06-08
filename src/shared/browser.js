import fs from "node:fs";

const DEFAULT_BROWSER_PATHS = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
];

export function resolveBrowserExecutablePath(explicitPath) {
  const candidates = [
    explicitPath,
    process.env.OPENSUNCODE_BROWSER_PATH,
    ...DEFAULT_BROWSER_PATHS
  ]
    .map((item) => item?.trim())
    .filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    "未找到可用的 Chrome/Edge，可通过 --browser-path 或 OPENSUNCODE_BROWSER_PATH 指定。"
  );
}
