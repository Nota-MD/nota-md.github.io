import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, normalize, resolve, sep } from "node:path";
import { spawnSync } from "node:child_process";

import puppeteer from "puppeteer-core";

const root = resolve(process.env.SITE_ROOT ?? ".");
const mime = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".woff", "font/woff"],
  [".woff2", "font/woff2"],
]);

function chromeExecutable() {
  const candidates = [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    process.env.CHROME_BIN,
    "google-chrome",
    "google-chrome-stable",
    "chromium",
    "chromium-browser",
  ].filter(Boolean);
  for (const candidate of candidates) {
    const located = candidate.includes("/")
      ? candidate
      : spawnSync("which", [candidate], { encoding: "utf8" }).stdout?.trim();
    if (!located || !existsSync(located)) continue;
    const result = spawnSync(located, ["--version"], { encoding: "utf8" });
    if (result.status === 0) return located;
  }
  throw new Error("Chrome/Chromium was not found; set CHROME_BIN");
}

function safeFile(pathname) {
  const clean = decodeURIComponent(pathname.split("?")[0] || "/");
  const relative = clean === "/" ? "index.html" : clean.replace(/^\/+/, "");
  const candidate = resolve(root, normalize(relative));
  if (candidate !== root && !candidate.startsWith(`${root}${sep}`)) return null;
  try {
    return statSync(candidate).isFile() ? candidate : null;
  } catch {
    return null;
  }
}

async function serve() {
  const server = createServer((request, response) => {
    const file = safeFile(request.url ?? "/");
    if (!file) {
      response.writeHead(404);
      response.end("not found");
      return;
    }
    response.writeHead(200, {
      "content-type": mime.get(extname(file)) ?? "application/octet-stream",
      "cache-control": "no-store",
    });
    createReadStream(file).pipe(response);
  });
  await new Promise((resolveListen, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolveListen);
  });
  return server;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const server = await serve();
const browser = await puppeteer.launch({
  executablePath: chromeExecutable(),
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

try {
  const address = server.address();
  assert(address && typeof address !== "string", "site server did not start");
  const base = `http://127.0.0.1:${address.port}/`;
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });

  for (const [path, expectedTitle, forbiddenText] of [
    ["", "Nota", "Live editor."],
    ["zh-CN.html", "Nota", "实时编辑器"],
  ]) {
    await page.goto(`${base}${path}`, { waitUntil: "domcontentloaded" });
    assert((await page.title()).includes(expectedTitle), `${path || "/"} title is missing`);
    assert(
      (await page.$$('iframe[src*="assets/demo"]')).length === 0,
      `${path || "/"} still embeds the removed live editor`,
    );
    assert(
      !(await page.evaluate(() => document.body.textContent ?? "")).includes(forbiddenText),
      `${path || "/"} still advertises the removed browser editor`,
    );
    assert(
      await page.$('a[href="https://github.com/Nota-MD/Nota/releases/latest"]'),
      `${path || "/"} lost its release download`,
    );
  }

  for (const path of ["doc-theme.html", "ui-theme.html"]) {
    const response = await page.goto(`${base}${path}`, { waitUntil: "domcontentloaded" });
    assert(response?.status() === 200, `${path} did not load`);
  }

  console.log("Website E2E: English/Chinese landing pages load without the removed live editor");
} finally {
  await browser.close();
  await new Promise((resolveClose) => server.close(resolveClose));
}
