/**
 * Generates src/logo/geometry.generated.ts and the ready-made SVG files in
 * logo/ from the outlined source drawings in logo/source/.
 *
 *   bun run build:logo           write the files
 *   bun run build:logo --check   fail when the committed files are out of date
 *
 * The sources are single-colour drawings. Paths are classified by order: the
 * first seven are the shards of the mark, the eighth is the wordmark, and a
 * product lockup has a ninth path, its label set in Geist Mono. Colours are
 * applied here from the theme tokens, so a palette change only needs a rebuild.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { THEME, PALETTE } from "../src/tokens.generated";

const root = join(import.meta.dir, "..");
const MARK_SHARDS = 7;

type Part = "mark" | "wordmark" | "label";
interface LogoPath {
  d: string;
  transform?: string;
  part: Part;
}
interface Drawing {
  viewBox: string;
  paths: LogoPath[];
}

function read(file: string, withLabel: boolean): Drawing {
  const svg = readFileSync(join(root, "logo/source", file), "utf8");
  const viewBox = /viewBox="([^"]+)"/.exec(svg)?.[1];
  if (!viewBox) throw new Error(`${file}: no viewBox`);
  const paths = [...svg.matchAll(/<path\b([^>]*)\/>/g)].map((m, i) => {
    const attrs = m[1]!;
    const d = /\bd="([^"]+)"/.exec(attrs)?.[1];
    if (!d) throw new Error(`${file}: path ${i} has no d`);
    const transform = /\btransform="([^"]+)"/.exec(attrs)?.[1];
    return {
      d,
      ...(transform ? { transform } : {}),
      part: (i < MARK_SHARDS ? "mark" : i === MARK_SHARDS ? "wordmark" : "label") as Part,
    };
  });
  const expected = MARK_SHARDS + 1 + (withLabel ? 1 : 0);
  if (paths.length !== expected) throw new Error(`${file}: expected ${expected} paths, found ${paths.length}`);
  return { viewBox, paths };
}

const horizontal = read("horizontal.svg", false);
const stacked = read("stacked.svg", false);
const PRODUCTS = ["console", "docs", "platform", "status"] as const;
const products = Object.fromEntries(PRODUCTS.map((p) => [p, read(`${p}.svg`, true)])) as Record<
  (typeof PRODUCTS)[number],
  Drawing
>;

/** The mark on its own, in the shards' own coordinate space. */
const mark: Drawing = {
  viewBox: "-1 -1 145 164",
  paths: horizontal.paths.filter((p) => p.part === "mark").map(({ d, part }) => ({ d, part })),
};

/* ---------- colourways ---------- */

/** Logo and label colour per background. */
const COLOURWAYS = {
  // White or light surfaces.
  evergreen: { logo: THEME.light.primary, label: THEME.light["muted-foreground"] },
  // Every dark ground (deep, evergreen, ink, graphite, photography): white
  // logo, frost label at 60%.
  white: { logo: PALETTE.white, label: THEME.light["sidebar-label"] },
  // Single-colour print.
  ink: { logo: THEME.light.ink, label: THEME.light.ink },
} as const;
type Colourway = keyof typeof COLOURWAYS;

function hexFill(hex: string): string {
  return hex.length === 9 ? `${hex.slice(0, 7)}" fill-opacity="${(parseInt(hex.slice(7), 16) / 255).toFixed(3)}` : hex;
}

