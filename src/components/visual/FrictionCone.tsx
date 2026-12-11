import { translate } from "@site/src/content/Translate";
import { useRef, useState } from "react";

import Frame, { Slider } from "@site/src/runtime/Frame";
import styles from "@site/src/runtime/styles/visual.module.css";

const R = 110;

/** The friction limit of a contact in its tangent plane, for a unit normal force, under each cone. */
export default function FrictionCone() {
  const [mu, setMu] = useState(0.8);
  const [force, setForce] = useState<[number, number]>([0.5, 0.45]);
  const svg = useRef<SVGSVGElement>(null);
  const scale = R / 1.2;

  const tangential = Math.hypot(force[0], force[1]);
  const insideElliptic = tangential <= mu;
  // The four edges n +- mu d1 and n +- mu d2 span |f_t1| + |f_t2| <= mu f_n: a square turned by 45 degrees.
  const insidePyramid = Math.abs(force[0]) + Math.abs(force[1]) <= mu;

  const drag = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.buttons !== 1 || !svg.current) {
      return;
    }
    const box = svg.current.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 300 - 150;
    const y = ((event.clientY - box.top) / box.height) * 300 - 150;
    setForce([x / scale, -y / scale]);
  };

  const verdict = (inside: boolean) =>
    inside
      ? translate({ id: "cone.stick" })
      : translate({ id: "cone.slip" });

  return (
    <Frame
      title={translate({ id: "cone.title" })}
      caption={translate({ id: "cone.caption" })}
      controls={<Slider label="μ" value={mu} min={0.1} max={1.2} step={0.05} onChange={setMu} format={(v) => v.toFixed(2)} />}
    >
      <div className={styles.split}>
        <svg
          ref={svg}
          viewBox="-150 -150 300 300"
          onPointerDown={drag}
          onPointerMove={drag}
          style={{ touchAction: "none", cursor: "crosshair" }}
          role="img"
          aria-label={translate({ id: "cone.title" })}
        >
          <line x1={-140} y1={0} x2={140} y2={0} className={styles.edgeDim} />
          <line x1={0} y1={-140} x2={0} y2={140} className={styles.edgeDim} />
          <text x={140} y={-6} textAnchor="end" className={styles.label}>
            d1
          </text>
          <text x={6} y={-132} className={styles.label}>
            d2
          </text>
          <circle cx={0} cy={0} r={mu * scale} className={styles.edge} />
          <polygon
            points={`${mu * scale},0 0,${-mu * scale} ${-mu * scale},0 0,${mu * scale}`}
            className={styles.edge}
            strokeDasharray="6 3"
          />
          <line x1={0} y1={0} x2={force[0] * scale} y2={-force[1] * scale} className={styles.accentStroke} />
          <circle cx={force[0] * scale} cy={-force[1] * scale} r={6} className={styles.accent} />
        </svg>
        <div>
          <div className={styles.blockLabel}>
            <svg viewBox="0 0 40 10" width={40} height={10} aria-hidden="true" style={{ display: "inline", width: 40 }}>
              <line x1={0} y1={5} x2={40} y2={5} className={styles.edge} />
            </svg>{" "}
            {translate({ id: "cone.elliptic" })}
          </div>
          <div className={styles.info}>{verdict(insideElliptic)}</div>
          <div className={styles.blockLabel}>
            <svg viewBox="0 0 40 10" width={40} height={10} aria-hidden="true" style={{ display: "inline", width: 40 }}>
              <line x1={0} y1={5} x2={40} y2={5} className={styles.edge} strokeDasharray="6 3" />
            </svg>{" "}
            {translate({ id: "cone.pyramidal" })}
          </div>
          <div className={styles.info}>{verdict(insidePyramid)}</div>
          <div className={styles.codeLine}>
            |f_t| = {tangential.toFixed(2)}, μ fn = {mu.toFixed(2)}
          </div>
        </div>
      </div>
    </Frame>
  );
}
