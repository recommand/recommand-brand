import {
  COLOURWAYS,
  HORIZONTAL,
  MARK,
  PRODUCT_LOCKUPS,
  STACKED,
  type LogoDrawing,
  type LogoPath,
} from "./geometry.generated";

export type LogoVariant = "horizontal" | "stacked" | "mark";
export type LogoProduct = keyof typeof PRODUCT_LOCKUPS;
export type LogoColourway = keyof typeof COLOURWAYS;

export interface LogoOptions {
  /** Default "horizontal". */
  variant?: LogoVariant;
  /** Adds a product label (horizontal variant only): console, docs, platform or status. */
  product?: LogoProduct;
  /** Colours for the background the logo sits on. Default "evergreen" (light surfaces). */
  colourway?: LogoColourway;
  /** Overrides the colourway's logo colour. */
  color?: string;
  /** Overrides the colourway's label colour. */
  labelColor?: string;
}

export function selectDrawing({ variant = "horizontal", product }: LogoOptions): LogoDrawing {
  if (product) {
    if (variant !== "horizontal") throw new Error("Product lockups exist only in the horizontal variant");
    return PRODUCT_LOCKUPS[product];
  }
  return variant === "stacked" ? STACKED : variant === "mark" ? MARK : HORIZONTAL;
}

export function fillFor(path: LogoPath, options: LogoOptions): string {
  const colourway = COLOURWAYS[options.colourway ?? "evergreen"];
  return path.part === "label" ? (options.labelColor ?? colourway.label) : (options.color ?? colourway.logo);
}

/** Width and height from the drawing's aspect ratio. Give one of them. */
export function size(drawing: LogoDrawing, width?: number, height?: number): { width: number; height: number } {
  const [, , w, h] = drawing.viewBox.split(/\s+/).map(Number) as [number, number, number, number];
  if (width !== undefined) return { width, height: round((width * h) / w) };
  const fallback = height ?? 32;
  return { width: round((fallback * w) / h), height: fallback };
}

const round = (n: number) => Math.round(n * 100) / 100;

export { COLOURWAYS, HORIZONTAL, MARK, PRODUCT_LOCKUPS, STACKED, type LogoDrawing, type LogoPath };
