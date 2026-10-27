import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { compile } from "@tailwindcss/node";
import { ON_DEEP, THEME } from "../src/tokens.generated";

const root = join(import.meta.dir, "..");

/** WCAG 2 contrast ratio of two #RRGGBB colours. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe("colour roles", () => {
  test("every role resolves to a hex colour in both modes", () => {
    for (const mode of ["light", "dark"] as const) {
      for (const [name, value] of Object.entries(THEME[mode])) {
        expect(value, `${mode} ${name}`).toMatch(/^#[0-9A-F]{6}([0-9A-F]{2})?$/);
      }
    }
  });

  // Text pairs that must reach WCAG AA (4.5:1) for body text.
  const PAIRS: [string, string][] = [
    ["foreground", "background"],
    ["muted-foreground", "background"],
    ["muted-foreground", "muted"],
    ["placeholder", "background"],
    ["body", "background"],
    ["primary-foreground", "primary"],
    ["link", "background"],
    ["warning-text", "warning-soft"],
    ["body", "warning-soft"],
    ["success", "success-soft"],
  ];
  for (const mode of ["light", "dark"] as const) {
    for (const [fg, bg] of PAIRS) {
      test(`${mode}: ${fg} on ${bg} reaches 4.5:1`, () => {
        const t = THEME[mode] as Record<string, string>;
        expect(contrast(t[fg]!, t[bg]!)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});

describe("flattened colours", () => {
  test("translucent sidebar roles are opaque on deep", () => {
    for (const value of Object.values(ON_DEEP)) expect(value).toMatch(/^#[0-9A-F]{6}$/);
    expect(ON_DEEP["sidebar-label"]).toBe("#88A096");
  });
});

describe("generic theme contract", () => {
  const css = readFileSync(join(root, "css/theme.css"), "utf-8");
  test.each([
    "--color-overlay",
    "--color-sidebar-muted-foreground",
    "--color-sidebar-border-strong",
    "--color-status-normal",
    "--color-status-positive",
    "--color-status-attention",
    "--color-info-soft",
    "--color-info-line",
    "--color-warning-foreground",
    "--font-weight-button",
    "--font-weight-title",
    "--text-button-sm",
    "--spacing-card",
    "--text-micro",
    "--text-table-head",
    "--text-page-title",
    "--text-kpi",
    "--table-head-transform",
    "--spacing-control",
    "--spacing-table-head",
    "--spacing-topbar",
    "--spacing-gutter",
    "--spacing-card-gap",
    "--spacing-drawer-head",
    "--spacing-table-row-compact",
  ])("sets %s", (name) => {
    expect(css).toContain(`${name}:`);
  });
});

describe("theme.css", () => {
  test("compiles with Tailwind and produces the expected utilities", async () => {
    const input = `@import "tailwindcss" source(none);\n@import "../css/theme.css";`;
    const compiler = await compile(input, { base: join(root, "test"), onDependency: () => {} });
    const css = compiler.build([
      "bg-background",
      "text-muted-foreground",
      "bg-success-soft",
      "text-warning-text",
      "bg-evergreen-900",
      "text-app-body",
      "h-control",
      "rounded-lg",
      "rounded-xl",
      "rounded-2xl",
      "shadow-md",
      "shadow-product",
      "text-app-micro",
      "text-warning-foreground",
      "font-mono",
      "dark:bg-background",
    ]);
    expect(css).toContain(".bg-background");
    expect(css).toContain(".text-app-body");
    expect(css).toMatch(/--text-app-body--line-height:\s*20px/);
    expect(css).toMatch(/--spacing-control:\s*36px/);
    // shadcn's control step is 8px, containers 12px, and no rounded-* step goes beyond it.
    expect(css).toMatch(/--radius-lg:\s*8px/);
    expect(css).toMatch(/--radius-xl:\s*12px/);
    expect(css).toMatch(/--radius-2xl:\s*12px/);
    expect(css).toMatch(/--radius:\s*8px/);
    expect(css).toContain("var(--shadow-near)");
    expect(css).toContain(".text-warning-foreground");
    expect(css).toMatch(/--text-app-micro--font-weight:\s*400/);
    expect(css).toContain(".dark\\:bg-background");
  });

  test("exposes fixed dark utilities for dark bands on light pages", async () => {
    const input = `@import "tailwindcss" source(none);\n@import "../css/theme.css";`;
    const compiler = await compile(input, { base: join(root, "test"), onDependency: () => {} });
    const css = compiler.build(["text-body-dark", "border-line-strong-dark", "text-muted-foreground-dark"]);
    expect(css).toContain(".text-body-dark");
    expect(css).toContain(".border-line-strong-dark");
    expect(css).toMatch(/--color-body-dark:\s*#CAD4CE/);
  });

  test("defines every sidebar theme and the graphite dark default for neutral", () => {
    const theme = readFileSync(join(root, "css/theme.css"), "utf8");
    for (const name of ["deep", "evergreen", "ink", "neutral"]) {
      expect(theme).toContain(`[data-sidebar-theme="${name}"] {`);
    }
    expect(theme).toMatch(/\.dark \[data-sidebar-theme="neutral"\][\s\S]*?--sidebar: #1B201E;/);
  });

  test("draws focus as a solid 2px ring", () => {
    const theme = readFileSync(join(root, "css/theme.css"), "utf8");
    expect(theme).toContain("outline: 2px solid var(--ring);");
    expect(theme).not.toContain("color-mix(in oklab, var(--ring)");
  });

  test("has no numeric spacing steps in the Tailwind theme", () => {
    // --spacing-4: 4px in @theme would make p-4 4px instead of 16px.
    const theme = readFileSync(join(root, "css/theme.css"), "utf8").split("@theme {")[1]!;
    expect(theme).not.toMatch(/--spacing-\d+:/);
  });
});
