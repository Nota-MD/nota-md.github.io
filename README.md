# nota-md.github.io

Static website for [Nota](https://github.com/Nota-MD/Nota).

The site uses semantic HTML, one landing-page stylesheet and a generated editor
bundle. The live demo embeds `@nota-md/core`, the host-neutral editor package
used by Nota; its host adapter replaces file and operating-system APIs.
It includes a compact System / Light / Dark theme selector and links to the
standalone demo at `assets/demo/index.html`.
Interface and document theme previews load CSS packages from `Nota-themes`.

## Local preview

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000/>.

## Rebuild the live demo

The generated demo assets under `assets/demo/` are built from the sibling Nota
checkout. Build the core package first, then run the website builder:

```sh
cd ../Nota-win-latex
npm run build:core
cd ../nota-md.github.io
npm run build:demo
```

`NOTA_CORE_DIR` may point at another built `packages/nota-core` directory.
`VITE_BIN` may point at a specific Vite executable when the sibling Nota
checkout is not at `../Nota-win-latex`.

## Languages

- `index.html` — English
- `zh-CN.html` — Simplified Chinese
- `ui-theme.html` — live interface-theme preview
- `doc-theme.html` — live document-theme preview
- `theme-converter.html` — compatibility redirect to the independent
  [Nota Theme Converter](https://nota-md.github.io/Nota-theme-converter/),
  which converts Typora, GNOME/GTK and KDE Plasma themes
- `theme-converter-typora.html` — compatibility redirect to the Typora pipeline

Keep navigation, release links and previews synchronized between both pages.

Theme files are copied into `themes/` so the deployed site does not depend on a
CDN cache catching up with the theme repository. Interface posters and the
GNOME-style illustration scenes live in `assets/`.

The bundled document themes include Adwaita, Minimal, LaTeX, CDE-inspired,
CDE Solaris, Vellum and IBM Documentation. CDE Solaris uses the Solaris 10
Crimson palette while retaining CDE's square, bitmap-typeset controls. IBM
Documentation ships IBM Plex Sans SC and IBM Plex Mono with their font licenses.

Release links use GitHub's `/releases/latest` endpoint so the website always
points to the current release instead of a pinned version.
