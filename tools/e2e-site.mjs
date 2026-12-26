import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, normalize, resolve, sep } from "node:path";
import { spawnSync } from "node:child_process";

import puppeteer from "puppeteer-core";

const root = resolve(process.env.SITE_ROOT ?? ".");
const websitePackage = JSON.parse(readFileSync(resolve("package.json"), "utf8"));
const expectedCoreVersion = websitePackage.devDependencies?.["@nota-md/core"] ?? "";
assert(expectedCoreVersion, "package.json does not pin @nota-md/core");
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

async function editorFrame(page, pathPart) {
  const deadline = Date.now() + 30_000;
  for (;;) {
    const frame = page.frames().find((item) => item.url().includes(pathPart));
    if (frame) {
      await frame.waitForSelector(".ProseMirror", { timeout: 20_000 });
      return frame;
    }
    if (Date.now() > deadline) throw new Error("live editor iframe did not load");
    await new Promise((resolveWait) => setTimeout(resolveWait, 50));
  }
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

  for (const [path, expectedTitle, framePath, expectedLanguage, deepLink, deepLabel] of [
    ["", "Nota", "assets/demo/index.html", "en", "assets/demo/index.html", "Open full demo"],
    ["zh-CN.html", "Nota", "assets/demo/zh-CN.html", "zh-CN", "assets/demo/index.html", "深度体验"],
  ]) {
    await page.goto(`${base}${path}`, { waitUntil: "domcontentloaded" });
    assert((await page.title()).includes(expectedTitle), `${path || "/"} title is missing`);
    assert(
      (await page.$$(`iframe[src="${framePath}"]`)).length === 1,
      `${path || "/"} is missing the live editor iframe`,
    );
    assert(
      await page.$('a[href="https://github.com/Nota-MD/Nota/releases/latest"]'),
      `${path || "/"} lost its release download`,
    );
    const deepEntry = await page.$eval(".demo-deep-link", (link) => ({
      href: link.getAttribute("href"),
      text: link.textContent?.trim() ?? "",
    }));
    assert(deepEntry.href === deepLink, `${path || "/"} deep demo link is wrong`);
    assert(deepEntry.text === deepLabel, `${path || "/"} deep demo label is wrong`);

    const frame = await editorFrame(page, framePath);
    await frame.waitForSelector(".ProseMirror mjx-container", { timeout: 20_000 });
    await frame.waitForSelector(".nota-diagram-preview svg", { timeout: 20_000 });
    const state = await frame.evaluate(() => ({
      coreVersion: window.__notaDemoCore?.version ?? "",
      language: document.documentElement.lang,
      strong: document.querySelectorAll(".ProseMirror strong").length,
      diagram: document.querySelectorAll(".nota-diagram-preview svg").length,
      tauriGlobals: ["__TAURI__", "__TAURI_INTERNALS__", "__TAURI_METADATA__"].filter(
        (key) => key in window,
      ),
    }));
    assert(
      state.coreVersion && state.coreVersion !== "development",
      `${path || "/"} live demo is not running @nota-md/core`,
    );
    assert(
      state.coreVersion === expectedCoreVersion,
      `${path || "/"} live demo uses Core ${state.coreVersion}, expected ${expectedCoreVersion}`,
    );
    assert(state.language === expectedLanguage, `${path || "/"} demo language is wrong`);
    assert(state.strong >= 1, `${path || "/"} demo did not render bold Markdown`);
    assert(state.diagram >= 1, `${path || "/"} demo did not render Mermaid`);
    assert(
      state.tauriGlobals.length === 0,
      `${path || "/"} demo still depends on Tauri globals`,
    );
    assert(
      await frame.$eval("#nota-demo-theme", (select) => Boolean(select)),
      `${path || "/"} demo theme setting is missing`,
    );
    await frame.select("#nota-demo-theme", "dark");
    assert(
      await frame.evaluate(() => document.documentElement.dataset.uiMode === "dark"),
      `${path || "/"} demo theme setting did not switch to dark mode`,
    );
    await frame.select("#nota-demo-theme", "light");
    assert(
      await frame.evaluate(() => document.documentElement.dataset.uiMode === "light"),
      `${path || "/"} demo theme setting did not switch to light mode`,
    );

    await frame.evaluate(() => {
      const core = window.__notaDemoCore;
      if (!core) throw new Error("Nota Core demo handle is missing");
      core.editor.setMarkdown("# Browser probe\n\n**core**");
    });
    await frame.waitForFunction(
      () => document.querySelector(".ProseMirror strong")?.textContent === "core",
      { timeout: 10_000 },
    );
    const markdown = await frame.evaluate(
      () => window.__notaDemoCore?.editor.getMarkdown() ?? "",
    );
    assert(markdown.includes("**core**"), `${path || "/"} demo did not keep Markdown`);
  }

  for (const path of ["doc-theme.html", "ui-theme.html"]) {
    const response = await page.goto(`${base}${path}`, { waitUntil: "domcontentloaded" });
    assert(response?.status() === 200, `${path} did not load`);
  }

  console.log(
    "Website E2E: English/Chinese landing pages and the @nota-md/core live demo passed",
  );
} finally {
  await browser.close();
  await new Promise((resolveClose) => server.close(resolveClose));
}
