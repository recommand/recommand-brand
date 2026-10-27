/**
 * Generates css/theme.css and src/tokens.generated.ts from tokens/tokens.json.
 *
 *   bun run build:tokens          write the files
 *   bun run build:tokens --check  fail when the committed files are out of date
 *
 * tokens.json uses the same names and values as the design file. Colour
 * roles have a light value (`--color-ink`) and, where dark mode differs, a
 * `-dark` twin (`--color-ink-dark`). This script turns those into:
 *
 * - shadcn's variable vocabulary (`--background`, `--foreground`, `--muted`,
 *   ...) for light and dark, so shadcn components work unchanged;
 * - Recommand roles that shadcn has no name for (`--success-soft`,
 *   `--warning-text`, `--signal`, ...), with the same light/dark switch;
 * - Tailwind v4 theme variables for the colour ladders, type roles, named
 *   spacing, tracking, radii and fonts.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type TokenType =
  | "color"
  | "fontFamily"
  | "fontWeight"
  | "fontSize"
  | "lineHeight"
  | "letterSpacing"
  | "spacing"
  | "radius";

interface Token {
  name: string;
  type: TokenType;
  value: string;
  description?: string;
}

const root = join(import.meta.dir, "..");
const source = JSON.parse(readFileSync(join(root, "tokens/tokens.json"), "utf8")) as {
  tokens: Token[];
};
const tokens = new Map(source.tokens.map((t) => [t.name, t]));

function resolve(name: string, seen: string[] = []): string {
  const token = tokens.get(name);
  if (!token) throw new Error(`Unknown token ${name}${seen.length ? ` (via ${seen.join(" -> ")})` : ""}`);
  const alias = /^var\((--[\w-]+)\)$/.exec(token.value.trim());
  if (!alias) return token.value;
  if (seen.includes(name)) throw new Error(`Alias cycle: ${[...seen, name].join(" -> ")}`);
  return resolve(alias[1]!, [...seen, name]);
}

const color = (role: string) => `--color-${role}`;
const has = (name: string) => tokens.has(name);

/** Light and dark source token for a theme variable. Dark falls back to light. */
function pair(lightRole: string, darkRole?: string): [string, string] {
  const light = color(lightRole);
  const dark = darkRole ? color(darkRole) : has(`${light}-dark`) ? `${light}-dark` : light;
  return [light, dark];
}

/**
 * shadcn variables. shadcn's `muted` is a quiet surface; Recommand calls it
 * `surface`. Every other colour name is the same on both sides.
 */
const SHADCN: Record<string, [string, string]> = {
  background: pair("background"),
  foreground: pair("ink"),
  // Cards keep the page ground in dark mode and are told apart by a line.
  card: pair("card", "background-dark"),
  "card-foreground": pair("ink"),
  popover: pair("popover"),
  "popover-foreground": pair("ink"),
  primary: pair("primary"),
  "primary-foreground": pair("on-primary"),
  // Dark hover is translucent; a filled secondary button or badge needs an opaque step.
  secondary: pair("hover", "neutral-800"),
  "secondary-foreground": pair("ink"),
  muted: pair("surface"),
  "muted-foreground": pair("muted-foreground"),
  // The menu highlight marks the keyboard selection, so in dark mode it takes the
  // active step (white 8%); the translucent hover step is too faint on a popover.
  accent: pair("hover", "active-dark"),
  "accent-foreground": pair("ink"),
  destructive: pair("destructive"),
  border: pair("line"),
  input: pair("line-strong"),
  ring: pair("ring"),
  "chart-1": pair("chart-1"),
  "chart-2": pair("chart-2"),
  "chart-3": pair("chart-3"),
  "chart-4": pair("chart-4"),
  "chart-5": pair("chart-5"),
  sidebar: pair("sidebar"),
  "sidebar-foreground": pair("sidebar-text"),
  "sidebar-primary": pair("evergreen-100"),
  "sidebar-primary-foreground": pair("evergreen-950"),
  "sidebar-accent": pair("sidebar-active"),
  "sidebar-accent-foreground": pair("white"),
  "sidebar-border": pair("sidebar-line"),
  "sidebar-ring": pair("sidebar-ring"),
};

/** Recommand roles without a shadcn name. Exposed under their own name. */
const EXTRA_ROLES = [
  "surface",
  "hover",
  "active",
  "line",
  "line-strong",
  "line-tint",
  "line-tint-strong",
  "ink",
  "body",
  "link",
  "code",
  "status-normal",
  "signal",
  "success",
  "success-soft",
  "warning",
  "warning-text",
  "warning-soft",
  "warning-line",
  "destructive-soft",
  "brand-plate",
  "scrim",
  "sidebar-text",
  "sidebar-label",
  "sidebar-disabled",
  "sidebar-active",
  "sidebar-line",
  "sidebar-line-strong",
  "shadow-near",
  "shadow-far",
  "shadow-ring",
  "shadow-overlay",
  "shadow-modal-near",
  "shadow-modal-far",
  "label-green",
  "label-teal",
  "label-blue",
  "label-purple",
  "label-rose",
  "label-neutral",
  "placeholder",
  "disabled",
  "success-line",
];

