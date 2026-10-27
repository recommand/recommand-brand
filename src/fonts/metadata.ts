/** The typeface for everything: interface, documents, marketing. */
export const FONT_FAMILY = "Schibsted Grotesk";

/** For machine data only: IDs, document numbers, endpoints, code. */
export const MONO_FONT_FAMILY = "Geist Mono";

/** CSS font stacks, matching --font-sans and --font-mono in theme.css. */
export const FONT_STACK = `"${FONT_FAMILY}", ui-sans-serif, system-ui, sans-serif`;
export const MONO_FONT_STACK = `"${MONO_FONT_FAMILY}", ui-monospace, SFMono-Regular, Menlo, monospace`;

export type FontWeight = 400 | 500 | 600;

export interface FontFile {
  family: string;
  weight: FontWeight;
  /** Path relative to the package root. */
  path: string;
}

/**
 * Static instances for renderers that cannot select a weight from a variable
 * font, such as @react-pdf. Browsers use fonts/*.woff2 through fonts.css.
 */
export const PDF_FONT_FILES: readonly FontFile[] = [
  { family: FONT_FAMILY, weight: 400, path: "fonts/pdf/SchibstedGrotesk-Regular.ttf" },
  { family: FONT_FAMILY, weight: 500, path: "fonts/pdf/SchibstedGrotesk-Medium.ttf" },
  { family: FONT_FAMILY, weight: 600, path: "fonts/pdf/SchibstedGrotesk-SemiBold.ttf" },
  { family: MONO_FONT_FAMILY, weight: 400, path: "fonts/pdf/GeistMono-Regular.ttf" },
  { family: MONO_FONT_FAMILY, weight: 500, path: "fonts/pdf/GeistMono-Medium.ttf" },
];
