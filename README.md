# nota-md.github.io

Static website for [Nota](https://github.com/Nota-MD/Nota).

The site uses semantic HTML, one landing-page stylesheet and a generated editor
bundle. The homepage embeds the same `createEditor` frontend used by the Nota
desktop application; its Tauri IPC layer is replaced by a browser adapter.
Interface and document theme previews load CSS packages from `Nota-themes`.

## Local preview

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000/>.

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

The live editor is generated from the main Nota repository:

```sh
cd ../Nota-fresh
npm run build:web-demo
```

Copy `web-demo/dist/` into `assets/demo/` and redeploy the site. Keep the
generated editor assets together; lazy chunks are loaded relative to
`assets/demo/`.

The bundled document themes include Adwaita, Minimal, LaTeX, CDE-inspired,
CDE Solaris, Vellum and IBM Documentation. CDE Solaris uses the Solaris 10
Crimson palette while retaining CDE's square, bitmap-typeset controls. IBM
Documentation ships IBM Plex Sans SC and IBM Plex Mono with their font licenses.

Release links use GitHub's `/releases/latest` endpoint so the website always
points to the current release instead of a pinned version.
