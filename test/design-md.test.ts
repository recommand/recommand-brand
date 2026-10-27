import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Checks in the spirit of the design.md linter (google-labs-code/design.md):
// valid front matter, resolvable references, section order and contrast.
const text = readFileSync(join(import.meta.dir, "../DESIGN.md"), "utf8");
const fm = /^---\n([\s\S]*?)\n---\n/.exec(text)![1]!;
const doc = Bun.YAML.parse(fm) as Record<string, any>;

function lookup(ref: string): unknown {
  return ref.split(".").reduce<any>((o, k) => (o == null ? undefined : o[k]), doc);
}
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

describe("DESIGN.md", () => {
  test("has the required keys and a primary colour", () => {
    expect(doc.name).toBe("Recommand");
    for (const key of ["colors", "typography", "rounded", "spacing", "components"]) expect(doc[key]).toBeDefined();
    expect(doc.colors.primary).toMatch(/^#[0-9A-F]{6}$/);
  });

  test("every component reference resolves", () => {
    for (const [name, props] of Object.entries<Record<string, string>>(doc.components)) {
      for (const value of Object.values(props)) {
        const ref = /^\{(.+)\}$/.exec(String(value))?.[1];
        if (ref) expect(lookup(ref), `${name}: {${ref}}`).toBeDefined();
      }
    }
  });

  test("component text reaches 4.5:1 on its background", () => {
    for (const [name, props] of Object.entries<Record<string, string>>(doc.components)) {
      if (!props.textColor || !props.backgroundColor) continue;
      const fg = String(lookup(props.textColor.slice(1, -1)));
      const bg = String(lookup(props.backgroundColor.slice(1, -1)));
      if (fg.length !== 7 || bg.length !== 7) continue; // translucent colours depend on what is behind them
      expect(ratio(fg, bg), name).toBeGreaterThanOrEqual(4.5);
    }
  });

  test("known sections appear once and in the specified order", () => {
    const order = ["Overview", "Colors", "Typography", "Layout", "Elevation & Depth", "Shapes", "Components", "Do's and Don'ts"];
    const headings = [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1]!);
    expect(new Set(headings).size).toBe(headings.length);
    const known = headings.filter((h) => order.includes(h));
    expect(known).toEqual(order.filter((h) => known.includes(h)));
  });
});
