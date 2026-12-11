import { translate } from "@site/src/content/Translate";
import { useMemo, useState } from "react";

import Frame, { Slider } from "@site/src/runtime/Frame";
import styles from "@site/src/runtime/styles/visual.module.css";

const N_STEPS = 80;
const DT = 0.01;
const NOW = 60;
const W = 560;
const H = 220;
const PAD = 36;
const Y_MAX = 10;

/** Standard normal samples from a seeded generator, so the server and the browser draw the same noise. */
function standardNormals(count: number, seed: number): number[] {
  let state = seed >>> 0;
  const uniform = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const samples: number[] = [];
  for (let i = 0; i < count; i++) {
    const u = Math.max(uniform(), 1e-12);
    samples.push(Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * uniform()));
  }
  return samples;
}

const NORMALS = standardNormals(N_STEPS + 1, 7);

const groundTruth = (step: number) => 5 + 3.5 * Math.sin((2 * Math.PI * step) / 40);

/**
 * One reading per step, as a SimpleSensor produces it: the noise is added and the sum rounded to the resolution when
 * the step captures the snapshot, and read() returns the snapshot captured `delay` steps earlier (zero before the
 * first one).
 */
function readings(delaySteps: number, noise: number, resolution: number) {
  const snapshots = Array.from({ length: N_STEPS + 1 }, (_, step) => {
    const value = groundTruth(step) + noise * NORMALS[step];
    return resolution > 0 ? Math.round(value / resolution) * resolution : value;
  });
  const measured = snapshots.map((_, step) => (step - delaySteps >= 0 ? snapshots[step - delaySteps] : 0));
  return { snapshots, measured };
}

/** Delay, noise and resolution applied to a sensor reading, against its ground truth. */
export default function SensorReadout() {
  const [delaySteps, setDelaySteps] = useState(4);
  const [noise, setNoise] = useState(0.3);
  const [resolution, setResolution] = useState(0.5);
  const { measured } = useMemo(() => readings(delaySteps, noise, resolution), [delaySteps, noise, resolution]);

  const x = (step: number) => PAD + (step / N_STEPS) * (W - PAD - 8);
  const y = (value: number) => H - PAD + 8 - (Math.max(0, Math.min(Y_MAX, value)) / Y_MAX) * (H - PAD);
  const truthPoints = Array.from(
    { length: N_STEPS + 1 },
    (_, step) => `${x(step).toFixed(1)},${y(groundTruth(step)).toFixed(1)}`,
  ).join(" ");
  // read() holds each value for a whole step, so the measured signal is drawn as a staircase
  const measuredPoints = measured
    .flatMap((value, step) => [
      `${x(step).toFixed(1)},${y(value).toFixed(1)}`,
      `${x(Math.min(step + 1, N_STEPS)).toFixed(1)},${y(value).toFixed(1)}`,
    ])
    .join(" ");

  const delay = (delaySteps * DT).toFixed(2);
  const title = translate({ id: "sensorReadout.title" });

  return (
    <Frame
      title={title}
      caption={translate({ id: "sensorReadout.caption" })}
      controls={
        <>
          <Slider
            label={translate({ id: "sensorReadout.delay" })}
            value={delaySteps}
            min={0}
            max={12}
            step={1}
            onChange={setDelaySteps}
            format={() => `${delay} s`}
          />
          <Slider
            label={translate({ id: "sensorReadout.noise" })}
            value={noise}
            min={0}
            max={1.5}
            step={0.05}
            onChange={setNoise}
            format={(v) => v.toFixed(2)}
          />
          <Slider
            label={translate({ id: "sensorReadout.resolution" })}
            value={resolution}
            min={0}
            max={2}
            step={0.25}
            onChange={setResolution}
            format={(v) => v.toFixed(2)}
          />
        </>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
        <line x1={PAD} y1={y(0)} x2={W - 8} y2={y(0)} className={styles.edge} />
        <line x1={PAD} y1={8} x2={PAD} y2={y(0)} className={styles.edge} />
        {[0, 20, 40, 60, 80].map((step) => (
          <text key={step} x={x(step)} y={H - 8} textAnchor="middle" className={styles.label}>
            {step}
          </text>
        ))}
        <text x={W - 8} y={H - 22} textAnchor="end" className={styles.label}>
          {translate({ id: "sensorReadout.steps" })}
        </text>
        <line x1={x(NOW)} y1={8} x2={x(NOW)} y2={y(0)} className={styles.edgeDim} />
        <polyline points={truthPoints} className={styles.edge} />
        <polyline points={measuredPoints} className={styles.accentStroke} />
        <circle cx={x(NOW)} cy={y(measured[NOW])} r={4} className={styles.accent} />
        <text x={PAD + 6} y={18} className={styles.label}>
          {translate({ id: "sensorReadout.legend" })}
        </text>
      </svg>
      <div className={styles.info} aria-live="polite">
        {translate({ id: "sensorReadout.atStep" })} {NOW}, <code>read()</code>{" "}
        {translate({ id: "sensorReadout.returns" })} <strong>{measured[NOW].toFixed(2)}</strong>{" "}
        {translate({ id: "sensorReadout.and" })} <code>read_ground_truth()</code>{" "}
        {translate({ id: "sensorReadout.returns" })} <strong>{groundTruth(NOW).toFixed(2)}</strong>.
      </div>
      <div className={styles.codeLine}>
        {`gs.sensors.ContactForce(..., noise=${noise.toFixed(2)}, resolution=${resolution.toFixed(2)}, delay=${delay})`}
      </div>
    </Frame>
  );
}
