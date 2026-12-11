import { translate } from "@site/src/content/Translate";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Button } from "@site/src/runtime/Button";

import Frame, { Choice, Slider } from "@site/src/runtime/Frame";
import styles from "@site/src/runtime/styles/pbd.module.css";
import visual from "@site/src/runtime/styles/visual.module.css";

// A 2D reduction of the PBD solver of genesis-world, engine/solvers/pbd_solver.py: the prediction of
// kernel_apply_external_force, the stretch projection of kernel_solve_stretch, the bending projection of
// kernel_solve_bending and the velocity of kernel_compute_velocity, with the defaults of
// engine/materials/PBD/cloth.py. The facts this figure shows are stated in docs/concepts/physics/soft-solvers/pbd.mdx.

type Scene = "sheet" | "strand";

const STEP_DT = 0.01;
const GRAVITY = -9.81;
const RHO = 4.0;
const AIR_RESISTANCE = 1e-3;
const STRETCH_RELAXATION = 0.3;
const BENDING_RELAXATION = 0.1;
const EPS = 1e-12;
const STRAIN_SHOWN = 0.01;
const PICK_RADIUS = 0.08;

const W = 560;
const H = 300;
const SCALE = 360;
const ORIGIN_X = W / 2;
const ORIGIN_Y = 30;

// The leftmost position of a compliance slider stands for a compliance of zero.
const EXP_ZERO = -9;

type Params = { stretchCompliance: number; bendingCompliance: number; iterations: number; substeps: number };

type Model = {
  n: number;
  mass: number;
  restPos: Float64Array;
  edges: Int32Array;
  edgesLenRest: Float64Array;
  // Triples (b, a, c) of the strand, a being the particle between b and c.
  joints: Int32Array;
  isPinned: Uint8Array;
};

type State = {
  pos: Float64Array;
  vel: Float64Array;
  ipos: Float64Array;
  dpos: Float64Array;
  isFree: Uint8Array;
  dragged: number;
  target: [number, number];
};

/**
 * Build a sheet seen face-on, pinned at its two top corners, or a sheet seen side-on, which reduces to a strand clamped
 * at its left end. A joint of the strand is an inner edge of the sheet seen end-on, so the angle between its two
 * segments is the dihedral angle between the two faces of that inner edge.
 */
function buildModel(scene: Scene): Model {
  const pos: number[] = [];
  const edges: number[] = [];
  const joints: number[] = [];
  const pinned: number[] = [];
  let area: number;
  if (scene === "sheet") {
    const cols = 17;
    const rows = 11;
    const width = 1.0;
    const height = 0.6;
    area = width * height;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        pos.push(-width / 2 + (c * width) / (cols - 1), -(r * height) / (rows - 1));
      }
    }
    const id = (r: number, c: number) => r * cols + c;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (c + 1 < cols) edges.push(id(r, c), id(r, c + 1));
        if (r + 1 < rows) edges.push(id(r, c), id(r + 1, c));
        if (c + 1 < cols && r + 1 < rows) {
          if ((r + c) % 2 === 0) edges.push(id(r, c), id(r + 1, c + 1));
          else edges.push(id(r, c + 1), id(r + 1, c));
        }
      }
    }
    pinned.push(id(0, 0), id(0, cols - 1));
  } else {
    const count = 16;
    const length = 0.6;
    const depth = 0.1;
    area = length * depth;
    for (let i = 0; i < count; i++) pos.push(-length / 2 + (i * length) / (count - 1), -0.05);
    for (let i = 0; i + 1 < count; i++) edges.push(i, i + 1);
    for (let i = 1; i + 1 < count; i++) joints.push(i - 1, i, i + 1);
    pinned.push(0, 1);
  }
  const n = pos.length / 2;
  const restPos = Float64Array.from(pos);
  const edgesArr = Int32Array.from(edges);
  const edgesLenRest = new Float64Array(edges.length / 2);
  for (let e = 0; e < edgesLenRest.length; e++) {
    const i = edgesArr[2 * e];
    const j = edgesArr[2 * e + 1];
    edgesLenRest[e] = Math.hypot(restPos[2 * i] - restPos[2 * j], restPos[2 * i + 1] - restPos[2 * j + 1]);
  }
  const isPinned = new Uint8Array(n);
  for (const i of pinned) isPinned[i] = 1;
  // The mass of a cloth entity is rho times its area, shared equally by its particles.
  return { n, mass: (RHO * area) / n, restPos, edges: edgesArr, edgesLenRest, joints: Int32Array.from(joints), isPinned };
}

