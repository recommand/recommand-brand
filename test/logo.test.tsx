import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { RecommandLogo } from "../src/logo/react";
import { recommandLogoSvgString } from "../src/logo/svg-string";
import { APP_ICON_RADIUS, APP_ICON_SIZES, APP_ICONS } from "../src/index";
import { THEME } from "../src/tokens.generated";

describe("logo", () => {
  test("svg string uses the evergreen colourway by default", () => {
    const svg = recommandLogoSvgString({ height: 32 });
    expect(svg).toContain(`fill="${THEME.light.primary}"`);
    expect(svg.match(/<path/g)?.length).toBe(8);
  });

  test("product lockup adds a label in the label colour", () => {
    const svg = recommandLogoSvgString({ product: "console", colourway: "white" });
    expect(svg.match(/<path/g)?.length).toBe(9);
    expect(svg).toContain(`fill="${THEME.light["sidebar-label"]}"`);
  });

  test("mark has the seven shards", () => {
    expect(recommandLogoSvgString({ variant: "mark" }).match(/<path/g)?.length).toBe(7);
  });

  test("product lockups only exist horizontally", () => {
    expect(() => recommandLogoSvgString({ variant: "stacked", product: "docs" })).toThrow();
  });

  test("react component renders an accessible svg", () => {
    const html = renderToStaticMarkup(<RecommandLogo product="platform" height={24} />);
    expect(html).toContain('aria-label="Recommand Platform"');
    expect(html).toContain('height="24"');
  });
});

describe("app icons", () => {
  const icon = (name: string) => readFileSync(join(import.meta.dir, "../logo/icons", name), "utf8");

  test("every tile ships at every size with a 22% radius", () => {
    expect(APP_ICON_RADIUS).toBe(0.22);
    for (const tile of Object.keys(APP_ICONS)) {
      for (const size of APP_ICON_SIZES) {
        const svg = icon(`${tile}-${size}.svg`);
        expect(svg).toContain(`viewBox="0 0 ${size} ${size}"`);
        expect(svg).toContain(`rx="${Number((size * 0.22).toFixed(3))}"`);
        expect(svg.match(/<path/g)?.length).toBe(7);
      }
    }
  });

  test("ships the manifest size 192", () => {
    expect(APP_ICON_SIZES).toContain(192);
  });

  test("product tiles take their sidebar colour", () => {
    expect(icon("console-32.svg")).toContain(`fill="${THEME.light.sidebar}"`);
    expect(icon("recommand-32.svg")).toContain(`fill="${THEME.light.primary}"`);
    expect(icon("platform-32.svg")).toContain(`stroke="${THEME.light["line-strong"]}"`);
  });

  test("the favicon switches between evergreen and white", () => {
    const svg = icon("favicon.svg");
    expect(svg).toContain(`fill:${THEME.light.primary}`);
    expect(svg).toContain("prefers-color-scheme:dark");
  });
});
