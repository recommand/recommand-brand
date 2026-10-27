import { Path, Svg } from "@react-pdf/renderer";
import { fillFor, selectDrawing, size, type LogoOptions } from "./drawing";

export interface RecommandLogoPdfProps extends LogoOptions {
  /** Rendered height in PDF points. Default 24. Ignored when width is set. */
  height?: number;
  /** Rendered width in PDF points. Height follows the aspect ratio. */
  width?: number;
}

/** The Recommand logo for @react-pdf/renderer documents. */
export function RecommandLogoPdf({ height = 24, width, ...options }: RecommandLogoPdfProps) {
  const drawing = selectDrawing(options);
  const dims = size(drawing, width, height);

  return (
    <Svg viewBox={drawing.viewBox} width={dims.width} height={dims.height}>
      {drawing.paths.map((p, i) => (
        <Path key={i} d={p.d} {...(p.transform ? { transform: p.transform } : {})} fill={fillFor(p, options)} />
      ))}
    </Svg>
  );
}
