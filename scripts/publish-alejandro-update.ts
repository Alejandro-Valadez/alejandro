// oxlint-disable effecttsgo/node-builtin-import, effecttsgo/global-console -- This standalone release command only verifies and moves local files.
import * as NodeCrypto from "node:crypto";
import * as NodeFS from "node:fs";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

import { cliReleaseChannelOf } from "@t3tools/shared/cliRelease";
import { compareSemverVersions } from "@t3tools/shared/semver";

import { parseUpdateManifest } from "./lib/update-manifest.ts";

const [releasePath, feedPath] = process.argv.slice(2);
if (!releasePath || !feedPath) {
  throw new Error("Usage: node scripts/publish-alejandro-update.ts <release-dir> <feed-dir>");
}

const releaseDir = NodePath.resolve(releasePath);
const feedDir = NodePath.resolve(feedPath);
const manifestName = "nightly.yml";
const manifestPath = NodePath.join(releaseDir, manifestName);
const manifest = parseUpdateManifest(
  await NodeFSP.readFile(manifestPath, "utf8"),
  manifestPath,
  "Windows",
);

const file = manifest.files[0];
if (
  cliReleaseChannelOf(manifest.version) !== "nightly" ||
  manifest.files.length !== 1 ||
  file?.url !== `Alejandro-${manifest.version}-x64.exe`
) {
  throw new Error("Expected an Alejandro Windows x64 Nightly manifest.");
}

async function sha512(filePath: string) {
  const hash = NodeCrypto.createHash("sha512");
  for await (const chunk of NodeFS.createReadStream(filePath)) hash.update(chunk);
  return hash.digest("base64");
}

const installer = NodePath.join(releaseDir, file.url);
if (
  (await NodeFSP.stat(installer)).size !== file.size ||
  (await sha512(installer)) !== file.sha512
) {
  throw new Error("The installer does not match the manifest.");
}

const destination = NodePath.join(feedDir, manifestName);
const previous = await NodeFSP.readFile(destination, "utf8").catch(
  (cause: NodeJS.ErrnoException) => {
    if (cause.code === "ENOENT") return null;
    throw cause;
  },
);
if (previous !== null) {
  const published = parseUpdateManifest(previous, destination, "Windows");
  if (
    cliReleaseChannelOf(published.version) !== "nightly" ||
    compareSemverVersions(manifest.version, published.version) <= 0
  ) {
    throw new Error(`The feed already serves ${published.version}; publish a newer Nightly.`);
  }
}

const stage = await NodeFSP.mkdtemp(
  NodePath.join(NodePath.dirname(feedDir), ".alejandro-release-"),
);
try {
  for (const name of [file.url, `${file.url}.blockmap`, manifestName]) {
    await NodeFSP.copyFile(NodePath.join(releaseDir, name), NodePath.join(stage, name));
    await NodeFSP.rename(NodePath.join(stage, name), NodePath.join(feedDir, name));
  }
  console.log(`Published Alejandro ${manifest.version}.`);
} finally {
  await NodeFSP.rm(stage, { recursive: true, force: true });
}
