import { fillFor, selectDrawing, size, type LogoOptions } from "./drawing";

export interface RecommandLogoProps extends LogoOptions {
  /** Rendered height in pixels. Default 32. Ignored when width is set. */
  height?: number;
  /** Rendered width in pixels. Height follows the aspect ratio. */
  width?: number;
  className?: string;
  /** Accessible name. Default "Recommand", or "Recommand <Product>". */
  title?: string;
}

/** The Recommand logo as inline SVG for React DOM. For PDFs use ./react-pdf. */
export function RecommandLogo({ height, width, className, title, ...options }: RecommandLogoProps) {
  const drawing = selectDrawing(options);
  const dims = size(drawing, width, height);
  const label = title ?? (options.product ? `Recommand ${capitalise(options.product)}` : "Recommand");

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={drawing.viewBox}
      width={dims.width}
      height={dims.height}
      className={className}
      role="img"
      aria-label={label}
    >
      {drawing.paths.map((p, i) => (
        <path key={i} d={p.d} transform={p.transform} fill={fillFor(p, options)} />
      ))}
    </svg>
  );
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
