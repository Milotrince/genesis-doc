import { translate } from "@site/src/content/Translate";
import { useState } from "react";

import facts from "@site/src/data/engine-facts.json";

import Frame, { Slider } from "@site/src/runtime/Frame";
import styles from "@site/src/runtime/styles/visual.module.css";

// The Crazyflie 2.X shipped with genesis-world, as apigen reads it from the URDF and the Drone defaults.
const { kf: KF, km: KM, mass: MASS, propellers: props } = facts.drone;
const GRAVITY = -facts.gravity[2];
const HOVER_RPM = Math.sqrt((MASS * GRAVITY) / (4 * KF));

const W = 560;
const H = 260;
const CX = 150;
const CY = 130;
const SCALE = 2200;

/** Mix a common RPM with roll, pitch and yaw offsets into the four propellers of a Crazyflie, and show the result. */
export default function DroneMixer() {
  const [base, setBase] = useState(Math.round(HOVER_RPM));
  const [roll, setRoll] = useState(0);
  const [pitch, setPitch] = useState(0);
  const [yaw, setYaw] = useState(0);

  const rpms = props.map((p) => Math.max(0, base + roll * Math.sign(p.y) - pitch * Math.sign(p.x) + yaw * p.spin));
  const thrusts = rpms.map((rpm) => KF * rpm * rpm);
  const thrust = thrusts.reduce((a, b) => a + b, 0);
  const torqueX = props.reduce((acc, p, i) => acc + p.y * thrusts[i], 0);
  const torqueY = props.reduce((acc, p, i) => acc - p.x * thrusts[i], 0);
  const torqueZ = props.reduce((acc, p, i) => acc + KM * rpms[i] * rpms[i] * p.spin, 0);
  const accZ = thrust / MASS - GRAVITY;

  // A positive torque about x lifts the +y side, tilting the thrust towards -y, and one about y tilts it towards +x
  const tiltX = torqueY;
  const tiltY = -torqueX;
  const tiltNorm = Math.hypot(tiltX, tiltY);
  const arrowLen = Math.min(70, tiltNorm * 1.5e5);
  const thrustMax = KF * 18000 * 18000;

  const micro = (value: number) => `${(value * 1e6).toFixed(0)} µN·m`;
  const vertical =
    Math.abs(accZ) < 0.05
      ? translate({ id: "droneMixer.hover" })
      : accZ > 0
        ? translate({ id: "droneMixer.climb" })
        : translate({ id: "droneMixer.sink" });
  const title = translate({ id: "droneMixer.title" });

  return (
    <Frame
      title={title}
      caption={translate(
        { id: "droneMixer.caption" },
        { gravity: GRAVITY },
      )}
      controls={
        <>
          <Slider
            label={translate({ id: "droneMixer.base" })}
            value={base}
            min={12000}
            max={17000}
            step={10}
            onChange={setBase}
          />
          <Slider
            label={translate({ id: "droneMixer.roll" })}
            value={roll}
            min={-500}
            max={500}
            step={10}
            onChange={setRoll}
            format={(v) => (v > 0 ? `+${v}` : `${v}`)}
          />
          <Slider
            label={translate({ id: "droneMixer.pitch" })}
            value={pitch}
            min={-500}
            max={500}
            step={10}
            onChange={setPitch}
            format={(v) => (v > 0 ? `+${v}` : `${v}`)}
          />
          <Slider
            label={translate({ id: "droneMixer.yaw" })}
            value={yaw}
            min={-500}
            max={500}
            step={10}
            onChange={setYaw}
            format={(v) => (v > 0 ? `+${v}` : `${v}`)}
          />
        </>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
        <line x1={CX - 100} y1={CY} x2={CX + 100} y2={CY} className={styles.edgeDim} />
        <line x1={CX} y1={CY - 110} x2={CX} y2={CY + 110} className={styles.edgeDim} />
        <text x={CX + 104} y={CY + 4} className={styles.label}>
          +x
        </text>
        <text x={CX + 4} y={CY - 112} className={styles.label}>
          +y
        </text>
        {props.map((p, i) => {
          const px = CX + p.x * SCALE;
          const py = CY - p.y * SCALE;
          const r = 8 + 22 * Math.min(1, thrusts[i] / thrustMax);
          return (
            <g key={i}>
              <line x1={CX} y1={CY} x2={px} y2={py} className={styles.edge} />
              <circle cx={px} cy={py} r={r} className={styles.accent} fillOpacity={0.25} />
              <text x={px} y={py + (p.y > 0 ? -r - 6 : r + 14)} textAnchor="middle" className={styles.mono}>
                {i}: {rpms[i].toFixed(0)}
              </text>
              <text x={px} y={py + 4} textAnchor="middle" className={styles.label}>
                {p.spin > 0 ? "CCW" : "CW"}
              </text>
            </g>
          );
        })}
        {arrowLen > 2 && (
          <line
            x1={CX}
            y1={CY}
            x2={CX + (arrowLen * tiltX) / tiltNorm}
            y2={CY - (arrowLen * tiltY) / tiltNorm}
            className={styles.accentStroke}
            strokeWidth={3}
          />
        )}
        <text x={310} y={50} className={styles.labelStrong}>
          {translate({ id: "droneMixer.thrust" })}
        </text>
        <text x={310} y={68} className={styles.mono}>
          {(thrust * 1000).toFixed(1)} mN / {(MASS * GRAVITY * 1000).toFixed(1)} mN
        </text>
        <text x={310} y={102} className={styles.labelStrong}>
          {translate({ id: "droneMixer.torques" })}
        </text>
        <text x={310} y={120} className={styles.mono}>
          {micro(torqueX)}
        </text>
        <text x={310} y={138} className={styles.mono}>
          {micro(torqueY)}
        </text>
        <text x={310} y={156} className={styles.mono}>
          {micro(torqueZ)}
        </text>
        <text x={310} y={190} className={styles.label}>
          {translate({ id: "droneMixer.arrow" })}
        </text>
      </svg>
      <div className={styles.info} aria-live="polite">
        {translate(
          { id: "droneMixer.summary" },
          { hover: HOVER_RPM.toFixed(0), vertical, acc: accZ.toFixed(2) },
        )}
      </div>
      <div className={styles.codeLine}>drone.set_propellers_rpm([{rpms.map((rpm) => rpm.toFixed(0)).join(", ")}])</div>
    </Frame>
  );
}
