import { NOTA_CORE_VERSION, createNotaCore } from "@nota-md/core";
import "@nota-md/core/styles.css";
import "./style.css";

const root = document.querySelector("#nota-demo-editor");
const status = document.querySelector("#nota-demo-status");
const versionLabel = document.querySelector("#nota-demo-version");
const markdownSource = document.querySelector("#nota-demo-markdown");
const commandButtons = Array.from(
  document.querySelectorAll("[data-command], [data-action]"),
);
const themeSelect = document.querySelector("#nota-demo-theme");
const darkMode = window.matchMedia("(prefers-color-scheme: dark)");
const themeStorageKey = "nota-demo-theme";
let themePreference = "auto";

try {
  const savedTheme = window.localStorage.getItem(themeStorageKey);
  if (savedTheme === "auto" || savedTheme === "light" || savedTheme === "dark") {
    themePreference = savedTheme;
  }
} catch {
  themePreference = "auto";
}

function applyColorMode() {
  const resolved =
    themePreference === "auto"
      ? darkMode.matches
        ? "dark"
        : "light"
      : themePreference;
  document.documentElement.dataset.uiMode = resolved;
  if (themeSelect) themeSelect.value = themePreference;
}

applyColorMode();
darkMode.addEventListener("change", applyColorMode);

themeSelect?.addEventListener("change", () => {
  const next = themeSelect.value;
  themePreference = next === "light" || next === "dark" ? next : "auto";
  try {
    window.localStorage.setItem(themeStorageKey, themePreference);
  } catch {
    // Private or embedded contexts may disable local storage.
  }
  applyColorMode();
});

const initialMarkdown =
  markdownSource?.value?.trim() ||
  "# Field notes\n\nFormatting is **part of the writing**.";
let editor = null;

async function boot() {
  if (!root) throw new Error("The Nota demo editor mount is missing");

  if (versionLabel) {
    versionLabel.textContent = `Nota Core ${NOTA_CORE_VERSION}`;
  }

  editor = await createNotaCore({
    root,
    initialMarkdown,
    autoLinks: true,
    autoPair: true,
    htmlTagAutocomplete: true,
    keyboardExperience: true,
    defaultIndent: 2,
    emoji: true,
    selfActionMoreCorrect: true,
    host: {
      translate: (source) => source,
      spellCheck: async () => [],
      debug: () => undefined,
      scopeThemeCss: (css) => css,
      imageDataUrl: async (path) => {
        const response = await fetch(path);
        if (!response.ok) throw new Error(`Could not load ${path}`);
        const blob = await response.blob();
        return await new Promise((resolveImage, rejectImage) => {
          const reader = new FileReader();
          reader.addEventListener("load", () => resolveImage(String(reader.result)));
          reader.addEventListener("error", () => rejectImage(reader.error));
          reader.readAsDataURL(blob);
        });
      },
    },
  });

  window.__notaDemoCore = { editor, version: NOTA_CORE_VERSION };
  root.classList.add("is-ready");
  if (status) status.hidden = true;
}

function runControl(control) {
  if (!editor) return;
  const action = control.dataset.action;
  if (action === "reset") {
    editor.setMarkdown(initialMarkdown);
    editor.focusAtStart();
    return;
  }
  const command = control.dataset.command;
  if (command) editor.runCommand(command);
}

for (const control of commandButtons) {
  control.addEventListener("mousedown", (event) => event.preventDefault());
  control.addEventListener("click", () => runControl(control));
}

boot().catch((error) => {
  if (!status) return;
  status.hidden = false;
  status.dataset.state = "error";
  status.textContent = error instanceof Error ? error.message : String(error);
});

window.addEventListener("pagehide", () => {
  editor?.destroy();
  editor = null;
  delete window.__notaDemoCore;
});
