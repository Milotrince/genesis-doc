import { translate } from "@site/src/content/Translate";
import { useMemo, useState } from "react";

import facts from "@site/src/data/engine-facts.json";

import Frame, { Choice, Slider } from "@site/src/runtime/Frame";
import styles from "@site/src/runtime/styles/visual.module.css";

const T_END = 2;
const W = 560;
const H = 220;
const PAD = 36;

// The integrators of gs.integrator, by name. The implicit ones fold the velocity gain of a position- or
// velocity-controlled dof into its effective mass: approximate_implicitfast in the mass matrix, implicitfast in
// func_implicit_damping of the rigid solver.
type Integrator = "Euler" | "implicitfast" | "approximate_implicitfast";
const IMPLICIT: Integrator[] = ["implicitfast", "approximate_implicitfast"];
const DEFAULT = facts.rigidIntegrator as Integrator;
const OTHER: Integrator = IMPLICIT.includes(DEFAULT) ? "Euler" : "approximate_implicitfast";
type Response = { t: number[]; q: number[]; overshoot: number; settling: number | null; diverged: boolean };

/**
 * Step one joint from rest at q = 0 towards q = 1 rad, as the rigid solver steps it at the timestep dt.
 *
 * The PD force is kp (1 - q) - kv q', clipped to the force range. Under the default integrator the velocity gain also
 * joins the effective mass, so the velocity moves by dt F / (I + dt kv), and under Euler by dt F / I. Both then update
 * the position from the new velocity.
 */
function simulate(kp: number, kv: number, inertia: number, limit: number | null, dt: number, integrator: Integrator): Response {
  const t: number[] = [];
  const q: number[] = [];
  let pos = 0;
  let vel = 0;
  let peak = 0;
  let lastOutside = 0;
  let diverged = false;
  const steps = Math.round(T_END / dt);
  for (let i = 0; i <= steps; i++) {
    t.push(i * dt);
    q.push(pos);
    peak = Math.max(peak, pos);
    if (Math.abs(pos - 1) > 0.02) {
      lastOutside = i * dt;
    }
    if (!Number.isFinite(pos) || Math.abs(pos) > 1e3) {
      diverged = true;
      break;
    }
    let force = kp * (1 - pos) - kv * vel;
    if (limit !== null) {
      force = Math.max(-limit, Math.min(limit, force));
    }
    const mass = IMPLICIT.includes(integrator) ? inertia + dt * kv : inertia;
    const next = vel + (dt * force) / mass;
    vel = next;
    pos += vel * dt;
  }
  return {
    t,
    q,
    overshoot: Math.max(0, peak - 1),
    settling: !diverged && lastOutside < T_END - dt ? lastOutside : null,
    diverged,
  };
}

const logScale = (exponent: number) => Math.round(10 ** exponent * 100) / 100;

/** Tune a joint's position gain, velocity gain and force limit, and watch its response to a 1 rad step. */
export default function PDTuner() {
  const [kpExp, setKpExp] = useState(2);
  const [kvExp, setKvExp] = useState(1);
  const [inertia, setInertia] = useState(0.5);
  const [limit, setLimit] = useState(87);
  const [dtExp, setDtExp] = useState(-2);
  const [integrator, setIntegrator] = useState<Integrator>(DEFAULT);
  const dt = Math.round(10 ** dtExp * 1e4) / 1e4;
  const kp = logScale(kpExp);
  const kv = logScale(kvExp);
  const limitValue = limit >= 400 ? null : limit;
  const response = useMemo(
    () => simulate(kp, kv, inertia, limitValue, dt, integrator),
    [kp, kv, inertia, limitValue, dt, integrator],
  );
  const zeta = kv / (2 * Math.sqrt(kp * inertia));

  // A diverging response is drawn up to the edge of the plot.
  const yMax = 2;
  const x = (t: number) => PAD + (t / T_END) * (W - PAD - 8);
  const y = (q: number) => H - PAD + 8 - (Math.max(-0.2, Math.min(yMax, q)) / yMax) * (H - PAD);
  const points = response.t.map((t, i) => `${x(t).toFixed(1)},${y(response.q[i]).toFixed(1)}`).join(" ");

  const regime =
    zeta < 0.95
      ? translate({ id: "pd.under" })
      : zeta > 1.05
        ? translate({ id: "pd.over" })
        : translate({ id: "pd.critical" });

  return (
    <Frame
      title={translate({ id: "pd.title" })}
      caption={translate({ id: "pd.caption" })}
      controls={
        <>
          <Slider label="kp" value={kpExp} min={0} max={4} step={0.05} onChange={setKpExp} format={() => String(kp)} />
          <Slider label="kv" value={kvExp} min={-1} max={3} step={0.05} onChange={setKvExp} format={() => String(kv)} />
          <Slider
            label={translate({ id: "pd.inertia" })}
            value={inertia}
            min={0.05}
            max={5}
            step={0.05}
            onChange={setInertia}
            format={(v) => `${v.toFixed(2)}`}
          />
          <Slider
            label={translate({ id: "pd.limit" })}
            value={limit}
            min={5}
            max={400}
            step={1}
            onChange={setLimit}
            format={(v) => (v >= 400 ? "none" : `±${v}`)}
          />
          <Slider label="dt" value={dtExp} min={-3} max={-1.3} step={0.05} onChange={setDtExp} format={() => `${dt} s`} />
          <Choice
            label="integrator"
            value={integrator}
            options={[
              { value: DEFAULT, label: `${DEFAULT} (default)` },
              { value: OTHER, label: OTHER },
            ]}
            onChange={setIntegrator}
          />
        </>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={translate({ id: "pd.title" })}>
        <line x1={PAD} y1={y(1)} x2={W - 8} y2={y(1)} className={styles.edgeDim} />
        <text x={W - 8} y={y(1) - 6} textAnchor="end" className={styles.label}>
          target 1 rad
        </text>
        <line x1={PAD} y1={y(0)} x2={W - 8} y2={y(0)} className={styles.edge} />
        <line x1={PAD} y1={8} x2={PAD} y2={y(0)} className={styles.edge} />
        {[0, 0.5, 1, 1.5, 2].map((t) => (
          <text key={t} x={x(t)} y={H - 8} textAnchor="middle" className={styles.label}>
            {t} s
          </text>
        ))}
        <text x={PAD - 6} y={y(0) + 4} textAnchor="end" className={styles.label}>
          0
        </text>
        <polyline points={points} className={styles.accentStroke} />
      </svg>
      <div className={styles.info} aria-live="polite">
        <strong>ζ = {zeta.toFixed(2)}</strong>, {regime}.{" "}
        {response.diverged ? (
          translate({ id: "pd.diverged" })
        ) : (
          <>
            {translate({ id: "pd.overshoot" })} {(response.overshoot * 100).toFixed(0)}%,{" "}
            {response.settling === null
          ? translate({ id: "pd.notSettled" })
          : `${translate({ id: "pd.settled" })} ${response.settling.toFixed(2)} s`}
            .
          </>
        )}
      </div>
      <div className={styles.codeLine}>
        {`sim_options=gs.options.SimOptions(dt=${dt})`}
        {integrator !== DEFAULT && `\nrigid_options=gs.options.RigidOptions(integrator=gs.integrator.${integrator})`}
        {"\n"}franka.set_dofs_kp([{kp}] * franka.n_dofs){"\n"}franka.set_dofs_kv([{kv}] * franka.n_dofs)
        {limitValue !== null && `\nfranka.set_dofs_force_range([-${limitValue}] * franka.n_dofs, [${limitValue}] * franka.n_dofs)`}
      </div>
    </Frame>
  );
}
