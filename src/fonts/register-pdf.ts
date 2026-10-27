import { Font } from "@react-pdf/renderer";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PDF_FONT_FILES } from "./metadata";

let registered = false;

/**
 * Register Schibsted Grotesk and Geist Mono with @react-pdf/renderer.
 * Idempotent. Afterwards use `fontFamily: FONT_FAMILY` (or MONO_FONT_FAMILY)
 * with a numeric fontWeight of 400, 500 or 600.
 */
export function registerBrandFontsForPdf(): void {
  if (registered) return;

  // This file lives at src/fonts/register-pdf.ts; font paths are relative to the package root.
  const packageRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

  const families = new Map<string, { src: string; fontWeight: number }[]>();
  for (const file of PDF_FONT_FILES) {
    const list = families.get(file.family) ?? [];
    list.push({ src: join(packageRoot, file.path), fontWeight: file.weight });
    families.set(file.family, list);
  }
  for (const [family, fonts] of families) Font.register({ family, fonts });

  // Keep words whole: react-pdf hyphenates by default.
  Font.registerHyphenationCallback((word) => [word]);

  registered = true;
}
