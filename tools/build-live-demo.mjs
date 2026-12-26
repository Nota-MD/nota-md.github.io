#!/usr/bin/env node

import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const siteRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const corePackage = join(siteRoot, "node_modules", "@nota-md", "core", "package.json");
if (!existsSync(corePackage)) {
  console.error(
    "The @nota-md/core package is not installed. Run `npm install` first.",
  );
  process.exit(1);
}

const viteCandidates = [
  process.env.VITE_BIN,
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
    env: process.env,
    stdio: "inherit",
  },
);

process.exit(result.status ?? 1);
