import { translate } from "@site/src/content/Translate";
import { useState } from "react";

import Frame, { Choice, Slider } from "@site/src/runtime/Frame";
import styles from "@site/src/runtime/styles/visual.module.css";

const W = 560;
const H = 120;
const PAD = 16;
const AXIS_Y = 70;

/** Steps between two frames and the framerate the video is encoded at, as `Camera.start_recording` settles them. */
function settle(fps: number, dt: number, realtimeFactor: number) {
  const stepsExact = realtimeFactor / (fps * dt);
  const stepsPerFrame = Math.max(1, Math.round(stepsExact));
  const fpsRecorded = realtimeFactor / (stepsPerFrame * dt);
  return { stepsExact, stepsPerFrame, fpsRecorded, isExact: Math.abs(stepsExact - stepsPerFrame) < 1e-9 };
}

const formatFps = (fps: number) => (Number.isInteger(fps) ? String(fps) : fps.toFixed(2));

/** Pick a timestep, a framerate and a realtime factor, and see which steps a recording camera renders. */
export default function RecordingClock() {
  const [dt, setDt] = useState(0.01);
  const [fps, setFps] = useState(60);
  const [realtimeFactor, setRealtimeFactor] = useState(1);
  const { stepsPerFrame, fpsRecorded, isExact } = settle(fps, dt, realtimeFactor);

  // Show three frames when they fit, and at least the first one.
  const nSteps = Math.min(Math.max(3 * stepsPerFrame, 12), Math.max(stepsPerFrame, 60));
  const x = (step: number) => PAD + (step / nSteps) * (W - 2 * PAD);
  const frameSteps: number[] = [];
  for (let step = stepsPerFrame; step <= nSteps; step += stepsPerFrame) {
    frameSteps.push(step);
  }
  const title = translate({ id: "recording.title" });

  return (
    <Frame
      title={title}
      caption={translate({ id: "recording.caption" })}
      controls={
        <>
          <Choice
            label="dt"
            value={dt}
            options={[0.001, 0.002, 0.005, 0.01, 0.02].map((value) => ({ value, label: `${value} s` }))}
            onChange={setDt}
          />
          <Slider label="fps" value={fps} min={1} max={240} step={1} onChange={setFps} />
          <Choice
            label="realtime_factor"
            value={realtimeFactor}
            options={[0.25, 0.5, 1, 2, 4].map((value) => ({ value, label: String(value) }))}
            onChange={setRealtimeFactor}
          />
        </>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
        <line x1={PAD} y1={AXIS_Y} x2={W - PAD} y2={AXIS_Y} className={styles.edge} />
        {nSteps <= 120 &&
          Array.from({ length: nSteps + 1 }, (_, step) => (
            <line key={step} x1={x(step)} y1={AXIS_Y - 4} x2={x(step)} y2={AXIS_Y + 4} className={styles.edge} />
          ))}
        {frameSteps.map((step) => (
          <g key={step}>
            <line x1={x(step)} y1={AXIS_Y - 30} x2={x(step)} y2={AXIS_Y} className={styles.accentStroke} />
            <circle cx={x(step)} cy={AXIS_Y - 30} r={5} className={styles.accent} />
          </g>
        ))}
        <text x={PAD} y={AXIS_Y + 24} className={styles.label}>
          {translate({ id: "recording.start" })}
        </text>
        <text x={W - PAD} y={AXIS_Y + 24} textAnchor="end" className={styles.label}>
          {translate({ id: "recording.steps" }, { n: String(nSteps) })}
        </text>
        <text x={PAD} y={16} className={styles.labelStrong}>
          {translate({ id: "recording.legend" }, { n: String(stepsPerFrame) })}
        </text>
      </svg>
      <div className={styles.info} aria-live="polite">
        {isExact
          ? translate(
              { id: "recording.exact" },
              { fps: String(fps), rec: formatFps(fpsRecorded) },
            )
          : translate(
              { id: "recording.rounded" },
              { fps: String(fps), rec: formatFps(fpsRecorded) },
            )}{" "}
        {translate(
          { id: "recording.playback" },
          { rf: String(realtimeFactor) },
        )}
      </div>
      <div className={styles.codeLine}>
        scene = gs.Scene(sim_options=gs.options.SimOptions(dt={dt}),{"\n"}
        {"                 "}viewer_options=gs.options.ViewerOptions(realtime_factor={realtimeFactor})){"\n"}
        cam.start_recording(save_to_filename="video.mp4", fps={fps})
      </div>
    </Frame>
  );
}
