import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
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

async function editorFrame(page) {
  const deadline = Date.now() + 30_000;
  for (;;) {
    const frame = page.frames().find((item) => item.url().includes("assets/demo/index.html"));
    if (frame) {
      await frame.waitForSelector(".ProseMirror");
      return frame;
    }
    if (Date.now() > deadline) throw new Error("live editor iframe did not load");
    await new Promise((resolveWait) => setTimeout(resolveWait, 50));
  }
}

async function appendParagraphs(frame, count = 2) {
  await frame.evaluate((amount) => {
    const prose = document.querySelector(".ProseMirror");
    if (!(prose instanceof HTMLElement)) throw new Error("editor is missing");
    prose.focus();
    const range = document.createRange();
    range.selectNodeContents(prose);
    range.collapse(false);
    const selection = document.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    for (let index = 0; index < amount; index += 1) {
      document.execCommand("insertParagraph");
    }
  }, count);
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
  await page.goto(base, { waitUntil: "domcontentloaded" });
  assert((await page.title()).includes("Nota"), "English landing page did not load");

  let frame = await editorFrame(page);
  await frame.waitForSelector(".ProseMirror .katex");
  const mathState = await frame.evaluate(() => ({
    inline: document.querySelectorAll(".ProseMirror .nota-math-inline .katex").length,
    block: document.querySelectorAll(".ProseMirror .nota-math-block .katex").length,
  }));
  assert(mathState.inline >= 1, "inline math did not render");
  assert(mathState.block >= 1, "display math did not render");
  let prose = await frame.$(".ProseMirror");
  assert(prose, "English live editor root is missing");
  await prose.click();
  await appendParagraphs(frame);
  await prose.type("**1**", { delay: 40 });
  await new Promise((resolveWait) => setTimeout(resolveWait, 300));
  const boldState = await frame.evaluate(() => {
    const proseRoot = document.querySelector(".ProseMirror");
    return {
      text: proseRoot?.textContent?.slice(-80) ?? "",
      strong: [...(proseRoot?.querySelectorAll("strong") ?? [])].map(
        (item) => item.textContent,
      ),
      active: document.activeElement?.className ?? "",
    };
  });
  assert(
    boldState.strong.includes("1"),
    `**1** did not become strong text: ${JSON.stringify(boldState)}`,
  );

  await appendParagraphs(frame, 1);
  await prose.type("<section>", { delay: 40 });
  await frame.waitForFunction(
    () => (document.querySelector(".ProseMirror")?.textContent ?? "").includes("<section></section>"),
  );

  await page.goto(`${base}zh-CN.html`, { waitUntil: "domcontentloaded" });
  assert((await page.title()).includes("Nota"), "Chinese landing page did not load");
  frame = await editorFrame(page);
  prose = await frame.$(".ProseMirror");
  assert(prose, "Chinese live editor root is missing");
  assert(
    await frame.evaluate(() => Boolean(document.querySelector(".ProseMirror"))),
    "Chinese live editor did not load",
  );

  console.log("Website E2E: landing pages, live editor, Markdown bold and HTML completion passed");
} finally {
  await browser.close();
  await new Promise((resolveClose) => server.close(resolveClose));
}
