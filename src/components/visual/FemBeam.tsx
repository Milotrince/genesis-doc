import { translate } from "@site/src/content/Translate";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Button } from "@site/src/runtime/Button";

import styles from "@site/src/runtime/styles/fem.module.css";
import Frame, { Choice, Slider } from "@site/src/runtime/Frame";
import visual from "@site/src/runtime/styles/visual.module.css";

// A 2D reduction of the FEM solver of Genesis World: linear triangles in place of linear tetrahedra, with the element
// quantities of 'kernel_add_elements' and 'func_element_J_F' in engine/solvers/fem_solver.py (B the inverse of the
// rest edge matrix, F = D B, a lumped mass of rho A / 3 per corner, forces -A P B^T) and the first Piola-Kirchhoff
// stress of each model in engine/materials/FEM/elastic.py. All three models step by substepped symplectic Euler with
// velocity damping (see 'substep'), short enough to stay stable, for the corotated one as well, which the engine runs
// under its implicit solver alone. The facts the figure shows are stated on docs/concepts/physics/soft-solvers/fem.mdx.
type Model = "linear" | "stable_neohookean" | "linear_corotated";

const NX = 20;
const NY = 4;
const LENGTH = 1;
const HEIGHT = 0.12;
const RHO = 1000;
const GRAVITY = 9.81;
// Velocity damping of the live simulation, in 1/s, applied as the explicit solver applies FEMOptions.damping
const DAMPING = 2;
const MAX_SUBSTEPS = 800;

type Mesh = {
  n: number;
  rest: Float64Array;
  tris: Int32Array;
  B: Float64Array;
  area: Float64Array;
  mass: Float64Array;
  hMin: number;
};

