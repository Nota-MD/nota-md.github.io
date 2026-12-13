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
  await frame.evaluate(() => {
    const proseRoot = document.querySelector(".ProseMirror");
    if (!(proseRoot instanceof HTMLElement)) throw new Error("editor is missing");
    proseRoot.dispatchEvent(
      new CompositionEvent("compositionstart", { bubbles: true, data: "" }),
    );
    document.execCommand("insertText", false, "**1**");
    proseRoot.dispatchEvent(
      new CompositionEvent("compositionend", { bubbles: true, data: "**1**" }),
    );
  });
  await new Promise((resolveWait) => setTimeout(resolveWait, 300));
  assert(
    await frame.evaluate(
      () => [...document.querySelectorAll(".ProseMirror strong")].filter(
        (item) => item.textContent === "1",
      ).length >= 2,
    ),
    "composition-committed **1** did not become strong text",
  );

  await appendParagraphs(frame, 1);
  await prose.type("<section>", { delay: 40 });
  await frame.waitForFunction(
    () => (document.querySelector(".ProseMirror")?.textContent ?? "").includes("<section></section>"),
  );

  const mobilePage = await browser.newPage();
  await mobilePage.setViewport({
    width: 390,
    height: 844,
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  await mobilePage.goto(base, { waitUntil: "domcontentloaded" });
  const mobileFrame = await editorFrame(mobilePage);
  await mobileFrame.evaluate(() => {
    const proseRoot = document.querySelector(".ProseMirror");
    const view = window.__notaDemoView;
    if (!(proseRoot instanceof HTMLElement) || !view) {
      throw new Error("ProseMirror view is missing");
    }
    const paragraph = view.state.schema.nodes.paragraph;
    if (!paragraph) throw new Error("paragraph node is missing");
    const literal = paragraph.create(null, view.state.schema.text("**1**"));
    const target = paragraph.create(
      null,
      view.state.schema.text("Touch this paragraph"),
    );
    const insert = view.state.tr
      .insert(view.state.doc.content.size, [literal, target])
      .setMeta("nota-mark-hint-literal", true);
    view.dispatch(insert);

    let literalStart = -1;
    view.state.doc.descendants((node, position) => {
      if (node.isTextblock && node.textContent === "**1**") {
        literalStart = position + 1;
        return false;
      }
      return true;
    });
    if (literalStart < 0) throw new Error("literal paragraph was not inserted");
    const selectionType = view.state.selection.constructor;
    view.dispatch(
      view.state.tr
        .setSelection(selectionType.create(view.state.doc, literalStart + 4))
        .setMeta("nota-mark-hint-literal", true),
    );

  });
  const iframe = await mobilePage.$('iframe[title="Live Nota editor demo"]');
  assert(iframe, "mobile editor iframe is missing");
  await iframe.evaluate((element) => element.scrollIntoView({ block: "start" }));
  const tapPoint = await mobileFrame.evaluate(() => {
    const targetElement = [...document.querySelectorAll(".ProseMirror p")].find(
      (element) => element.textContent === "Touch this paragraph",
    );
    if (!(targetElement instanceof HTMLElement)) {
      throw new Error("touch target paragraph is missing");
    }
    targetElement.scrollIntoView({ block: "center" });
    const rect = targetElement.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
  });
  const iframeBox = await iframe.boundingBox();
  assert(iframeBox, "mobile editor iframe has no layout box");
  await mobilePage.touchscreen.tap(
    iframeBox.x + tapPoint.x,
    iframeBox.y + tapPoint.y,
  );
  await new Promise((resolveWait) => setTimeout(resolveWait, 500));
  const touchState = await mobileFrame.evaluate(() => ({
    active: document.activeElement?.className ?? "",
    selection: window.__notaDemoView?.state.selection.from ?? -1,
    paragraphs: (() => {
      const paragraphs = [];
      window.__notaDemoView?.state.doc.descendants((node, position) => {
        if (node.isTextblock) {
          paragraphs.push({ position, text: node.textContent });
        }
        return true;
      });
      return paragraphs;
    })(),
    strong: [...document.querySelectorAll(".ProseMirror strong")].map(
      (item) => item.textContent,
    ),
    text: document.querySelector(".ProseMirror")?.textContent ?? "",
  }));
  assert(
    touchState.strong.includes("1"),
    `touch tap did not promote **1**: ${JSON.stringify({ tapPoint, iframeBox, touchState })}`,
  );
  await mobilePage.close();

  await page.goto(`${base}zh-CN.html`, { waitUntil: "domcontentloaded" });
  assert((await page.title()).includes("Nota"), "Chinese landing page did not load");
  frame = await editorFrame(page);
  prose = await frame.$(".ProseMirror");
  assert(prose, "Chinese live editor root is missing");
  assert(
    await frame.evaluate(() => Boolean(document.querySelector(".ProseMirror"))),
    "Chinese live editor did not load",
  );

  console.log(
    "Website E2E: landing pages, live editor, Markdown bold, touch promotion and HTML completion passed",
  );
} finally {
  await browser.close();
  await new Promise((resolveClose) => server.close(resolveClose));
}
