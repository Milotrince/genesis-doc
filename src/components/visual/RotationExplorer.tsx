import { translate } from "@site/src/content/Translate";
import { useState } from "react";

import Frame, { Slider } from "@site/src/runtime/Frame";
import styles from "@site/src/runtime/styles/visual.module.css";

type Vec3 = [number, number, number];
type Quat = [number, number, number, number];

const DEG = Math.PI / 180;

function axisQuat(axis: 0 | 1 | 2, angle: number): Quat {
  const q: Quat = [Math.cos(angle / 2), 0, 0, 0];
  q[axis + 1] = Math.sin(angle / 2);
  return q;
}

function mul(a: Quat, b: Quat): Quat {
  const [aw, ax, ay, az] = a;
  const [bw, bx, by, bz] = b;
  return [
    aw * bw - ax * bx - ay * by - az * bz,
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
  ];
}

/** Extrinsic x-y-z Euler angles in degrees, as SciPy's "xyz": rotate about world X, then world Y, then world Z. */
function eulerToQuat([x, y, z]: Vec3): Quat {
  const q = mul(axisQuat(2, z * DEG), mul(axisQuat(1, y * DEG), axisQuat(0, x * DEG)));
  // Genesis does not canonicalize the sign, but a positive w reads more easily.
  return q[0] < 0 ? (q.map((v) => -v) as Quat) : q;
}

function quatToMatrix([w, x, y, z]: Quat): [Vec3, Vec3, Vec3] {
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
    [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
    [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
  ];
}

// The default viewer looks at the origin from the +X side, +Y to its right and +Z up. The view here is raised and
// turned slightly so that the X axis does not point straight at the reader.
const AZ = 25 * DEG;
const EL = 20 * DEG;
const toCamera: Vec3 = [Math.cos(EL) * Math.cos(AZ), Math.cos(EL) * Math.sin(AZ), Math.sin(EL)];
const right: Vec3 = (() => {
  const [fx, fy] = [-toCamera[0], -toCamera[1]];
  const norm = Math.hypot(fx, fy);
  return [fy / norm, -fx / norm, 0];
})();
const up: Vec3 = [
  right[1] * -toCamera[2] - 0,
  0 - right[0] * -toCamera[2],
  right[0] * -toCamera[1] - right[1] * -toCamera[0],
];

function project(v: Vec3, scale: number): [number, number] {
  const dot = (a: Vec3) => a[0] * v[0] + a[1] * v[1] + a[2] * v[2];
  return [dot(right) * scale, -dot(up) * scale];
}

const AXES = [
  { name: "X", color: "var(--color-chart-red-6)" },
  { name: "Y", color: "var(--color-chart-green-6)" },
  { name: "Z", color: "var(--color-chart-blue-6)" },
];

/** Rotate a frame with Euler angles and read the same rotation as a (w, x, y, z) quaternion and as a matrix. */
export default function RotationExplorer() {
  const [euler, setEuler] = useState<Vec3>([0, 0, 90]);
  const quat = eulerToQuat(euler);
  const matrix = quatToMatrix(quat);
  const set = (axis: number) => (value: number) => setEuler((e) => e.map((v, i) => (i === axis ? value : v)) as Vec3);
  const fmt = (v: number) => (Math.abs(v) < 5e-4 ? "0.0" : v.toFixed(3));

  return (
    <Frame
      title={translate({ id: "rotation.title" })}
      caption={translate({ id: "rotation.caption" })}
      controls={
        <>
          {["x", "y", "z"].map((axis, i) => (
            <Slider
              key={axis}
              label={`euler ${axis}`}
              value={euler[i]}
              min={-180}
              max={180}
              step={1}
              onChange={set(i)}
              format={(v) => `${v}°`}
            />
          ))}
        </>
      }
    >
      <div className={styles.split}>
        <svg viewBox="-130 -120 260 240" role="img" aria-label={translate({ id: "rotation.title" })}>
          {AXES.map((axis, i) => {
            const unit: Vec3 = [0, 0, 0];
            unit[i] = 1;
            const [x, y] = project(unit, 95);
            return (
              <g key={`world-${axis.name}`}>
                <line x1={0} y1={0} x2={x} y2={y} className={styles.edgeDim} />
                <text x={x * 1.12} y={y * 1.12 + 4} textAnchor="middle" className={styles.label}>
                  {axis.name}
                </text>
              </g>
            );
          })}
          {AXES.map((axis, i) => {
            const column: Vec3 = [matrix[0][i], matrix[1][i], matrix[2][i]];
            const [x, y] = project(column, 80);
            return (
              <g key={`body-${axis.name}`}>
                <line x1={0} y1={0} x2={x} y2={y} stroke={axis.color} strokeWidth={3.5} strokeLinecap="round" />
                <circle cx={x} cy={y} r={4} fill={axis.color} />
              </g>
            );
          })}
          <circle cx={0} cy={0} r={3} className={styles.accent} />
        </svg>
        <div>
          <div className={styles.sliderLabel}>quat (w, x, y, z)</div>
          <div className={styles.codeLine}>quat=({quat.map(fmt).join(", ")})</div>
          <div className={styles.blockLabel}>
            {translate({ id: "rotation.matrix" })}
          </div>
          <div className={styles.codeLine}>
            {matrix.map((row) => row.map((v) => fmt(v).padStart(6)).join("  ")).join("\n")}
          </div>
          <div className={styles.codeLine}>euler=({euler.join(", ")})</div>
        </div>
      </div>
    </Frame>
  );
}
