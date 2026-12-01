import { useId } from "react";
import "./pressed-lattice.css";

/**
 * The pressed lattice: an isometric grid debossed into the band it sits on.
 *
 * Three layers share one geometry, which is what makes it read as a material
 * rather than a graphic:
 *   - grooves: the cut itself, one hairline stroke per lattice edge;
 *   - bevel: the same edges offset by half a pixel with a bright stroke, so the
 *     paper appears pushed in. It is masked so the relief only catches the key
 *     light instead of glowing evenly;
 *   - wash: a soft light pool that travels with the scroll, tilting the surface.
 *
 * No filters, no canvas, no per-frame paint: the pattern is rasterised once and
 * the only things that move are two compositor transforms driven by custom
 * properties set on `.landing-page` (see useRakingLight).
 */

type Tone = "paper" | "graphite" | "felt";

type PressedLatticeProps = {
  /** Ink palette of the band this lattice is pressed into. */
  tone?: Tone;
  /** Isometric cell width in CSS px; the row height follows its 30° geometry. */
  cell?: number;
  /** Draws the single emerald execution trace along the lattice. */
  trace?: boolean;
};

/**
 * Lattice walk: every segment is exactly one cell, so the trace runs on edges
 * and stays registered with whatever cell size the band uses.
 */
/** Directions of an irregular walk through the lattice, one cell per step. */
const TRACE_WALK: ReadonlyArray<-1 | 1> = [
  -1, -1, -1, 1, 1, -1, -1, -1, -1, 1, 1, 1, -1, -1, 1, 1, 1, -1,
];

function tracePath(cell: number) {
  const rise = Number((cell * 0.57735).toFixed(3));
  let x = 0;
  let y = 78;
  const parts = [`M 0 ${y}`];
  for (const direction of TRACE_WALK) {
    x += cell;
    y = Number((y + direction * rise).toFixed(3));
    parts.push(`L ${x.toFixed(3)} ${y}`);
  }
  return parts.join(" ");
}

export function PressedLattice({ tone = "paper", cell = 32, trace = false }: PressedLatticeProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");

  const row = Number((cell * 0.57735).toFixed(4));
  const tile = `M0 ${row / 2} L${cell / 2} 0 L${cell} ${row / 2} L${cell / 2} ${row} Z`;
  const walk = tracePath(cell);

  return (
    <div className={`pressed-lattice pressed-lattice--${tone}`} aria-hidden="true">
      <svg className="pressed-lattice__defs" width="0" height="0" focusable="false">
        <defs>
          <pattern id={`${uid}-grooves`} width={cell} height={row} patternUnits="userSpaceOnUse">
            <path className="pressed-lattice__groove-line" d={tile} />
          </pattern>
          <pattern
            id={`${uid}-bevel`}
            width={cell}
            height={row}
            patternUnits="userSpaceOnUse"
            patternTransform="translate(-0.9 -1.2)"
          >
            <path className="pressed-lattice__bevel-line" d={tile} />
          </pattern>
        </defs>
      </svg>

      <svg className="pressed-lattice__layer pressed-lattice__layer--grooves" focusable="false">
        <rect width="100%" height="100%" fill={`url(#${uid}-grooves)`} />
      </svg>

      <svg className="pressed-lattice__layer pressed-lattice__layer--bevel" focusable="false">
        <rect width="100%" height="100%" fill={`url(#${uid}-bevel)`} />
      </svg>

      <div className="pressed-lattice__wash" />

      {trace ? (
        <svg
          className="pressed-lattice__trace"
          viewBox="0 0 792 156"
          preserveAspectRatio="xMinYMin meet"
          focusable="false"
        >
          <path className="pressed-lattice__trace-bed" d={walk} />
          <path className="pressed-lattice__trace-halo" d={walk} />
          <path className="pressed-lattice__trace-node" d={walk} />
        </svg>
      ) : null}
    </div>
  );
}