function initState(model: Model): State {
  const isFree = new Uint8Array(model.n);
  for (let i = 0; i < model.n; i++) isFree[i] = model.isPinned[i] ? 0 : 1;
  return {
    pos: Float64Array.from(model.restPos),
    vel: new Float64Array(2 * model.n),
    ipos: Float64Array.from(model.restPos),
    dpos: new Float64Array(2 * model.n),
    isFree,
    dragged: -1,
    target: [0, 0],
  };
}

/** Apply the corrections accumulated by one iteration to the free particles, then clear them. */
function applyDpos(model: Model, state: State) {
  const { pos, dpos, isFree } = state;
  for (let i = 0; i < model.n; i++) {
    if (isFree[i]) {
      pos[2 * i] += dpos[2 * i];
      pos[2 * i + 1] += dpos[2 * i + 1];
    }
    dpos[2 * i] = 0;
    dpos[2 * i + 1] = 0;
  }
}

function substep(model: Model, state: State, params: Params, dt: number) {
  const { pos, vel, ipos, dpos, isFree } = state;
  const w = (i: number) => isFree[i] / model.mass;

  // Prediction: gravity and the quadratic air drag of a cloth change the velocity, which moves the particle.
  for (let i = 0; i < model.n; i++) {
    ipos[2 * i] = pos[2 * i];
    ipos[2 * i + 1] = pos[2 * i + 1];
    if (isFree[i]) {
      let vx = vel[2 * i];
      let vy = vel[2 * i + 1] + GRAVITY * dt;
      const drag = (AIR_RESISTANCE * Math.hypot(vx, vy) * dt) / model.mass;
      vx -= drag * vx;
      vy -= drag * vy;
      vel[2 * i] = vx;
      vel[2 * i + 1] = vy;
    }
    pos[2 * i] += vel[2 * i] * dt;
    pos[2 * i + 1] += vel[2 * i + 1] * dt;
  }
  // The pointer moves the dragged particle, as a rigid link moves a particle attached to it.
  if (state.dragged >= 0) {
    pos[2 * state.dragged] = state.target[0];
    pos[2 * state.dragged + 1] = state.target[1];
  }

  // Stretch: C = |x1 - x2| - L, and each edge moves its particles by -C / (w1 + w2 + alpha) along the edge, scaled by
  // the relaxation. The corrections of all edges add up before they apply, once per iteration.
  const dtSq = dt * dt;
  const alphaStretch = params.stretchCompliance / dtSq;
  for (let it = 0; it < params.iterations; it++) {
    for (let e = 0; e < model.edgesLenRest.length; e++) {
      const i = model.edges[2 * e];
      const j = model.edges[2 * e + 1];
      const w1 = w(i);
      const w2 = w(j);
      // Neither particle moves, so the correction is discarded anyway.
      if (w1 + w2 + alphaStretch <= 0) continue;
      const nx = pos[2 * i] - pos[2 * j];
      const ny = pos[2 * i + 1] - pos[2 * j + 1];
      const len = Math.sqrt(nx * nx + ny * ny + EPS);
      const C = len - model.edgesLenRest[e];
      const s = (-C / (w1 + w2 + alphaStretch) / len) * STRETCH_RELAXATION;
      dpos[2 * i] += s * nx * w1;
      dpos[2 * i + 1] += s * ny * w1;
      dpos[2 * j] -= s * nx * w2;
      dpos[2 * j + 1] -= s * ny * w2;
    }
    applyDpos(model, state);
  }

  // Bending: C = acos(d) - pi, with d the cosine of the angle at the joint, zero for a straight strand (a flat sheet).
  // Each particle moves by w sqrt(1 - d^2) C / (sum w |grad d|^2 + alpha) grad d, scaled by the relaxation.
  if (model.joints.length > 0) {
    const alphaBending = params.bendingCompliance / dtSq;
    for (let it = 0; it < params.iterations; it++) {
      for (let k = 0; k < model.joints.length; k += 3) {
        const b = model.joints[k];
        const a = model.joints[k + 1];
        const c = model.joints[k + 2];
        const ux = pos[2 * b] - pos[2 * a];
        const uy = pos[2 * b + 1] - pos[2 * a + 1];
        const vx = pos[2 * c] - pos[2 * a];
        const vy = pos[2 * c + 1] - pos[2 * a + 1];
        const lu = Math.sqrt(ux * ux + uy * uy + EPS);
        const lv = Math.sqrt(vx * vx + vy * vy + EPS);
        const d = Math.max(-1, Math.min(1, (ux * vx + uy * vy) / (lu * lv)));
        const gbx = (vx / lv - (d * ux) / lu) / lu;
        const gby = (vy / lv - (d * uy) / lu) / lu;
        const gcx = (ux / lu - (d * vx) / lv) / lv;
        const gcy = (uy / lu - (d * vy) / lv) / lv;
        const gax = -gbx - gcx;
        const gay = -gby - gcy;
        const sumWq = w(a) * (gax * gax + gay * gay) + w(b) * (gbx * gbx + gby * gby) + w(c) * (gcx * gcx + gcy * gcy);
        // A straight joint with zero compliance has no gradient and no violation to correct.
        if (sumWq + alphaBending <= EPS) continue;
        const C = Math.acos(d) - Math.PI;
        const s = ((Math.sqrt(1 - d * d) * C) / (sumWq + alphaBending)) * BENDING_RELAXATION;
        dpos[2 * a] += w(a) * s * gax;
        dpos[2 * a + 1] += w(a) * s * gay;
        dpos[2 * b] += w(b) * s * gbx;
        dpos[2 * b + 1] += w(b) * s * gby;
        dpos[2 * c] += w(c) * s * gcx;
        dpos[2 * c + 1] += w(c) * s * gcy;
      }
      applyDpos(model, state);
    }
  }

  // The velocity is the displacement over the substep, which carries the corrections into the next substep.
  for (let i = 0; i < 2 * model.n; i++) vel[i] = (pos[i] - ipos[i]) / dt;
}

