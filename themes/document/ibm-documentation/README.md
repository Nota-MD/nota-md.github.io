# IBM Documentation

An IBM Documentation-style Nota document theme. It draws on the technical documentation character and Carbon neutral color system of IBM Documentation, retaining the following characteristics:

- IBM Plex Sans SC offline Chinese body text
- IBM Plex Mono offline code font
- IBM Carbon blue links and interactive accent colors
- Clear heading hierarchy and thin borders
- Light gray code blocks, table headers, and auxiliary areas
- Blue left quotation line
- Light and dark color schemes
- Does not include the IBM logo, site navigation, feedback controls, or other site-level UI

## Installation

Open Nota's **Settings → Document Themes → Open…**, select `theme.css` in this directory, or copy the entire `ibm-documentation` directory to the document themes directory and then select it from the theme menu.

The theme directory must remain intact, because `theme.css` loads offline fonts from `assets/fonts/`.

## Fonts

This theme includes the following IBM Plex font files:

- IBM Plex Sans SC Regular、SemiBold、Bold
- IBM Plex Mono Regular

The fonts come from IBM's official `IBM/plex` project, corresponding to the npm packages `@ibm/plex-sans-sc@1.1.0` and `@ibm/plex-mono@2.5.0`. The fonts are distributed under the SIL Open Font License 1.1, and the license text is located in `assets/fonts/`.

`assets/fonts/SHA256SUMS` is used to verify the integrity of the font files.

## Theme Scope

This theme only controls Nota's document paper and export layout; it does not change Nota's sidebar, tabs, menus, buttons, or other application interface elements.
