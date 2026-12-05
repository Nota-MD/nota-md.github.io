const markdownDemo = document.querySelector("#markdown-demo");
const paragraphList = [...document.querySelectorAll("#markdown-demo p")];
const sourceButton = document.querySelector("#source-toggle");
const documentWindow = document.querySelector("#document-window");

function activateParagraph(selected) {
  for (const paragraph of paragraphList) {
    paragraph.classList.toggle("is-active", paragraph === selected);
  }
}

for (const paragraph of paragraphList) {
  paragraph.tabIndex = 0;
  paragraph.addEventListener("mouseenter", () => activateParagraph(paragraph));
  paragraph.addEventListener("focus", () => activateParagraph(paragraph));
  paragraph.addEventListener("click", () => activateParagraph(paragraph));
}

activateParagraph(paragraphList[1] ?? paragraphList[0]);

sourceButton?.addEventListener("click", () => {
  const showingSource = sourceButton.getAttribute("aria-pressed") !== "true";
  sourceButton.setAttribute("aria-pressed", String(showingSource));
  documentWindow.classList.toggle("show-source", showingSource);
  sourceButton.textContent = showingSource
    ? sourceButton.dataset.hideLabel
    : sourceButton.dataset.showLabel;
});

const themeTabs = [...document.querySelectorAll("#theme-tabs button")];
const themeScreenshot = document.querySelector("#theme-screenshot");

for (const tab of themeTabs) {
  tab.addEventListener("click", () => {
    for (const other of themeTabs) {
      other.setAttribute("aria-pressed", String(other === tab));
    }

    themeScreenshot.src = `assets/themes/document/${tab.dataset.theme}.png`;
    themeScreenshot.alt = `${tab.textContent} ${themeScreenshot.dataset.altSuffix}`;
  });
}
