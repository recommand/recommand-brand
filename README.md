# @recommand/brand

Recommand's brand as code: design tokens, a Tailwind CSS v4 theme for
shadcn/ui, the brand fonts and the logo. The rules for using them are in
[DESIGN.md](./DESIGN.md).

## Install

The package is distributed from Git. Pin a commit so updates are deliberate:

```json
"@recommand/brand": "github:recommand/recommand-brand#<commit>"
```

To update, put a newer commit in the dependency, run `bun install` and commit
the manifest with the lockfile.

In a Bun or npm workspace you can also add the repository as a git submodule
under `packages/` and depend on it with `"@recommand/brand": "workspace:*"`.

## Use

How you load the theme depends on the project:

- **An app on the Recommand framework** (the Console, Platform): the
  deployment names the stylesheets and the app identity in its package.json,
  and the framework loads them. See "In a Recommand framework app" below.
- **A website or any other Tailwind CSS v4 project** (the website): import
  the stylesheets yourself. See "Tailwind CSS and shadcn/ui".
- **The documentation site** (fumadocs): import them, then map fumadocs'
  own colour variables to the brand roles. See "In fumadocs".

### In a Recommand framework app

Core's components are brand-neutral: they read a fixed set of names (the
theme contract, described in core's `THEMING.md`) with neutral defaults. This
theme sets those names. The deployment lists it under `recommand` in its root
package.json, and the framework loads it after core's defaults:

```json
"recommand": {
  "theme": ["@recommand/brand/fonts.css", "@recommand/brand/theme.css"],
  "app": {
    "name": "Recommand",
    "favicon": "@recommand/brand/logo/icons/console-32.svg",
    "logo": "@recommand/brand/logo/recommand-console-evergreen.svg",
    "logoDark": "@recommand/brand/logo/recommand-console-white.svg",
    "sidebarLogo": "@recommand/brand/logo/recommand-console-white.svg"
  }
}
```

`app` is the app identity: the product name, favicon and logos (the
framework's `lib/app-identity.ts` lists every field, including the support
address and the email logo and accent). Do not import the stylesheets in an
app package yourself. An app chooses the sidebar theme by setting
`data-sidebar-theme` through core's `sidebar.theme` UI config.

When core needs a new name, add it to core's contract first, with a neutral
default, then set it here: an alias of an existing role in `ALIASES` or a type
role through `contractType()` in `scripts/build-tokens.ts`, and the name in the
contract test in `test/theme.test.ts`.

### Tailwind CSS and shadcn/ui

```css
@import "tailwindcss";
@import "@recommand/brand/theme.css";
@import "@recommand/brand/fonts.css";
```

`theme.css` defines shadcn's variables (`--background`, `--primary`,
`--muted-foreground`, ...) and the Recommand roles shadcn has no name for
(`--success-soft`, `--warning-text`, `--signal`, ...), each with a light and a
dark value. Dark mode applies under `.dark` or `[data-theme="dark"]`.

It also adds Tailwind theme variables for the colour ladders
(`bg-evergreen-900`), type roles (`text-app-body`), named spacing
(`h-control`, `px-gutter`), tracking, shadows (`shadow-menu`, and Tailwind's
`shadow-*` steps remapped to the brand shadows) and the radius scale.

The theme targets shadcn/ui on Base UI in the nova and mira styles. Those
components use `rounded-lg` and `rounded-md` for controls and `rounded-xl` and
up for containers, so `rounded-sm` is 4px, `rounded-md` and `rounded-lg` are
8px, and `rounded-xl` and up are 12px; `--radius` is 8px.

Stock shadcn/ui components still carry some of their own classes that a theme
cannot reach (button height and weight, the invalid colour, popup radius,
table head, data marks, overlays). DESIGN.md, under "Using shadcn/ui", lists
the change per component. Our secondary button is shadcn's `outline` variant.

Every colour role with a dark value is also a fixed utility for dark bands on
light pages (`text-body-dark`, `border-line-strong-dark`). Products that let
customers theme the sidebar set `data-sidebar-theme` to `neutral`, `deep`,
`evergreen` or `ink` on an ancestor.

The theme also sets the generic names a brand-neutral UI kit can read
(`overlay`, `status-positive`, `status-attention`, `info-soft`, `info-line`,
`sidebar-muted-foreground`, `sidebar-border-strong`, `font-button`,
`font-title`, `text-button-sm`, `text-micro`, `text-table-head`,
`text-page-title`, `text-kpi`),
as aliases of the roles above.

`theme.css` also contains the base layer shadcn/ui expects: borders in the
border colour, a solid 2px focus ring, the page colours on `body`, 600
headings, mono for code and the placeholder colour. If your project already has one from `shadcn init`,
remove it.

