export interface WheelSector {
  /** Path of the sector for SVG with a center at 0,0 */
  path: string;
  labelX: number;
  labelY: number;
}

const GAP_PX = 3;

function polar(radius: number, angle: number) {
  return {
    x: Number((radius * Math.cos(angle)).toFixed(2)),
    y: Number((radius * Math.sin(angle)).toFixed(2)),
  };
}

/** First sector is centered at the top, the rest follow clockwise. */
export function createWheel(
  count: number,
  innerRadius: number,
  outerRadius: number,
): WheelSector[] {
  const step = (2 * Math.PI) / count;

  return Array.from({ length: count }, (_, i) => {
    const middle = i * step - Math.PI / 2;
    // gap has the same width on both radii
    const outerHalf = step / 2 - GAP_PX / 2 / outerRadius;
    const innerHalf = step / 2 - GAP_PX / 2 / innerRadius;
    const isLargeArc = outerHalf > Math.PI / 2 ? 1 : 0;

    const a = polar(outerRadius, middle - outerHalf);
    const b = polar(outerRadius, middle + outerHalf);
    const c = polar(innerRadius, middle + innerHalf);
    const d = polar(innerRadius, middle - innerHalf);
    const label = polar((innerRadius + outerRadius) / 2, middle);

    return {
      path: [
        `M ${a.x} ${a.y}`,
        `A ${outerRadius} ${outerRadius} 0 ${isLargeArc} 1 ${b.x} ${b.y}`,
        `L ${c.x} ${c.y}`,
        `A ${innerRadius} ${innerRadius} 0 ${isLargeArc} 0 ${d.x} ${d.y}`,
        "Z",
      ].join(" "),
      labelX: label.x,
      labelY: label.y,
    };
  });
}

/** Keeps the whole wheel on the screen. */
export function clampCenter(position: number, radius: number, size: number) {
  if (size <= radius * 2) return size / 2;
  return Math.min(Math.max(position, radius), size - radius);
}