/** Other names in common use for a role. Exposed as theme variables, not tokens. */
const ALIASES: Record<string, string> = {
  // shadcn components written for a warning colour use this name.
  "warning-foreground": "warning-text",
  // Generic names a brand-neutral UI kit reads (its theme contract).
  overlay: "scrim",
  "sidebar-muted-foreground": "sidebar-label",
  "sidebar-border-strong": "sidebar-line-strong",
  "status-positive": "signal",
  "status-attention": "warning",
  "info-soft": "active",
};

/** Colour ladders: everything named `--color-<family>-<step>` plus white. */
const LADDER = source.tokens
  .filter((t) => t.type === "color" && ((/^--color-[a-z]+-\d+$/.test(t.name) && !t.name.startsWith("--color-chart-")) || t.name === "--color-white"))
  .map((t) => t.name);

const SEMANTIC: Record<string, [string, string]> = { ...SHADCN };
for (const role of EXTRA_ROLES) {
  if (role in SEMANTIC) throw new Error(`Role ${role} collides with a shadcn variable`);
  SEMANTIC[role] = pair(role);
}
for (const [alias, role] of Object.entries(ALIASES)) {
  if (alias in SEMANTIC) throw new Error(`Alias ${alias} collides with a role`);
  SEMANTIC[alias] = pair(role);
}
// The info notice border: evergreen 100 on light grounds, the strong dark line on dark ones.
SEMANTIC["info-line"] = pair("evergreen-100", "line-strong-dark");
for (const [light, dark] of Object.values(SEMANTIC)) {
  resolve(light);
  resolve(dark);
}

/** Every colour token must end up somewhere, so a new token is never silently dropped. */
const placed = new Set<string>(LADDER);
for (const [light, dark] of Object.values(SEMANTIC)) {
  placed.add(light);
  placed.add(dark);
  placed.add(`${light}-dark`);
}
const unplaced = source.tokens.filter((t) => t.type === "color" && !placed.has(t.name)).map((t) => t.name);
if (unplaced.length) {
  throw new Error(`Colour tokens not mapped to the theme: ${unplaced.join(", ")}. Add them to SHADCN or EXTRA_ROLES.`);
}

/* ---------- type, spacing, radius, tracking, fonts ---------- */

const byType = (type: TokenType) => source.tokens.filter((t) => t.type === type);

/**
 * Weight, tracking and case per type role. Size and line height come from
 * tokens.json; these come from the type specification and are checked below
 * so every role has exactly one entry.
 */
type Weight = 400 | 500 | 600;

/** Label weight of every button: product and web, large and small. */
const BUTTON_WEIGHT: Weight = 600;

const ROLE_STYLE: Record<string, { weight: Weight; tracking?: string; mono?: true; uppercase?: true }> = {
  "app-page-title": { weight: 600, tracking: "--tracking-heading" },
  "app-kpi": { weight: 600, tracking: "--tracking-kpi" },
  "app-kpi-hero": { weight: 600, tracking: "--tracking-kpi" },
  "app-panel-title": { weight: 600, tracking: "--tracking-heading" },
  "app-amount": { weight: 600, tracking: "--tracking-heading" },
  "app-section-title": { weight: 600 },
  "app-body": { weight: 400 },
  "app-button": { weight: BUTTON_WEIGHT },
  "app-button-sm": { weight: BUTTON_WEIGHT },
  "app-nav": { weight: 500 },
  "app-small": { weight: 400 },
  "app-caption": { weight: 400 },
  "app-badge": { weight: 500 },
  "app-eyebrow": { weight: 600, tracking: "--tracking-eyebrow", uppercase: true },
  "app-table-head": { weight: 600, tracking: "--tracking-table-head", uppercase: true },
  "app-micro": { weight: 400 },
  "web-display": { weight: 600, tracking: "--tracking-display" },
  "web-h1": { weight: 600, tracking: "--tracking-tight" },
  "web-h2": { weight: 600, tracking: "--tracking-heading" },
  "web-h3": { weight: 600, tracking: "--tracking-snug" },
  "web-h4": { weight: 600 },
  "web-lede": { weight: 400 },
  "web-intro": { weight: 400 },
  "web-body": { weight: 400 },
  "web-reading": { weight: 400 },
  "web-label": { weight: 500 },
  "web-button": { weight: BUTTON_WEIGHT },
  "web-button-lg": { weight: BUTTON_WEIGHT },
  "web-caption": { weight: 400 },
  "web-eyebrow": { weight: 600, tracking: "--tracking-eyebrow", uppercase: true },
  "mono-code": { weight: 400, mono: true },
  "mono-data": { weight: 400, mono: true },
  "mono-data-sm": { weight: 400, mono: true },
  "mono-pill": { weight: 600, tracking: "--tracking-pill", mono: true, uppercase: true },
  "deck-display": { weight: 600, tracking: "--tracking-display" },
  "deck-eyebrow": { weight: 600, tracking: "--tracking-eyebrow", uppercase: true },
  "deck-h1": { weight: 600, tracking: "--tracking-tight" },
  "deck-body": { weight: 400 },
  "social-display": { weight: 600, tracking: "--tracking-display" },
  "social-eyebrow": { weight: 600, tracking: "--tracking-eyebrow", uppercase: true },
  "social-body": { weight: 400 },
};

