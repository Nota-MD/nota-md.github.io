# Adwaita (read-only built-in document theme)

This directory is part of the Nota installation contents; **do not create, modify, or delete any files here**.
`theme.css` and `dark.css` are read-only built-in themes shipped with the application; files with the same names in the user directory
will not override them either.

## Where to put custom document themes

Document themes only control the body of the editing area and are not the same as the interface style. The interface style has a separate `ui-styles`
directory.

### Linux / other XDG Unix-like systems

Default directory:

```text
~/.config/nota/themes/
```

When `XDG_CONFIG_HOME` is set:

```text
$XDG_CONFIG_HOME/nota/themes/
```

### macOS

```text
~/Library/Application Support/nota/themes/
```

### Windows

```text
%APPDATA%\nota\themes\
```

Usually expands to:

```text
C:\Users\<用户名>\AppData\Roaming\nota\themes\
```

## User theme format

User theme ids use ASCII letters, digits, `-`, and `_`. For example:

```text
my-theme.css
```

In CSS, relative paths can be used to reference resources in the same directory or within the theme root directory:

```css
@font-face {
  font-family: "My Theme";
  src: url("./assets/fonts/theme.ttf");
}

:root {
  --doc-bg: #ffffff;
  --doc-fg: #222222;
  --font-doc: "My Theme", serif;
}
```

Unix-like system paths use `/`; Windows CSS URLs should use `/` or correctly escaped relative URLs;
do not hard-code local absolute paths such as `C:\...`. For third-party resources such as fonts, the license must be placed next to the resource.

`adwaita` and `adwaita-dark` are reserved ids and cannot be overridden by user themes.
The interface style is not a document theme; do not put it in `themes/`; the interface style uses a separate
`ui-styles/` directory.
