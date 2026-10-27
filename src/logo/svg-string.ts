import { fillFor, selectDrawing, size, type LogoOptions } from "./drawing";

export interface RecommandLogoSvgOptions extends LogoOptions {
  /** Height in pixels. Default 32. Ignored when width is set. */
  height?: number;
  /** Width in pixels. Height follows the aspect ratio. */
  width?: number;
}

/** The Recommand logo as an SVG string, for email, Satori or other non-React output. */
export function recommandLogoSvgString({ height, width, ...options }: RecommandLogoSvgOptions = {}): string {
  const drawing = selectDrawing(options);
  const dims = size(drawing, width, height);
  const paths = drawing.paths
    .map((p) => {
      const transform = p.transform ? ` transform="${p.transform}"` : "";
      return `<path d="${p.d}" fill="${fillFor(p, options)}"${transform}/>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${drawing.viewBox}" width="${dims.width}" height="${dims.height}" role="img" aria-label="Recommand">${paths}</svg>`;
}