/** Type roles: `--text-<role>` with a matching `--leading-<role>`. */
const typeRoles = byType("fontSize")
  .map((t) => t.name.slice("--text-".length))
  .filter((role) => !/^\d+$/.test(role))
  .map((role) => {
    const style = ROLE_STYLE[role];
    if (!style) throw new Error(`Type role ${role} has no entry in ROLE_STYLE`);
    return {
      role,
      size: resolve(`--text-${role}`),
      leading: resolve(`--leading-${role}`),
      weight: style.weight,
      tracking: style.tracking ? resolve(style.tracking) : "0em",
      family: style.mono ? resolve("--font-mono") : resolve("--font-sans"),
      uppercase: style.uppercase === true,
    };
  });
for (const role of Object.keys(ROLE_STYLE)) {
  if (!typeRoles.some((r) => r.role === role)) throw new Error(`ROLE_STYLE has ${role}, which is not in tokens.json`);
}

/** Primitive steps (`--text-14`, `--leading-20`, `--spacing-12`). Plain variables, no utilities. */
const primitiveSizes = byType("fontSize").filter((t) => /^--text-\d+$/.test(t.name));
const primitiveLeading = byType("lineHeight").filter((t) => /^--leading-\d+$/.test(t.name));
const primitiveSpacing = byType("spacing").filter((t) => /^--spacing-\d+$/.test(t.name));
const namedSpacing = byType("spacing").filter((t) => !/^--spacing-\d+$/.test(t.name));

/**
 * Radii, mapped onto Tailwind's rounded-* steps the way shadcn/ui uses them:
 * controls are rounded-lg and rounded-md, small parts rounded-sm and
 * containers rounded-xl and up. So rounded-lg is the control radius (8px) and
 * the container radius (the `lg` token, 12px) is rounded-xl. Every step is
 * capped at 12px, so no utility can produce a pill; rounded-full stays for
 * avatars, switches, radios and scrollbar thumbs.
 */
const RADIUS: Record<string, string> = {
  "--radius-data": resolve("--radius-data"),
  "--radius-xs": resolve("--radius-sm"),
  "--radius-sm": resolve("--radius-sm"),
  "--radius-md": resolve("--radius-md"),
  "--radius-lg": resolve("--radius-md"),
  "--radius-xl": resolve("--radius-lg"),
  "--radius-2xl": resolve("--radius-lg"),
  "--radius-3xl": resolve("--radius-lg"),
  "--radius-4xl": resolve("--radius-lg"),
};

/**
 * Shadows, built from the shadow colours. Tailwind's own steps are remapped so
 * shadcn/ui components get the brand shadows without changes.
 */
const MENU = "0 1px 2px var(--shadow-near), 0 8px 24px var(--shadow-far)";
const FLOATING = "0 0 0 1px var(--shadow-ring), 0 18px 48px var(--shadow-overlay)";
const MODAL = "0 2px 6px var(--shadow-modal-near), 0 24px 64px var(--shadow-modal-far)";
const SHADOWS: Record<string, string> = {
  "--shadow-menu": MENU,
  "--shadow-floating": FLOATING,
  "--shadow-modal": MODAL,
  "--shadow-product": "0 12px 32px var(--shadow-overlay)",
  "--shadow-2xs": "0 1px 2px var(--shadow-near)",
  "--shadow-xs": "0 1px 2px var(--shadow-near)",
  "--shadow-sm": "0 1px 2px var(--shadow-near)",
  "--shadow-md": MENU,
  "--shadow-lg": FLOATING,
  "--shadow-xl": FLOATING,
  "--shadow-2xl": MODAL,
};

