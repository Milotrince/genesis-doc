import { translate } from "@site/src/content/Translate";
import { useMemo, useState } from "react";

import styles from "@site/src/runtime/styles/damping.module.css";
import Frame, { Slider } from "@site/src/runtime/Frame";
import visual from "@site/src/runtime/styles/visual.module.css";

const T_END = 1;
const W = 560;
const H = 220;
const PAD = 36;
const Y_MAX = 1.2;

type Curves = { t: number[]; explicit: number[]; implicit: number[] };

/**
 * Velocity of one damped dof, v' = -(b / m) v, released at 1 m/s, under the two velocity updates of one substep h.
 * Explicit: v <- v - h (b / m) v. Implicit damping, as the rigid solver integrates: (m + h b) v_next = m v.
 */
function integrate(damping: number, mass: number, h: number): Curves {
  const n = Math.max(1, Math.round(T_END / h));
  const t = [0];
  const explicit = [1];
  const implicit = [1];
  for (let i = 1; i <= n; i++) {
    t.push(i * h);
    explicit.push(explicit[i - 1] * (1 - (h * damping) / mass));
    implicit.push((implicit[i - 1] * mass) / (mass + h * damping));
  }
  return { t, explicit, implicit };
}

const logScale = (exponent: number) => Math.round(10 ** exponent * 1000) / 1000;

/** The velocity of a damped dof under an explicit update and under the implicit damping of the rigid solver. */
export default function DampingStability() {
  const [dampingExp, setDampingExp] = useState(1);
  const [mass, setMass] = useState(0.5);
  const [dtExp, setDtExp] = useState(-2);
  const damping = logScale(dampingExp);
  const h = logScale(dtExp);
  const curves = useMemo(() => integrate(damping, mass, h), [damping, mass, h]);
  const ratio = (h * damping) / mass;

  const x = (t: number) => PAD + (t / T_END) * (W - PAD - 8);
  const y = (v: number) => H / 2 - (Math.max(-Y_MAX, Math.min(Y_MAX, v)) / Y_MAX) * (H / 2 - 12);
  const line = (values: number[]) => curves.t.map((t, i) => `${x(t).toFixed(1)},${y(values[i]).toFixed(1)}`).join(" ");
  const exact = Array.from({ length: 201 }, (_, i) => {
    const t = (i / 200) * T_END;
    return `${x(t).toFixed(1)},${y(Math.exp((-damping * t) / mass)).toFixed(1)}`;
  }).join(" ");

  const regime =
    ratio < 1
      ? translate({ id: "damping.stable" })
      : ratio < 2
        ? translate({ id: "damping.flips" })
        : translate({ id: "damping.diverges" });

  const title = translate({ id: "damping.title" });

  return (
    <Frame
      title={title}
      caption={translate({ id: "damping.caption" })}
      controls={
        <>
          <Slider
            label={translate({ id: "damping.damping" })}
            value={dampingExp}
            min={-1}
            max={2.5}
            step={0.05}
            onChange={setDampingExp}
            format={() => String(damping)}
          />
          <Slider
            label={translate({ id: "damping.mass" })}
            value={mass}
            min={0.05}
            max={5}
            step={0.05}
            onChange={setMass}
            format={(v) => v.toFixed(2)}
          />
          <Slider
            label={translate({ id: "damping.substep" })}
            value={dtExp}
            min={-3}
            max={-1}
            step={0.05}
            onChange={setDtExp}
            format={() => `${h} s`}
          />
        </>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
        <defs>
          <clipPath id="damping-plot">
            <rect x={PAD} y={0} width={W - PAD} height={H} />
          </clipPath>
        </defs>
        <line x1={PAD} y1={y(0)} x2={W - 8} y2={y(0)} className={visual.edge} />
        <line x1={PAD} y1={8} x2={PAD} y2={H - 8} className={visual.edge} />
        {[1, -1].map((v) => (
          <text key={v} x={PAD - 6} y={y(v) + 4} textAnchor="end" className={visual.label}>
            {v}
          </text>
        ))}
        <text x={PAD - 6} y={y(0) + 4} textAnchor="end" className={visual.label}>
          0
        </text>
        {[0.25, 0.5, 0.75, 1].map((t) => (
          <text key={t} x={x(t)} y={y(0) + 16} textAnchor="middle" className={visual.label}>
            {t} s
          </text>
        ))}
        <g clipPath="url(#damping-plot)">
          <polyline points={exact} className={styles.exact} />
          <polyline points={line(curves.explicit)} className={styles.explicit} />
          <polyline points={line(curves.implicit)} className={visual.accentStroke} />
        </g>
      </svg>
      <div className={styles.legend}>
        <span>
          <span className={`${styles.swatch} ${styles.swatchImplicit}`} />
          {translate({ id: "damping.legend.implicit" })}
        </span>
        <span>
          <span className={`${styles.swatch} ${styles.swatchExplicit}`} />
          {translate({ id: "damping.legend.explicit" })}
        </span>
        <span>
          <span className={`${styles.swatch} ${styles.swatchExact}`} />
          {translate({ id: "damping.legend.exact" })}
        </span>
      </div>
      <div className={visual.info} aria-live="polite">
        <strong>h b / m = {ratio.toFixed(2)}</strong>: {regime}.
      </div>
    </Frame>
  );
}