function toSvg(drawing: Drawing, colourway: Colourway): string {
  const c = COLOURWAYS[colourway];
  const body = drawing.paths
    .map((p) => {
      const fill = hexFill(p.part === "label" ? c.label : c.logo);
      const transform = p.transform ? ` transform="${p.transform}"` : "";
      return `<path d="${p.d}" fill="${fill}"${transform}/>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${drawing.viewBox}" role="img" aria-label="Recommand">${body}</svg>\n`;
}

const files: [string, string][] = [];
for (const cw of Object.keys(COLOURWAYS) as Colourway[]) {
  files.push([`logo/recommand-${cw}.svg`, toSvg(horizontal, cw)]);
  files.push([`logo/recommand-stacked-${cw}.svg`, toSvg(stacked, cw)]);
  files.push([`logo/recommand-mark-${cw}.svg`, toSvg(mark, cw)]);
  for (const p of PRODUCTS) files.push([`logo/recommand-${p}-${cw}.svg`, toSvg(products[p], cw)]);
}

/* ---------- app icons and favicons ---------- */

/**
 * Tiles: the mark on a square with a 22% radius at every size. The company
 * tile is the app icon and social avatar; each product tile takes the colour
 * of that product's sidebar, so a browser tab matches the screen behind it.
 */
const APP_ICONS = {
  recommand: { tile: THEME.light.primary, mark: PALETTE.white },
  console: { tile: THEME.light.sidebar, mark: PALETTE.white },
  platform: { tile: PALETTE.white, mark: THEME.light.primary, line: THEME.light["line-strong"] },
  docs: { tile: PALETTE["evergreen-100"], mark: THEME.light.primary },
} as const;
type AppIcon = keyof typeof APP_ICONS;
const APP_ICON_SIZES = [16, 32, 180, 192, 512] as const;
const APP_ICON_RADIUS = 0.22;

/** Mark height as a share of the tile. The mark grows optically at small sizes. */
function markShare(size: number): number {
  if (size <= 16) return 0.6875;
  if (size <= 32) return 0.625;
  if (size <= 64) return 0.578;
  return 0.5625;
}

// The mark's drawing area inside its viewBox (which has 1 unit of padding).
const MARK_W = 143;
const MARK_H = 162;

function markGroup(size: number, fill: string): string {
  const k = (size * markShare(size)) / MARK_H;
  const tx = (size - MARK_W * k) / 2;
  const ty = (size - MARK_H * k) / 2;
  const body = mark.paths.map((p) => `<path d="${p.d}"/>`).join("");
  return `<g fill="${fill}" transform="translate(${round(tx)} ${round(ty)}) scale(${round(k, 5)})">${body}</g>`;
}

function round(n: number, digits = 3): number {
  return Number(n.toFixed(digits));
}

function tileSvg(icon: AppIcon, size: number): string {
  const c = APP_ICONS[icon];
  const r = round(size * APP_ICON_RADIUS);
  let edge = "";
  if ("line" in c) {
    // 1px at 128 and below, scaling with the tile above that.
    const w = Math.max(1, size / 128);
    edge = `<rect x="${w / 2}" y="${w / 2}" width="${size - w}" height="${size - w}" rx="${round(r - w / 2)}" fill="none" stroke="${c.line}" stroke-width="${w}"/>`;
  }
  const label = icon === "recommand" ? "Recommand" : `Recommand ${icon[0]!.toUpperCase()}${icon.slice(1)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${label}"><rect width="${size}" height="${size}" rx="${r}" fill="${c.tile}"/>${edge}${markGroup(size, c.mark)}</svg>\n`;
}

for (const icon of Object.keys(APP_ICONS) as AppIcon[]) {
  for (const size of APP_ICON_SIZES) files.push([`logo/icons/${icon}-${size}.svg`, tileSvg(icon, size)]);
}

/** The company favicon: the bare mark, evergreen on light browser chrome and white on dark. */
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${mark.viewBox}" role="img" aria-label="Recommand"><style>path{fill:${THEME.light.primary}}@media (prefers-color-scheme:dark){path{fill:${PALETTE.white}}}</style>${mark.paths
  .map((p) => `<path d="${p.d}"/>`)
  .join("")}</svg>\n`;
files.push(["logo/icons/favicon.svg", favicon]);

const ts = `// Generated from logo/source/*.svg by scripts/build-logo.ts. Do not edit.

export type LogoPart = "mark" | "wordmark" | "label";
export interface LogoPath {
  readonly d: string;
  readonly transform?: string;
  readonly part: LogoPart;
}
export interface LogoDrawing {
  readonly viewBox: string;
  readonly paths: readonly LogoPath[];
}

/** Mark and wordmark side by side. The default lockup. */
export const HORIZONTAL: LogoDrawing = ${JSON.stringify(horizontal)};

/** Mark above the wordmark, for square spaces. */
export const STACKED: LogoDrawing = ${JSON.stringify(stacked)};

/** The mark alone: app icons, favicons, small spaces. */
export const MARK: LogoDrawing = ${JSON.stringify(mark)};

/** Product lockups: the horizontal logo with a Geist Mono label. */
export const PRODUCT_LOCKUPS = ${JSON.stringify(products)} as const satisfies Record<string, LogoDrawing>;

/** Logo and label colour per background. */
export const COLOURWAYS = ${JSON.stringify(COLOURWAYS, null, 2)} as const;

/**
 * App icon and favicon tiles: the mark on a square with a 22% radius. The
 * company tile is the app icon and social avatar; each product tile uses its
 * sidebar colour. Ready-made files: logo/icons/<tile>-<size>.svg and the
 * bare-mark logo/icons/favicon.svg.
 */
export const APP_ICONS = ${JSON.stringify(APP_ICONS, null, 2)} as const;
export const APP_ICON_SIZES = ${JSON.stringify(APP_ICON_SIZES)} as const;
export const APP_ICON_RADIUS = ${APP_ICON_RADIUS};
`;
files.push(["src/logo/geometry.generated.ts", ts]);

if (process.argv.includes("--check")) {
  const stale = files.filter(([path, content]) => {
    try {
      return readFileSync(join(root, path), "utf8") !== content;
    } catch {
      return true;
    }
  });
  if (stale.length) {
    console.error(`Out of date: ${stale.map(([p]) => p).join(", ")}. Run bun run build:logo.`);
    process.exit(1);
  }
  console.log("Generated logo files are up to date.");
} else {
  for (const [path, content] of files) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  console.log(`Wrote ${files.length} files`);
}
