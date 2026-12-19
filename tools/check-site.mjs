#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const pages = ["index.html", "zh-CN.html"];
const uiThemes = [
  "adwaita",
  "ghub",
  "plasma",
  "macos",
  "windows",
  "windows10",
  "yaru",
  "carbon",
  "cde",
  "cde-solaris",
];
const documentThemes = [
  "adwaita",
  "adwaita-dark",
  "minimal",
  "minimal-dark",
  "latex",
  "latex-dark",
  "cde",
  "cde-solaris",
  "vellum",
  "github",
  "github-dark",
  "ibm-documentation",
];

let failed = false;
function requireFile(file, message) {
  if (fs.existsSync(path.join(root, file))) return;
  console.error(`Missing ${file}: ${message}`);
  failed = true;
}

for (const page of pages) {
  requireFile(page, "localized landing page");
  const html = fs.readFileSync(path.join(root, page), "utf8");
  if ((html.match(/name="document-theme"/g) ?? []).length !== 4) {
    console.error(`${page}: expected four native document-theme radio controls`);
    failed = true;
  }
  for (const id of ["adwaita", "minimal-dark", "latex", "github"]) {
    if (!html.includes(`class="theme-screenshot" data-theme="${id}"`)) {
      console.error(`${page}: missing ${id} document-theme preview image`);
      failed = true;
    }
  }
  if (!html.includes("/Nota-public-relations/Philosophy/") ||
      !html.includes("/Nota-public-relations/Stories/")) {
    console.error(`${page}: public-relations category links are incomplete`);
    failed = true;
  }
  if (!html.includes('class="demo-deep-link"')) {
    console.error(`${page}: live demo has no full-screen entry`);
    failed = true;
  }
  for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const target = match[1].replaceAll("&amp;", "&").split(/[?#]/)[0];
    if (
      !target ||
      target.startsWith("//") ||
      target.startsWith("http") ||
      target.startsWith("mailto:")
    ) {
      continue;
    }
    requireFile(target, `referenced by ${page}`);
  }
}

for (const id of uiThemes) {
  requireFile(`themes/ui/${id}/theme.css`, "interface theme");
  requireFile(`assets/themes/ui/${id}.png`, "interface theme screenshot");
  requireFile(`assets/themes/ui/${id}-dark.png`, "dark interface screenshot");
}

for (const id of documentThemes) {
  requireFile(`themes/document/${id}/theme.css`, "document theme");
  requireFile(`assets/themes/document/${id}.png`, "document theme screenshot");
}

requireFile("assets/interface-themes-light.png", "light interface gallery");
requireFile("assets/interface-themes-dark.png", "dark interface gallery");
requireFile("assets/document-themes.png", "document theme gallery");
requireFile("assets/demo/index.html", "English live editor demo");
requireFile("assets/demo/zh-CN.html", "Chinese live editor demo");
for (const demoPage of ["assets/demo/index.html", "assets/demo/zh-CN.html"]) {
  const demoHtml = fs.readFileSync(path.join(root, demoPage), "utf8");
  if (!demoHtml.includes('id="nota-demo-theme"')) {
    console.error(`${demoPage}: live demo has no theme setting`);
    failed = true;
  }
}
requireFile("home.css", "landing page design");
requireFile("home.js", "landing page interactions");
const homeCss = fs.readFileSync(path.join(root, "home.css"), "utf8");
if (!homeCss.includes(":checked ~ .theme-stage")) {
  console.error("home.css: document theme radios do not control the preview images");
  failed = true;
}
if (!homeCss.includes(".demo-window")) {
  console.error("home.css: live editor iframe has no layout");
  failed = true;
}
if (!homeCss.includes(".demo-deep-link")) {
  console.error("home.css: live demo entry has no layout");
  failed = true;
}
requireFile("ibm-carbon.css", "IBM Carbon site layer");
requireFile("assets/illustrations/carbon-hero.png", "social preview artwork");
requireFile("assets/illustrations/carbon-hero.svg", "Carbon hero artwork");
requireFile("assets/illustrations/carbon-desktop.svg", "Carbon desktop artwork");
requireFile("assets/illustrations/carbon-themes.svg", "Carbon theme artwork");
for (const font of [
  "IBMPlexSansSC-Regular.woff2",
  "IBMPlexSansSC-SemiBold.woff2",
  "IBMPlexSansSC-Bold.woff2",
  "IBMPlexSans-Light.ttf",
  "IBMPlexMono-Regular.woff2",
]) {
  requireFile(`assets/fonts/${font}`, "IBM Plex font");
}

const script = fs.readFileSync(path.join(root, "script.js"), "utf8");
for (const pairing of [
  'ghub: "github"',
  'carbon: "ibm-documentation"',
  'cde: "cde"',
  '"cde-solaris": "cde-solaris"',
]) {
  if (!script.includes(pairing)) {
    console.error(`Missing UI/document pairing: ${pairing}`);
    failed = true;
  }
}

if (failed) process.exit(1);
console.log(
  JSON.stringify({
    pages: pages.length,
    interfaceThemes: uiThemes.length,
    documentThemes: documentThemes.length,
  }),
);