function buildMesh(): Mesh {
  const n = (NX + 1) * (NY + 1);
  const rest = new Float64Array(2 * n);
  for (let i = 0; i <= NX; i++) {
    for (let j = 0; j <= NY; j++) {
      const v = i * (NY + 1) + j;
      rest[2 * v] = (i * LENGTH) / NX;
      rest[2 * v + 1] = (j * HEIGHT) / NY;
    }
  }
  const tris: number[] = [];
  for (let i = 0; i < NX; i++) {
    for (let j = 0; j < NY; j++) {
      const a = i * (NY + 1) + j;
      const b = a + NY + 1;
      if ((i + j) % 2 === 0) {
        tris.push(a, b, b + 1, a, b + 1, a + 1);
      } else {
        tris.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const nt = tris.length / 3;
  const B = new Float64Array(4 * nt);
  const area = new Float64Array(nt);
  const mass = new Float64Array(n);
  for (let t = 0; t < nt; t++) {
    const i0 = tris[3 * t];
    const i1 = tris[3 * t + 1];
    const i2 = tris[3 * t + 2];
    const d00 = rest[2 * i0] - rest[2 * i2];
    const d10 = rest[2 * i0 + 1] - rest[2 * i2 + 1];
    const d01 = rest[2 * i1] - rest[2 * i2];
    const d11 = rest[2 * i1 + 1] - rest[2 * i2 + 1];
    const det = d00 * d11 - d01 * d10;
    B[4 * t] = d11 / det;
    B[4 * t + 1] = -d01 / det;
    B[4 * t + 2] = -d10 / det;
    B[4 * t + 3] = d00 / det;
    area[t] = Math.abs(det) / 2;
    for (const v of [i0, i1, i2]) {
      mass[v] += (RHO * area[t]) / 3;
    }
  }
  return { n, rest, tris: Int32Array.from(tris), B, area, mass, hMin: Math.min(LENGTH / NX, HEIGHT / NY) / Math.SQRT2 };
}

const MESH = buildMesh();
const N_TRIS = MESH.area.length;
const TIP = NX * (NY + 1) + NY / 2;

type Params = { model: Model; E: number; nu: number; load: number };
type State = { x: Float64Array; v: Float64Array };
type Grab = { v: number; x: number; y: number };

function lame(E: number, nu: number) {
  return { mu: E / (2 * (1 + nu)), lam: (E * nu) / ((1 + nu) * (1 - 2 * nu)) };
}

/** A substep that resolves the fastest elastic wave across the smallest element, as explicit integration needs. */
function stableDt({ model, E, nu }: Params) {
  const { mu, lam } = lame(E, nu);
  const lamStiff = model === "stable_neohookean" ? lam + mu : lam;
  return (0.25 * MESH.hMin) / Math.sqrt((lamStiff + 2 * mu) / RHO);
}

const FORCE = new Float64Array(2 * MESH.n);

/**
 * One substep of symplectic Euler, in the order of the explicit FEM solver: elastic and external forces into the
 * velocity, the velocity decay exp(-dt damping), gravity, then the position from the new velocity. A dragged vertex
 * follows a critically damped spring integrated by backward Euler, as the soft vertex constraints of the solver do.
 * The left column of vertices is clamped.
 */
function substep(s: State, { model, E, nu, load }: Params, dt: number, damping: number, grab: Grab | null) {
  const { mu, lam } = lame(E, nu);
  const { tris, B, area, mass, rest, n } = MESH;
  const x = s.x;
  FORCE.fill(0);
  for (let t = 0; t < N_TRIS; t++) {
    const i0 = tris[3 * t];
    const i1 = tris[3 * t + 1];
    const i2 = tris[3 * t + 2];
    const d00 = x[2 * i0] - x[2 * i2];
    const d10 = x[2 * i0 + 1] - x[2 * i2 + 1];
    const d01 = x[2 * i1] - x[2 * i2];
    const d11 = x[2 * i1 + 1] - x[2 * i2 + 1];
    const b00 = B[4 * t];
    const b01 = B[4 * t + 1];
    const b10 = B[4 * t + 2];
    const b11 = B[4 * t + 3];
    const f00 = d00 * b00 + d01 * b10;
    const f01 = d00 * b01 + d01 * b11;
    const f10 = d10 * b00 + d11 * b10;
    const f11 = d10 * b01 + d11 * b11;
    let p00: number;
    let p01: number;
    let p10: number;
    let p11: number;
    if (model === "linear") {
      // func_linear_stress: P = mu (F + F^T - 2 I) + lam tr(F - I) I
      const tr = f00 + f11 - 2;
      p00 = mu * (2 * f00 - 2) + lam * tr;
      p01 = mu * (f01 + f10);
      p10 = p01;
      p11 = mu * (2 * f11 - 2) + lam * tr;
    } else if (model === "stable_neohookean") {
      // func_stable_neohookean_stress: P = mu F + lam' (J - alpha) dJ/dF, lam' = lam + mu, alpha = 1 + mu / lam'
      const lamShifted = lam + mu;
      const alpha = 1 + mu / lamShifted;
      const k = lamShifted * (f00 * f11 - f01 * f10 - alpha);
      p00 = mu * f00 + k * f11;
      p01 = mu * f01 - k * f10;
      p10 = mu * f10 - k * f01;
      p11 = mu * f11 + k * f00;
    } else {
      // func_linear_corotated_energy_gradient: P = 2 mu R eps + lam tr(eps) R, eps = sym(R^T F) - I, with R the
      // rotation of the polar decomposition of F at the start of the substep, closed-form in 2D
      const theta = Math.atan2(f10 - f01, f00 + f11);
      const c = Math.cos(theta);
      const sn = Math.sin(theta);
      const e00 = c * f00 + sn * f10 - 1;
      const e11 = -sn * f01 + c * f11 - 1;
      const e01 = 0.5 * (c * f01 + sn * f11 - sn * f00 + c * f10);
      const tr = e00 + e11;
      const g00 = 2 * mu * e00 + lam * tr;
      const g01 = 2 * mu * e01;
      const g11 = 2 * mu * e11 + lam * tr;
      p00 = c * g00 - sn * g01;
      p01 = c * g01 - sn * g11;
      p10 = sn * g00 + c * g01;
      p11 = sn * g01 + c * g11;
    }
    const a = -area[t];
    const h00 = a * (p00 * b00 + p01 * b01);
    const h01 = a * (p00 * b10 + p01 * b11);
    const h10 = a * (p10 * b00 + p11 * b01);
    const h11 = a * (p10 * b10 + p11 * b11);
    FORCE[2 * i0] += h00;
    FORCE[2 * i0 + 1] += h10;
    FORCE[2 * i1] += h01;
    FORCE[2 * i1 + 1] += h11;
    FORCE[2 * i2] -= h00 + h01;
    FORCE[2 * i2 + 1] -= h10 + h11;
  }
  const tipForce = (load * RHO * GRAVITY * LENGTH * HEIGHT) / (NY + 1);
  for (let j = 0; j <= NY; j++) {
    FORCE[2 * (NX * (NY + 1) + j) + 1] -= tipForce;
  }
  const decay = Math.exp(-dt * damping);
  for (let i = 0; i < n; i++) {
    s.v[2 * i] = (s.v[2 * i] + (dt * FORCE[2 * i]) / mass[i]) * decay;
    s.v[2 * i + 1] = (s.v[2 * i + 1] + (dt * FORCE[2 * i + 1]) / mass[i]) * decay - dt * GRAVITY;
  }
  if (grab) {
    const m = mass[grab.v];
    const k = 400 * m;
    const dtDampingStiffness = dt * 2 * Math.sqrt(k * m) + dt * dt * k;
    const target = [grab.x, grab.y];
    for (let d = 0; d < 2; d++) {
      const error = x[2 * grab.v + d] - target[d];
      s.v[2 * grab.v + d] -= (dtDampingStiffness * s.v[2 * grab.v + d] + dt * k * error) / (m + dtDampingStiffness);
    }
  }
  for (let i = 0; i < 2 * n; i++) {
    x[i] += dt * s.v[i];
  }
  for (let j = 0; j <= NY; j++) {
    x[2 * j] = rest[2 * j];
    x[2 * j + 1] = rest[2 * j + 1];
    s.v[2 * j] = 0;
    s.v[2 * j + 1] = 0;
  }
}

function restState(): State {
  return { x: Float64Array.from(MESH.rest), v: new Float64Array(2 * MESH.n) };
}

/** The static equilibrium, by damped relaxation from the straight beam over a few periods of its first mode. */
function relax(params: Params): State {
  const s = restState();
  const omega = 3.516 * Math.sqrt((params.E * HEIGHT * HEIGHT) / (12 * RHO * LENGTH ** 4));
  const dt = stableDt(params);
  const steps = Math.min(30000, Math.ceil(8 / omega / dt));
  for (let i = 0; i < steps; i++) {
    substep(s, params, dt, 2 * omega, null);
  }
  return s;
}

/** The area ratio J = det F of each triangle. */
function areaRatios(x: Float64Array): Float64Array {
  const { tris, B } = MESH;
  const J = new Float64Array(N_TRIS);
  for (let t = 0; t < N_TRIS; t++) {
    const i0 = tris[3 * t];
    const i1 = tris[3 * t + 1];
    const i2 = tris[3 * t + 2];
    const detD =
      (x[2 * i0] - x[2 * i2]) * (x[2 * i1 + 1] - x[2 * i2 + 1]) -
      (x[2 * i1] - x[2 * i2]) * (x[2 * i0 + 1] - x[2 * i2 + 1]);
    J[t] = detD * (B[4 * t] * B[4 * t + 3] - B[4 * t + 1] * B[4 * t + 2]);
  }
  return J;
}

const W = 480;
const H = 330;
const SCALE = 260;
const X0 = 60;
const Y0 = 40;
const sx = (x: number) => X0 + SCALE * x;
const sy = (y: number) => Y0 + SCALE * (HEIGHT - y);

function trianglePoints(x: Float64Array, t: number): string {
  let points = "";
  for (let k = 0; k < 3; k++) {
    const v = MESH.tris[3 * t + k];
    points += `${sx(x[2 * v]).toFixed(1)},${sy(x[2 * v + 1]).toFixed(1)} `;
  }
  return points;
}

/** A fill from J: coral where the triangle grew, the info color where it shrank, full strength at 30%. */
function triangleFill(J: number): string {
  const amount = Math.min(1, Math.abs(J - 1) / 0.3);
  const color = J > 1 ? "var(--color-chart-red-6)" : "var(--color-fg-info)";
  return `color-mix(in srgb, ${color} ${(amount * 85).toFixed(0)}%, var(--color-surface))`;
}

type Readout = { drop: number; area: number };

function readout(x: Float64Array): Readout {
  const J = areaRatios(x);
  let total = 0;
  let total0 = 0;
  for (let t = 0; t < N_TRIS; t++) {
    total += J[t] * MESH.area[t];
    total0 += MESH.area[t];
  }
  return { drop: MESH.rest[2 * TIP + 1] - x[2 * TIP + 1], area: total / total0 - 1 };
}

const formatE = (E: number) => Number(E.toPrecision(2)).toExponential().replace("e+", "e");

const DEFAULTS: Params = { model: "linear", E: 1e6, nu: 0.2, load: 0 };

/** A clamped beam of linear triangles under gravity and a tip load, with the three elastic models of FEM.Elastic. */
export default function FemBeam() {
  const [model, setModel] = useState<Model>(DEFAULTS.model);
  const [eExp, setEExp] = useState(Math.log10(DEFAULTS.E));
  const [nu, setNu] = useState(DEFAULTS.nu);
  const [load, setLoad] = useState(DEFAULTS.load);
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(false);
  const E = Number((10 ** eExp).toPrecision(2));
  const params = useMemo<Params>(() => ({ model, E, nu, load }), [model, E, nu, load]);
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const initial = useMemo(() => relax(DEFAULTS), []);
  const stateRef = useRef<State>(initial);
  const [info, setInfo] = useState<Readout>(() => readout(initial.x));
  const initialJ = useMemo(() => areaRatios(initial.x), [initial]);

  const svgRef = useRef<SVGSVGElement>(null);
  const figureRef = useRef<HTMLDivElement>(null);
  const trisRef = useRef<(SVGPolygonElement | null)[]>([]);
  const grabRef = useRef<Grab | null>(null);

  const draw = useCallback(() => {
    const x = stateRef.current.x;
    const J = areaRatios(x);
    trisRef.current.forEach((polygon, t) => {
      if (polygon) {
        polygon.setAttribute("points", trianglePoints(x, t));
        polygon.style.fill = triangleFill(J[t]);
      }
    });
    setInfo(readout(x));
  }, []);

  useEffect(() => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPlaying(true);
    }
    const node = figureRef.current;
    if (!node) {
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // A paused figure jumps to the static equilibrium of the parameters the reader changes.
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const relaxedParams = useRef(DEFAULTS);
  useEffect(() => {
    if (params === relaxedParams.current || playingRef.current) {
      return;
    }
    relaxedParams.current = params;
    stateRef.current = relax(params);
    draw();
  }, [params, draw]);

  useEffect(() => {
    if (!playing || !visible) {
      return;
    }
    let frame = 0;
    let last = performance.now();
    let count = 0;
    const tick = (now: number) => {
      const elapsed = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      const p = paramsRef.current;
      const n = Math.min(MAX_SUBSTEPS, Math.ceil(elapsed / stableDt(p)));
      const dt = Math.min(stableDt(p), elapsed / Math.max(n, 1));
      for (let i = 0; i < n; i++) {
        substep(stateRef.current, p, dt, DAMPING, grabRef.current);
      }
      const x = stateRef.current.x;
      const J = areaRatios(x);
      trisRef.current.forEach((polygon, t) => {
        if (polygon) {
          polygon.setAttribute("points", trianglePoints(x, t));
          polygon.style.fill = triangleFill(J[t]);
        }
      });
      if (count++ % 8 === 0) {
        setInfo(readout(x));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, visible]);

  const toSim = (event: PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    const matrix = svg?.getScreenCTM();
    if (!svg || !matrix) {
      return null;
    }
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return { x: (point.x - X0) / SCALE, y: HEIGHT - (point.y - Y0) / SCALE };
  };

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    const target = toSim(event);
    if (!target) {
      return;
    }
    const x = stateRef.current.x;
    let best = -1;
    let bestDist = 30 / SCALE;
    for (let v = NY + 1; v < MESH.n; v++) {
      const dist = Math.hypot(x[2 * v] - target.x, x[2 * v + 1] - target.y);
      if (dist < bestDist) {
        best = v;
        bestDist = dist;
      }
    }
    if (best < 0) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    grabRef.current = { v: best, ...target };
    setPlaying(true);
  };

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const grab = grabRef.current;
    const target = toSim(event);
    if (grab && target) {
      grabRef.current = { v: grab.v, ...target };
    }
  };

  const onPointerUp = () => {
    grabRef.current = null;
  };

  const release = () => {
    stateRef.current = restState();
    draw();
    setPlaying(true);
  };

  const title = translate({ id: "fem.title" });
  const tipX = sx(LENGTH);
  const tipY = sy(stateRef.current.x[2 * TIP + 1]);

  return (
    <Frame
      title={title}
      caption={translate({ id: "fem.caption" })}
      controls={
        <>
          <Choice
            label={translate({ id: "fem.model" })}
            value={model}
            options={[
              { value: "linear", label: "linear" },
              { value: "stable_neohookean", label: "stable_neohookean" },
              { value: "linear_corotated", label: "linear_corotated" },
            ]}
            onChange={setModel}
          />
          <Slider
            label="E"
            value={eExp}
            min={5.3}
            max={6.7}
            step={0.02}
            onChange={setEExp}
            format={() => `${formatE(E)} Pa`}
          />
          <Slider label="nu" value={nu} min={0} max={0.45} step={0.01} onChange={setNu} format={(v) => v.toFixed(2)} />
          <Slider
            label={translate({ id: "fem.load" })}
            value={load}
            min={0}
            max={2}
            step={0.05}
            onChange={setLoad}
            format={(v) => `${v.toFixed(2)} ×`}
          />
          <div className={styles.buttons}>
            <Button variant="secondary" size="sm" onClick={() => setPlaying(!playing)}>
              {playing
                ? translate({ id: "fem.pause" })
                : translate({ id: "fem.play" })}
            </Button>
            <Button variant="secondary" size="sm" onClick={release}>
              {translate({ id: "fem.release" })}
            </Button>
          </div>
        </>
      }
    >
      <div ref={figureRef}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={translate({ id: "fem.label" })}
          className={styles.canvas}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <defs>
            <pattern id="fem-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="6" className={styles.hatch} />
            </pattern>
            <clipPath id="fem-clip">
              <rect x={0} y={0} width={W} height={H} />
            </clipPath>
          </defs>
          <rect x={X0 - 18} y={Y0 - 30} width={18} height={SCALE * HEIGHT + 60} fill="url(#fem-hatch)" />
          <line x1={X0} y1={Y0 - 30} x2={X0} y2={Y0 + SCALE * HEIGHT + 30} className={visual.edge} />
          <rect x={X0} y={Y0} width={SCALE * LENGTH} height={SCALE * HEIGHT} className={styles.rest} />
          <g clipPath="url(#fem-clip)">
            {Array.from({ length: N_TRIS }, (_, t) => (
              <polygon
                key={t}
                ref={(node) => {
                  trisRef.current[t] = node;
                }}
                points={trianglePoints(initial.x, t)}
                style={{ fill: triangleFill(initialJ[t]) }}
                className={styles.tri}
              />
            ))}
          </g>
          {load > 0 && (
            <line
              x1={tipX + 14}
              y1={Math.min(tipY, H - 30) - 10 - 40 * load}
              x2={tipX + 14}
              y2={Math.min(tipY, H - 30) - 6}
              className={styles.arrow}
              markerEnd="url(#fem-arrow)"
            />
          )}
          <defs>
            <marker id="fem-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" className={styles.arrowHead} />
            </marker>
          </defs>
        </svg>
      </div>
      <div className={styles.legend}>
        <span>
          <span className={`${styles.swatch} ${styles.swatchGrow}`} />
          {translate({ id: "fem.legend.grow" })}
        </span>
        <span>
          <span className={`${styles.swatch} ${styles.swatchShrink}`} />
          {translate({ id: "fem.legend.shrink" })}
        </span>
        <span>
          <span className={`${styles.swatch} ${styles.swatchRest}`} />
          {translate({ id: "fem.legend.rest" })}
        </span>
      </div>
      <div className={visual.info} aria-live="polite">
        {translate(
          { id: "fem.readout" },
          {
            drop: info.drop.toFixed(2),
            area: `${info.area >= 0 ? "+" : ""}${(info.area * 100).toFixed(1)}%`,
          },
        )}{" "}
        {model === "linear"
          ? translate({ id: "fem.note.linear" })
          : model === "stable_neohookean"
            ? translate({ id: "fem.note.snh" })
            : translate({ id: "fem.note.corotated" })}
      </div>
      <div className={visual.codeLine}>
        {`material=gs.materials.FEM.Elastic(E=${formatE(E)}, nu=${nu}, model="${model}")`}
        {model === "linear_corotated" && "\nfem_options=gs.options.FEMOptions(use_implicit_solver=True)"}
      </div>
    </Frame>
  );
}
