#!/usr/bin/env node

import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const siteRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const candidateCoreDirectories = [
  process.env.NOTA_CORE_DIR,
  resolve(siteRoot, "../Nota-win-latex/packages/nota-core"),
  resolve(siteRoot, "../Nota/packages/nota-core"),
].filter(Boolean);
const coreDirectory = candidateCoreDirectories.find((candidate) =>
  existsSync(join(candidate, "dist/nota-core.js")),
);

if (!coreDirectory) {
  console.error(
    "Nota Core dist was not found. Build ../Nota-win-latex with `npm run build:core` first.",
  );
  process.exit(1);
}

const viteCandidates = [
  process.env.VITE_BIN,
  resolve(siteRoot, "../Nota-win-latex/node_modules/.bin/vite"),
  resolve(siteRoot, "node_modules/.bin/vite"),
].filter(Boolean);
const vite = viteCandidates.find((candidate) => existsSync(candidate));

if (!vite) {
  console.error("Vite was not found. Set VITE_BIN or install the Nota development dependencies.");
  process.exit(1);
}

const result = spawnSync(
  vite,
  ["build", "--config", join(siteRoot, "live-demo/vite.config.mjs")],
  {
    cwd: siteRoot,
    env: {
      ...process.env,
      NOTA_CORE_DIR: coreDirectory,
    },
    stdio: "inherit",
  },
);

process.exit(result.status ?? 1);
