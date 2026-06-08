import fs from "node:fs/promises";
import path from "node:path";
import { ensureDir, readJsonFile, toPosixPath, writeJsonFile } from "../shared/files.js";
import {
  buildPublicUrlFields,
  resolveRepositoryContext,
  toRepositoryManifest
} from "../shared/publicUrls.js";

export async function listSavedImages(runtimePaths) {
  const manifest = await readJsonFile(runtimePaths.manifestFile, {
    generatedAt: null,
    items: []
  });
  return manifest.items ?? [];
}

export async function saveDownloadedImage(
  runtimePaths,
  appid,
  image,
  source = "browser-session"
) {
  await ensureDir(runtimePaths.assetsDir);

  const extension = image.extension || "bin";
  const fileName = `${appid}.${extension}`;
  const fullPath = path.join(runtimePaths.assetsDir, fileName);
  const existingEntries = await fs.readdir(runtimePaths.assetsDir, {
    withFileTypes: true
  });

  for (const entry of existingEntries) {
    if (
      entry.isFile() &&
      entry.name.startsWith(`${appid}.`) &&
      entry.name !== fileName &&
      entry.name !== "index.json" &&
      entry.name !== ".gitkeep"
    ) {
      await fs.rm(path.join(runtimePaths.assetsDir, entry.name), { force: true });
    }
  }

  await fs.writeFile(fullPath, image.buffer);

  const manifest = await readJsonFile(runtimePaths.manifestFile, {
    generatedAt: null,
    repository: null,
    items: []
  });
  const now = new Date().toISOString();
  const relativePath = toPosixPath(path.relative(runtimePaths.rootDir, fullPath));
  const nextItem = {
    appid,
    fileName,
    relativePath,
    contentType: image.contentType,
    size: image.buffer.length,
    source,
    sourceUrl: image.sourceUrl,
    savedAt: now
  };
  const repositoryContext = await resolveRepositoryContext(runtimePaths.rootDir);
  const nextItems = (manifest.items ?? []).filter((item) => item.appid !== appid);
  nextItems.push(nextItem);
  const nextItemsWithUrls = nextItems.map((item) => ({
    ...item,
    ...buildPublicUrlFields(repositoryContext, item.relativePath)
  }));
  nextItemsWithUrls.sort((left, right) => left.appid.localeCompare(right.appid));

  await writeJsonFile(runtimePaths.manifestFile, {
    generatedAt: now,
    repository: toRepositoryManifest(repositoryContext),
    items: nextItemsWithUrls
  });

  return {
    ...nextItemsWithUrls.find((item) => item.appid === appid),
    fullPath
  };
}