On the web, use the web roles (`text-web-body`, `h-control-web`,
`h-topbar-web`) rather than the app roles; DESIGN.md says which is which.
For components, either adapt your own shadcn/ui components with the list in
DESIGN.md under "Using shadcn/ui", or install core's components from its
shadcn registry (`registry/README.md` in core), which already follow it. If
your bundler does not rewrite the font URLs in `fonts.css`, load the files in
`@recommand/brand/fonts/` with your framework's font loader instead, such as
`next/font/local`.

### In fumadocs

fumadocs-ui reads its own colour variables (`--color-fd-background`,
`--color-fd-primary`, ...). Import its stylesheets, then this theme, then set
each of them from the brand role of the same meaning:

```css
@import "tailwindcss";
@import "fumadocs-ui/css/neutral.css";
@import "fumadocs-ui/css/preset.css";
@import "@recommand/brand/theme.css";
@import "@recommand/brand/fonts.css";

:root,
.dark {
  --color-fd-background: var(--background);
  --color-fd-foreground: var(--foreground);
  --color-fd-primary: var(--primary);
  --color-fd-primary-foreground: var(--primary-foreground);
  --color-fd-muted: var(--muted);
  --color-fd-muted-foreground: var(--muted-foreground);
  --color-fd-border: var(--border);
  /* and so on for every --color-fd-* variable in fumadocs-ui/css/lib/default-colors.css */
}
```

### Tokens in TypeScript

For PDF, email and image rendering, where CSS variables are not available:

```ts
import { ON_DEEP, THEME, PALETTE, TYPE } from "@recommand/brand";

THEME.light.primary;          // "#0E3B2C"
THEME.dark["muted-foreground"]; // "#808D86"
TYPE["app-body"];             // { size: "14px", lineHeight: "20px" }
ON_DEEP["sidebar-label"];     // "#88A096", frost 60% flattened onto deep
```

### Logo

```tsx
import { RecommandLogo } from "@recommand/brand/logo";

<RecommandLogo height={28} />
<RecommandLogo product="console" colourway="white" height={24} />
<RecommandLogo variant="mark" height={32} />
```

Also available: `@recommand/brand/logo/react-pdf` (`RecommandLogoPdf`),
`@recommand/brand/logo/svg-string` (`recommandLogoSvgString`) and ready-made
SVG files under `@recommand/brand/logo/*.svg`.

### App icons and favicons

`logo/icons/` holds the tiles (`recommand`, `console`, `platform`, `docs`) at
16, 32, 180, 192 and 512, and `favicon.svg`, the bare mark that follows the
browser's colour scheme. Use the 16 and 32 tiles for favicons, 180 as the
Apple touch icon, 192 and 512 for web app manifests and 512 for social
avatars. Each size
is drawn separately, because the mark grows at small sizes.

```html
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="icon" href="/favicon.ico" sizes="32x32" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
```

Browsers and platforms that do not take SVG need PNG or ICO files. Export them
from the SVGs at their own size, for example:

```sh
rsvg-convert -w 180 -h 180 logo/icons/console-180.svg -o apple-touch-icon.png
rsvg-convert -w 32 -h 32 logo/icons/console-32.svg -o favicon-32.png
rsvg-convert -w 16 -h 16 logo/icons/console-16.svg -o favicon-16.png
magick favicon-16.png favicon-32.png favicon.ico
```

### Fonts in PDFs

```ts
import { registerBrandFontsForPdf } from "@recommand/brand/fonts/register-pdf";
import { FONT_FAMILY } from "@recommand/brand";

registerBrandFontsForPdf();
const style = { fontFamily: FONT_FAMILY, fontWeight: 400 };
```

Schibsted Grotesk covers Latin text, arrows and the common mathematical
operators (≥, ≤, ×, ±). It has no check mark glyph (✓); draw an icon instead.

## Develop

```bash
bun install
bun run build   # regenerate css/theme.css, src/*.generated.ts and logo/*.svg
bun run check   # generated files up to date, typecheck, tests
```

`tokens/tokens.json` is the source of truth. It uses the same names and values
as the design file, so colour, type and spacing tokens can be copied in either
direction. Two names differ in Tailwind: shadcn's `muted` is the design file's
`surface`, and Tailwind's `rounded-lg` is the 8px control radius (the design
file's `--radius-md`), while the 12px `--radius-lg` is `rounded-xl`. Edit
`tokens.json`, then run `bun run build`; never edit generated files.

The logo is generated from the outlined drawings in `logo/source/`. The fonts
are built from the upstream variable fonts with `scripts/build-fonts.py`.

## Licences

The code, design tokens and stylesheets are licensed under the Apache License
2.0; see `LICENSE`. The Recommand name and logos, including `logo/` and the
components in `src/logo/`, are trademarks of Recommand and are not covered by
an open licence. Schibsted Grotesk and Geist Mono are licensed under the SIL
Open Font License 1.1; see `fonts/OFL-*.txt`. `NOTICE` sets out these
exceptions.