const fromExp = (exponent: number) => (exponent <= EXP_ZERO ? 0 : Number((10 ** exponent).toPrecision(2)));
const formatCompliance = (value: number) => String(value);
const toX = (x: number) => ORIGIN_X + x * SCALE;
const toY = (y: number) => ORIGIN_Y - y * SCALE;

/** A cloth simulated by the PBD model in 2D: drag a particle, and change the compliances, iterations and substeps. */
export default function PbdCloth() {
  const [scene, setScene] = useState<Scene>("sheet");
  const [stretchExp, setStretchExp] = useState(-7);
  const [bendingExp, setBendingExp] = useState(-5);
  const [iterations, setIterations] = useState(4);
  const [substeps, setSubsteps] = useState(10);
  const [playing, setPlaying] = useState(false);
  const [, setFrame] = useState(0);
  const isVisibleRef = useRef(true);
  const svgRef = useRef<SVGSVGElement>(null);
  const [initial] = useState(() => {
    const model = buildModel("sheet");
    return { model, state: initState(model) };
  });
  const modelRef = useRef<Model>(initial.model);
  const stateRef = useRef<State>(initial.state);

  const params: Params = {
    stretchCompliance: fromExp(stretchExp),
    bendingCompliance: fromExp(bendingExp),
    iterations,
    substeps,
  };
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const reset = (next: Scene) => {
    modelRef.current = buildModel(next);
    stateRef.current = initState(modelRef.current);
    setFrame((f) => f + 1);
  };

  useEffect(() => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPlaying(true);
    }
    const svg = svgRef.current;
    if (!svg) {
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      isVisibleRef.current = entry.isIntersecting;
    });
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) {
      return;
    }
    let raf = 0;
    let last = performance.now();
    let pending = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const elapsed = Math.min(now - last, 50) / 1000;
      last = now;
      if (!isVisibleRef.current) {
        return;
      }
      pending += elapsed;
      const p = paramsRef.current;
      const dt = STEP_DT / p.substeps;
      let steps = 0;
      while (pending >= STEP_DT && steps < 3) {
        for (let k = 0; k < p.substeps; k++) substep(modelRef.current, stateRef.current, p, dt);
        pending -= STEP_DT;
        steps++;
      }
      if (steps > 0) {
        setFrame((f) => f + 1);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const toWorld = (event: PointerEvent<SVGSVGElement>): [number, number] | null => {
    const svg = svgRef.current;
    const matrix = svg?.getScreenCTM();
    if (!svg || !matrix) {
      return null;
    }
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return [(point.x - ORIGIN_X) / SCALE, (ORIGIN_Y - point.y) / SCALE];
  };

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    const world = toWorld(event);
    if (!world) {
      return;
    }
    const { pos, isFree } = stateRef.current;
    let best = -1;
    let bestDist = PICK_RADIUS;
    for (let i = 0; i < modelRef.current.n; i++) {
      const dist = Math.hypot(pos[2 * i] - world[0], pos[2 * i + 1] - world[1]);
      if (dist < bestDist) {
        best = i;
        bestDist = dist;
      }
    }
    if (best < 0) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    const state = stateRef.current;
    state.dragged = best;
    state.target = world;
    isFree[best] = 0;
    setPlaying(true);
  };

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const state = stateRef.current;
    const world = state.dragged >= 0 ? toWorld(event) : null;
    if (world) {
      state.target = world;
    }
  };

  const onPointerUp = () => {
    const state = stateRef.current;
    if (state.dragged >= 0) {
      // A pinned particle stays pinned where it was dropped, any other one moves freely again.
      state.isFree[state.dragged] = modelRef.current.isPinned[state.dragged] ? 0 : 1;
      state.dragged = -1;
    }
  };

  const model = modelRef.current;
  const state = stateRef.current;
  const { pos } = state;
  const edgesStrain = Array.from(model.edgesLenRest, (lenRest, e) => {
    const i = model.edges[2 * e];
    const j = model.edges[2 * e + 1];
    return Math.hypot(pos[2 * i] - pos[2 * j], pos[2 * i + 1] - pos[2 * j + 1]) / lenRest - 1;
  });
  const strainMax = Math.max(0, ...edgesStrain);

  const title = translate({ id: "pbd.title" });
  const ariaLabel = translate({ id: "pbd.aria" });

  return (
    <Frame
      title={title}
      caption={translate({ id: "pbd.caption" })}
      controls={
        <>
          <Choice
            label={translate({ id: "pbd.view" })}
            value={scene}
            options={[
              { value: "sheet", label: translate({ id: "pbd.view.sheet" }) },
              { value: "strand", label: translate({ id: "pbd.view.strand" }) },
            ]}
            onChange={(next) => {
              setScene(next);
              reset(next);
            }}
          />
          <Slider
            label="stretch_compliance"
            value={stretchExp}
            min={EXP_ZERO}
            max={-2}
            step={0.25}
            onChange={setStretchExp}
            format={() => formatCompliance(params.stretchCompliance)}
          />
          {scene === "strand" && (
            <Slider
              label="bending_compliance"
              value={bendingExp}
              min={EXP_ZERO}
              max={0}
              step={0.25}
              onChange={setBendingExp}
              format={() => formatCompliance(params.bendingCompliance)}
            />
          )}
          <Slider
            label={translate({ id: "pbd.iterations" })}
            value={iterations}
            min={1}
            max={32}
            step={1}
            onChange={setIterations}
          />
          <Slider
            label="substeps"
            value={substeps}
            min={1}
            max={20}
            step={1}
            onChange={setSubsteps}
          />
        </>
      }
    >
      <div className={styles.stage}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={ariaLabel}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {edgesStrain.map((strain, e) => {
            const i = model.edges[2 * e];
            const j = model.edges[2 * e + 1];
            return (
              <line
                key={e}
                x1={toX(pos[2 * i])}
                y1={toY(pos[2 * i + 1])}
                x2={toX(pos[2 * j])}
                y2={toY(pos[2 * j + 1])}
                className={strain > STRAIN_SHOWN ? styles.edgeStretched : styles.edge}
              />
            );
          })}
          {Array.from({ length: model.n }, (_, i) => {
            const isPinned = model.isPinned[i] === 1;
            const isDragged = state.dragged === i;
            if (scene === "sheet" && !isPinned && !isDragged) {
              return null;
            }
            const className = isDragged ? styles.dragged : isPinned ? styles.pinned : styles.particle;
            return (
              <circle
                key={i}
                cx={toX(pos[2 * i])}
                cy={toY(pos[2 * i + 1])}
                r={isPinned || isDragged ? 4.5 : 2.5}
                className={className}
              />
            );
          })}
        </svg>
      </div>
      <div className={styles.buttons}>
        <Button variant="secondary" size="sm" onClick={() => setPlaying((value) => !value)}>
          {playing
            ? translate({ id: "pbd.pause" })
            : translate({ id: "pbd.play" })}
        </Button>
        <Button variant="secondary" size="sm" onClick={() => reset(scene)}>
          {translate({ id: "pbd.reset" })}
        </Button>
        <span className={styles.hint}>
          {translate({ id: "pbd.hint" })}
        </span>
      </div>
      <div className={visual.info}>
        <strong>{(strainMax * 100).toFixed(1)}%</strong>
        {": "}
        {translate({ id: "pbd.strain" })}
      </div>
      <div className={visual.codeLine}>
        {`sim_options=gs.options.SimOptions(dt=${STEP_DT}, substeps=${substeps})`}
        {`\npbd_options=gs.options.PBDOptions(max_stretch_solver_iterations=${iterations}, max_bending_solver_iterations=${iterations})`}
        {`\nmaterial=gs.materials.PBD.Cloth(stretch_compliance=${formatCompliance(params.stretchCompliance)}, bending_compliance=${formatCompliance(params.bendingCompliance)})`}
      </div>
    </Frame>
  );
}