const FONT_STACK: Record<string, string> = {
  "--font-sans": `"Schibsted Grotesk", ui-sans-serif, system-ui, sans-serif`,
  "--font-mono": `"Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace`,
};
for (const name of Object.keys(FONT_STACK)) {
  const family = resolve(name).replace(/"/g, "");
  if (!FONT_STACK[name]!.includes(family)) throw new Error(`${name} in tokens.json is ${family}; update FONT_STACK`);
}

/**
 * Fixed dark values as their own utilities (`text-body-dark`,
 * `border-line-strong-dark`), for deep and ink parts of a light page such as
 * a site band, a footer or a code card. They do not switch with the mode.
 */
const SEMANTIC_DARK = Object.entries(SEMANTIC).filter(([, [light, dark]]) => light !== dark);
const FIXED_DARK: [string, string][] = SEMANTIC_DARK.map(([name, [, dark]]) => [`--color-${name}-dark`, resolve(dark)]);

/**
 * Sidebar themes. A product may let its customers choose the colour of the
 * sidebar; a theme sets only the sidebar variables, never the work area. On
 * the green grounds the sidebar uses frost text; on ink and neutral it uses
 * the neutral ladder. Selected with `data-sidebar-theme` on any ancestor.
 */
type SidebarVars = Record<string, string>;
const SIDEBAR_FROST: SidebarVars = {
  sidebar: "--color-evergreen-950",
  "sidebar-foreground": "--color-sidebar-text",
  "sidebar-primary": "--color-evergreen-100",
  "sidebar-primary-foreground": "--color-evergreen-950",
  "sidebar-accent": "--color-sidebar-active",
  "sidebar-accent-foreground": "--color-white",
  "sidebar-border": "--color-sidebar-line",
  "sidebar-ring": "--color-sidebar-ring",
  "sidebar-text": "--color-sidebar-text",
  "sidebar-label": "--color-sidebar-label",
  "sidebar-disabled": "--color-sidebar-disabled",
  "sidebar-active": "--color-sidebar-active",
  "sidebar-line": "--color-sidebar-line",
  "sidebar-line-strong": "--color-sidebar-line-strong",
};
const SIDEBAR_NEUTRAL_DARK: SidebarVars = {
  ...SIDEBAR_FROST,
  "sidebar-foreground": "--color-neutral-300",
  "sidebar-primary": "--color-neutral-100",
  "sidebar-primary-foreground": "--color-neutral-900",
  "sidebar-text": "--color-neutral-300",
  "sidebar-label": "--color-neutral-500",
  "sidebar-disabled": "--color-neutral-600",
};
const SIDEBAR_THEMES: [string, SidebarVars][] = [
  [`[data-sidebar-theme="deep"]`, SIDEBAR_FROST],
  [`[data-sidebar-theme="evergreen"]`, { ...SIDEBAR_FROST, sidebar: "--color-evergreen-900", "sidebar-primary-foreground": "--color-evergreen-900" }],
  [`[data-sidebar-theme="ink"]`, { ...SIDEBAR_NEUTRAL_DARK, sidebar: "--color-neutral-900" }],
  [
    `[data-sidebar-theme="neutral"]`,
    {
      sidebar: "--color-surface",
      "sidebar-foreground": "--color-body",
      "sidebar-primary": "--color-primary",
      "sidebar-primary-foreground": "--color-on-primary",
      "sidebar-accent": "--color-background",
      "sidebar-accent-foreground": "--color-ink",
      "sidebar-border": "--color-line",
      "sidebar-ring": "--color-ring",
      "sidebar-text": "--color-body",
      "sidebar-label": "--color-muted-foreground",
      "sidebar-disabled": "--color-disabled",
      "sidebar-active": "--color-background",
      "sidebar-line": "--color-line",
      "sidebar-line-strong": "--color-line-strong",
    },
  ],
  // The neutral theme is the light default; in dark mode it becomes graphite.
  [
    `.dark [data-sidebar-theme="neutral"],\n[data-theme="dark"] [data-sidebar-theme="neutral"],\n[data-sidebar-theme="neutral"]:where(.dark, [data-theme="dark"])`,
    { ...SIDEBAR_NEUTRAL_DARK, sidebar: "--color-graphite-850" },
  ],
];
for (const [, vars] of SIDEBAR_THEMES) {
  for (const [name, token] of Object.entries(vars)) {
    if (!(name in SEMANTIC)) throw new Error(`Sidebar theme sets ${name}, which is not a theme variable`);
    resolve(token);
  }
}

/** A type role re-exposed under a generic name. */
function contractType(name: string, role: string): string {
  const r = typeRoles.find((t) => t.role === role);
  if (!r) throw new Error(`Unknown type role ${role}`);
  return [
    `  --text-${name}: ${r.size};`,
    `  --text-${name}--line-height: ${r.leading};`,
    `  --text-${name}--font-weight: ${r.weight};`,
    ...(r.tracking !== "0em" ? [`  --text-${name}--letter-spacing: ${r.tracking};`] : []),
  ].join("\n");
}

/* ---------- css/theme.css ---------- */

const lines = (entries: [string, string][], indent = "  ") =>
  entries.map(([k, v]) => `${indent}${k}: ${v};`).join("\n");

const css = `/*
 * Recommand theme for Tailwind CSS v4 and shadcn/ui.
 * Generated from tokens/tokens.json by scripts/build-tokens.ts. Do not edit.
 *
 * Usage: @import "tailwindcss"; @import "@recommand/brand/theme.css";
 * Dark mode: add class="dark" or data-theme="dark" to an ancestor.
 */

@custom-variant dark (&:where(.dark, .dark *, [data-theme="dark"], [data-theme="dark"] *));

:root {
${lines(Object.entries(SEMANTIC).map(([name, [light]]) => [`--${name}`, resolve(light)]))}

  /* shadcn/ui's base radius: controls. */
  --radius: ${resolve("--radius-md")};
  /* Table heads are set in capitals. */
  --table-head-transform: uppercase;

  /* Primitive steps, for custom CSS. Utilities use the roles below. */
${lines(primitiveSizes.map((t) => [t.name, resolve(t.name)]))}
${lines(primitiveLeading.map((t) => [t.name, resolve(t.name)]))}
${lines(primitiveSpacing.map((t) => [t.name, resolve(t.name)]))}
}

.dark,
[data-theme="dark"] {
${lines(
  Object.entries(SEMANTIC)
    .filter(([, [light, dark]]) => light !== dark)
    .map(([name, [, dark]]) => [`--${name}`, resolve(dark)]),
)}
  color-scheme: dark;
}

@theme inline {
${lines(Object.keys(SEMANTIC).map((name) => [`--color-${name}`, `var(--${name})`]))}

${lines(Object.entries(SHADOWS))}
}

${SIDEBAR_THEMES.map(
  ([selector, vars]) =>
    `${selector} {\n${lines(
      [
        ...Object.entries(vars),
        // The contract names of two sidebar roles, so a UI kit follows the theme too.
        ["sidebar-muted-foreground", vars["sidebar-label"]] as [string, string],
        ["sidebar-border-strong", vars["sidebar-line-strong"]] as [string, string],
      ].map(([name, token]) => [
        `--${name}`,
        resolve(token),
      ]),
    )}\n}`,
).join("\n\n")}

@theme {
${lines(LADDER.map((n) => [n, resolve(n)]))}

  /* Dark values that do not switch with the mode, for dark bands on light pages. */
${lines(FIXED_DARK)}

${lines(Object.entries(FONT_STACK))}
${lines(byType("fontWeight").map((t) => [t.name, resolve(t.name)]))}

${typeRoles
  .map((r) =>
    [
      `  --text-${r.role}: ${r.size};`,
      `  --text-${r.role}--line-height: ${r.leading};`,
      `  --text-${r.role}--font-weight: ${r.weight};`,
      ...(r.tracking !== "0em" ? [`  --text-${r.role}--letter-spacing: ${r.tracking};`] : []),
    ].join("\n"),
  )
  .join("\n")}

${lines(byType("letterSpacing").map((t) => [t.name, resolve(t.name)]))}

  /* Generic names a brand-neutral UI kit reads (its theme contract). */
  --font-weight-button: ${BUTTON_WEIGHT};
  --font-weight-title: 600;
${contractType("button-sm", "app-button-sm")}
${contractType("micro", "app-micro")}
${contractType("table-head", "app-table-head")}
${contractType("page-title", "app-page-title")}
${contractType("kpi", "app-kpi")}

${lines(namedSpacing.map((t) => [t.name, resolve(t.name)]))}

${lines(Object.entries(RADIUS))}
  --radius-full: 9999px;
}

/* Defaults shadcn/ui expects. Without them, bare borders take the text colour. */
@layer base {
  *,
  ::before,
  ::after {
    border-color: var(--border);
    outline-color: var(--ring);
  }
  /* Focus is a solid 2px ring, never a border colour change. */
  :focus-visible {
    outline: 2px solid var(--ring);
    outline-offset: 2px;
  }
  body {
    background-color: var(--background);
    color: var(--foreground);
  }
  h1,
  h2,
  h3,
  h4,
  h5,
  h6 {
    font-weight: 600;
  }
  code,
  kbd,
  samp,
  pre {
    font-family: var(--font-mono);
  }
  ::placeholder {
    color: var(--placeholder);
  }
}
`;

/* ---------- src/tokens.generated.ts ---------- */

const hexOf = (name: string) => resolve(name).toUpperCase();

/**
 * Translucent sidebar roles flattened onto deep, for email and PDF, where
 * transparency is not blended.
 */
function flatten(fg: string, bg: string): string {
  const ch = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const alpha = fg.length === 9 ? ch(fg, 3) / 255 : 1;
  const mix = [0, 1, 2].map((i) => Math.round(ch(fg, i) * alpha + ch(bg, i) * (1 - alpha)));
  return `#${mix.map((n) => n.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}
const ON_DEEP_ROLES = ["sidebar-text", "sidebar-label", "sidebar-disabled", "sidebar-line-strong", "sidebar-line", "sidebar-active"];
const onDeep = Object.fromEntries(ON_DEEP_ROLES.map((role) => [role, flatten(hexOf(color(role)), hexOf("--color-sidebar"))]));
const theme = (mode: 0 | 1) =>
  Object.fromEntries(Object.entries(SEMANTIC).map(([name, p]) => [name, hexOf(p[mode])]));

const ts = `// Generated from tokens/tokens.json by scripts/build-tokens.ts. Do not edit.

/** Every token as it appears in tokens.json (and in the design file). */
export const TOKENS = ${JSON.stringify(source.tokens, null, 2)} as const;

/** Colour ladders, resolved to hex. Keys without the --color- prefix. */
export const PALETTE = ${JSON.stringify(Object.fromEntries(LADDER.map((n) => [n.slice(8), hexOf(n)])), null, 2)} as const;

/** Theme roles resolved to hex per mode, for PDF, email and image rendering. */
export const THEME = {
  light: ${JSON.stringify(theme(0), null, 2).replace(/\n/g, "\n  ")},
  dark: ${JSON.stringify(theme(1), null, 2).replace(/\n/g, "\n  ")},
} as const;

/** Translucent sidebar roles flattened onto deep (#082A1F), for email and PDF. */
export const ON_DEEP = ${JSON.stringify(onDeep, null, 2)} as const;

/** Type roles: family, size, line height, weight, tracking and case. */
export const TYPE = ${JSON.stringify(
  Object.fromEntries(
    typeRoles.map((r) => [
      r.role,
      { fontFamily: r.family, size: r.size, lineHeight: r.leading, fontWeight: r.weight, letterSpacing: r.tracking, uppercase: r.uppercase },
    ]),
  ),
  null,
  2,
)} as const;
`;

/* ---------- DESIGN.md front matter (google-labs-code/design.md format) ---------- */

const q = (v: string | number) => (typeof v === "number" ? String(v) : JSON.stringify(v));

/** Component tokens: the recurring pieces, in light mode. Values reference the groups above. */
const COMPONENTS: Record<string, Record<string, string>> = {
  "button-primary": { backgroundColor: "{colors.primary}", textColor: "{colors.primary-foreground}", typography: "{typography.app-button}", rounded: "{rounded.md}", height: "{spacing.control}", padding: "0px 16px" },
  "button-secondary": { backgroundColor: "{colors.background}", textColor: "{colors.foreground}", borderColor: "{colors.input}", typography: "{typography.app-button}", rounded: "{rounded.md}", height: "{spacing.control}", padding: "0px 16px" },
  "button-destructive": { backgroundColor: "{colors.background}", textColor: "{colors.destructive}", borderColor: "{colors.destructive-soft}", typography: "{typography.app-button}", rounded: "{rounded.md}", height: "{spacing.control}", padding: "0px 16px" },
  "button-small-primary": { backgroundColor: "{colors.primary}", textColor: "{colors.primary-foreground}", typography: "{typography.app-button-sm}", rounded: "{rounded.md}", height: "{spacing.control-sm}", padding: "0px 12px" },
  "button-small-secondary": { backgroundColor: "{colors.background}", textColor: "{colors.foreground}", borderColor: "{colors.input}", typography: "{typography.app-button-sm}", rounded: "{rounded.md}", height: "{spacing.control-sm}", padding: "0px 12px" },
  "button-small-destructive": { backgroundColor: "{colors.background}", textColor: "{colors.destructive}", borderColor: "{colors.destructive-soft}", typography: "{typography.app-button-sm}", rounded: "{rounded.md}", height: "{spacing.control-sm}", padding: "0px 12px" },
  "button-web": { backgroundColor: "{colors.primary}", textColor: "{colors.primary-foreground}", typography: "{typography.web-button}", rounded: "{rounded.md}", height: "{spacing.control-web}", padding: "0px 16px" },
  "button-web-secondary": { backgroundColor: "{colors.background}", textColor: "{colors.foreground}", borderColor: "{colors.input}", typography: "{typography.web-button}", rounded: "{rounded.md}", height: "{spacing.control-web}", padding: "0px 16px" },
  "button-web-lg": { backgroundColor: "{colors.primary}", textColor: "{colors.primary-foreground}", typography: "{typography.web-button-lg}", rounded: "{rounded.md}", height: "{spacing.control-web-lg}", padding: "0px 24px" },
  "button-web-lg-secondary": { backgroundColor: "{colors.background}", textColor: "{colors.foreground}", borderColor: "{colors.input}", typography: "{typography.web-button-lg}", rounded: "{rounded.md}", height: "{spacing.control-web-lg}", padding: "0px 24px" },
  input: { backgroundColor: "{colors.background}", textColor: "{colors.foreground}", borderColor: "{colors.input}", typography: "{typography.app-body}", rounded: "{rounded.md}", height: "{spacing.control}", padding: "0px 12px" },
  "input-invalid": { backgroundColor: "{colors.background}", textColor: "{colors.foreground}", borderColor: "{colors.warning}", typography: "{typography.app-body}", rounded: "{rounded.md}", height: "{spacing.control}", padding: "0px 12px" },
  "input-large": { backgroundColor: "{colors.background}", textColor: "{colors.foreground}", borderColor: "{colors.input}", typography: "{typography.app-body}", rounded: "{rounded.md}", height: "{spacing.control-lg}", padding: "0px 12px" },
  card: { backgroundColor: "{colors.card}", textColor: "{colors.foreground}", borderColor: "{colors.border}", rounded: "{rounded.lg}", padding: "{spacing.card}" },
  "card-selectable-selected": { backgroundColor: "{colors.active}", textColor: "{colors.foreground}", borderColor: "{colors.primary}", rounded: "{rounded.lg}", padding: "{spacing.card}" },
  popover: { backgroundColor: "{colors.popover}", textColor: "{colors.foreground}", rounded: "{rounded.lg}", padding: "4px" },
  tooltip: { backgroundColor: "{colors.foreground}", textColor: "{colors.background}", typography: "{typography.app-caption}", rounded: "{rounded.md}", padding: "4px 8px" },
  "menu-item": { textColor: "{colors.foreground}", typography: "{typography.app-body}", rounded: "{rounded.md}", padding: "8px 12px" },
  "segmented-control": { backgroundColor: "{colors.muted}", rounded: "{rounded.md}", height: "{spacing.control}", padding: "2px" },
  "segmented-control-active": { backgroundColor: "{colors.background}", textColor: "{colors.foreground}", borderColor: "{colors.border}", typography: "{typography.app-small}", rounded: "6px", height: "{spacing.control-sm}" },
  drawer: { backgroundColor: "{colors.background}", textColor: "{colors.foreground}", width: "{spacing.drawer}", padding: "20px 24px" },
  "drawer-head": { backgroundColor: "{colors.background}", textColor: "{colors.foreground}", typography: "{typography.app-panel-title}", borderColor: "{colors.border}", height: "{spacing.drawer-head}", padding: "0px 24px" },
  badge: { backgroundColor: "{colors.secondary}", textColor: "{colors.foreground}", typography: "{typography.app-badge}", rounded: "{rounded.sm}", padding: "2px 8px" },
  "badge-outline": { textColor: "{colors.muted-foreground}", borderColor: "{colors.border}", typography: "{typography.app-table-head}", rounded: "{rounded.sm}", padding: "2px 4px" },
  "badge-counter": { backgroundColor: "{colors.secondary}", textColor: "{colors.foreground}", typography: "{typography.app-micro}", rounded: "{rounded.sm}", padding: "2px 6px" },
  "badge-counter-action": { backgroundColor: "{colors.warning}", textColor: "{colors.foreground}", typography: "{typography.app-micro}", rounded: "{rounded.sm}", padding: "2px 6px" },
  "badge-counter-sidebar": { backgroundColor: "{colors.sidebar-line-strong}", textColor: "{colors.white}", typography: "{typography.app-micro}", rounded: "{rounded.sm}", padding: "2px 6px" },
  "method-pill": { backgroundColor: "{colors.evergreen-100}", textColor: "{colors.evergreen-950}", typography: "{typography.mono-pill}", rounded: "{rounded.sm}", height: "18px", padding: "1px 6px" },
  "method-pill-dark": { backgroundColor: "#DDEFE524", textColor: "{colors.evergreen-100}", typography: "{typography.mono-pill}", rounded: "{rounded.sm}", height: "18px", padding: "1px 6px" },
  "table-head": { backgroundColor: "{colors.background}", textColor: "{colors.muted-foreground}", borderColor: "{colors.border}", typography: "{typography.app-table-head}", height: "{spacing.table-head}" },
  "table-row": { backgroundColor: "{colors.background}", textColor: "{colors.foreground}", borderColor: "{colors.border}", typography: "{typography.app-body}", height: "{spacing.table-row}" },
  "table-row-selected": { backgroundColor: "{colors.active}", textColor: "{colors.foreground}", height: "{spacing.table-row}" },
  sidebar: { backgroundColor: "{colors.sidebar}", textColor: "{colors.sidebar-foreground}", typography: "{typography.app-body}", width: "{spacing.sidebar}" },
  "sidebar-item": { textColor: "{colors.sidebar-foreground}", typography: "{typography.app-body}", rounded: "{rounded.md}", height: "{spacing.control}", padding: "8px 12px" },
  "sidebar-item-active": { backgroundColor: "{colors.sidebar-accent}", textColor: "{colors.sidebar-accent-foreground}", typography: "{typography.app-nav}", rounded: "{rounded.md}", height: "{spacing.control}" },
  "top-bar": { backgroundColor: "{colors.background}", textColor: "{colors.foreground}", height: "{spacing.topbar}" },
  tabs: { textColor: "{colors.muted-foreground}", typography: "{typography.app-body}", height: "{spacing.tabs}" },
  "tab-active": { textColor: "{colors.foreground}", borderColor: "{colors.primary}", typography: "{typography.app-nav}", height: "{spacing.tabs}" },
  "status-pixel": { backgroundColor: "{colors.status-normal}", rounded: "{rounded.none}", size: "9px" },
  "warning-callout": { backgroundColor: "{colors.warning-soft}", textColor: "{colors.body}", borderColor: "{colors.warning-line}", typography: "{typography.app-small}", rounded: "{rounded.lg}", padding: "16px" },
  "info-callout": { backgroundColor: "{colors.active}", textColor: "{colors.body}", borderColor: "{colors.evergreen-100}", typography: "{typography.app-small}", rounded: "{rounded.lg}", padding: "16px" },
  "code-block": { backgroundColor: "{colors.code}", textColor: "{colors.evergreen-100}", typography: "{typography.mono-code}", rounded: "{rounded.lg}", padding: "20px" },
  "payload-snippet": { backgroundColor: "{colors.muted}", textColor: "{colors.body}", typography: "{typography.mono-data-sm}", rounded: "{rounded.md}", padding: "16px" },
  link: { textColor: "{colors.link}" },
};

const frontMatter = [
  "---",
  `version: "alpha"`,
  `name: "Recommand"`,
  `description: ${q("B2B transactions that run themselves. Calm, exact and quietly confident: white work areas, evergreen for action and identity, deep green brand plates, ink for the machine layer, and mint and amber only as signals.")}`,
  "colors:",
  ...Object.entries(SEMANTIC).map(([name, [light]]) => `  ${name}: ${q(resolve(light))}`),
  ...SEMANTIC_DARK.map(([name, [, dark]]) => `  ${name}-dark: ${q(resolve(dark))}`),
  ...LADDER.map((n) => `  ${n.slice("--color-".length)}: ${q(resolve(n))}`),
  "typography:",
  ...typeRoles.flatMap((r) => [
    `  ${r.role}:`,
    `    fontFamily: ${q(r.family)}`,
    `    fontSize: ${r.size}`,
    `    fontWeight: ${r.weight}`,
    `    lineHeight: ${r.leading}`,
    `    letterSpacing: ${r.tracking}`,
  ]),
  "rounded:",
  `  none: 0px`,
  `  sm: ${resolve("--radius-sm")}`,
  `  md: ${resolve("--radius-md")}`,
  `  lg: ${resolve("--radius-lg")}`,
  `  full: 9999px`,
  "spacing:",
  ...primitiveSpacing.map((t) => `  "${t.name.slice("--spacing-".length)}": ${resolve(t.name)}`),
  ...namedSpacing.map((t) => `  ${t.name.slice("--spacing-".length)}: ${resolve(t.name)}`),
  "components:",
  ...Object.entries(COMPONENTS).flatMap(([name, props]) => [
    `  ${name}:`,
    ...Object.entries(props).map(([k, v]) => `    ${k}: ${q(v)}`),
  ]),
  "---",
].join("\n");

// Every reference in the components must point at a defined token.
const defined = new Set(
  frontMatter
    .split("\n")
    .reduce<{ group: string; keys: string[] }>(
      (acc, line) => {
        const top = /^(\w+):\s*$/.exec(line);
        if (top) return { group: top[1]!, keys: acc.keys };
        const key = /^  ([\w-]+):/.exec(line);
        if (key) acc.keys.push(`${acc.group}.${key[1]}`);
        return acc;
      },
      { group: "", keys: [] },
    ).keys,
);
for (const props of Object.values(COMPONENTS)) {
  for (const v of Object.values(props)) {
    const ref = /^\{(.+)\}$/.exec(v)?.[1];
    if (ref && !defined.has(ref)) throw new Error(`DESIGN.md component reference {${ref}} is not defined`);
  }
}

const designPath = join(root, "DESIGN.md");
const designBody = readFileSync(designPath, "utf8").replace(/^---\n[\s\S]*?\n---\n/, "");
const design = `${frontMatter}\n${designBody.startsWith("\n") ? "" : "\n"}${designBody}`;

const outputs: [string, string][] = [
  [join(root, "css/theme.css"), css],
  [join(root, "src/tokens.generated.ts"), ts],
  [designPath, design],
];

if (process.argv.includes("--check")) {
  const stale = outputs.filter(([path, content]) => {
    try {
      return readFileSync(path, "utf8") !== content;
    } catch {
      return true;
    }
  });
  if (stale.length) {
    console.error(`Out of date: ${stale.map(([p]) => p.slice(root.length + 1)).join(", ")}. Run bun run build:tokens.`);
    process.exit(1);
  }
  console.log("Generated token files are up to date.");
} else {
  for (const [path, content] of outputs) writeFileSync(path, content);
  console.log(`Wrote ${outputs.map(([p]) => p.slice(root.length + 1)).join(", ")}`);
}
