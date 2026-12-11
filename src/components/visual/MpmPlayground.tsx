import { translate } from "@site/src/content/Translate";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@site/src/runtime/Button";

import Frame, { Choice, Slider } from "@site/src/runtime/Frame";
import styles from "@site/src/runtime/styles/mpm.module.css";
import visual from "@site/src/runtime/styles/visual.module.css";

// A 2D reduction of the MPM solver of Genesis World, which docs/concepts/physics/soft-solvers/mpm.mdx states in full. The
// substep follows engine/solvers/mpm_solver.py and the grid update kernel_mpm_grid_op of engine/couplers/
// legacy_coupler.py. The constitutive models follow engine/materials/MPM/{base,elastic,elasto_plastic,sand,snow,
// liquid}.py, with the dimension 3 of their volumetric terms replaced by 2.

type Material = "Elastic" | "ElastoPlastic" | "Sand" | "Snow" | "Liquid";
type Params = {
  material: Material;
  model: "corotation" | "neohooken";
  useVonMises: boolean;
  E: number;
  nu: number;
  yieldStress: number;
  yieldLower: number;
  yieldHigher: number;
  frictionAngle: number;
  viscous: boolean;
  dt: number;
};

// The grid of MPMOptions(grid_density=64), over a box of 1 m by 0.625 m.
const GRID_DENSITY = 64;
const DX = 1 / GRID_DENSITY;
const INV_DX = GRID_DENSITY;
const CELLS_X = 64;
const CELLS_Y = 40;
const NX = CELLS_X + 1;
const NY = CELLS_Y + 1;
const WIDTH = CELLS_X * DX;
const HEIGHT = CELLS_Y * DX;
// The particles stay 3 cells away from the walls (boundary_padding of MPMSolver).
const PAD = 3 * DX;
// The default particle_size of MPMOptions, and its volume in 2D.
const PARTICLE_SIZE = (0.01 * 64) / GRID_DENSITY;
const P_VOL = PARTICLE_SIZE * PARTICLE_SIZE;
const RHO = 1000;
const P_MASS = P_VOL * RHO;
const GRAVITY = -9.81;
// A block of 0.3 m by 0.3 m, sampled one particle per particle_size.
const BLOCK = { x0: 0.35, y0: 0.15, size: 0.3 };
const N_SIDE = Math.round(BLOCK.size / PARTICLE_SIZE);
const N = N_SIDE * N_SIDE;
// A rigid floor coupled by the legacy coupler, with the default coup_friction, coup_softness and coup_restitution of
// gs.materials.Rigid. Its effect on a cell follows func_point_vel_after_collision_with_rigid_geom.
const FLOOR = 0.1;
const COUP_FRICTION = 0.1;
const COUP_SOFTNESS = 0.002;
const COUP_RESTITUTION = 0;
const INFLUENCE_MIN = 0.1;
// The substep MPMSolver suggests, 2e-2 * dx.
const SUGGESTED_DT = 2e-2 * DX;
const MAX_SUBSTEPS_PER_FRAME = 64;
const FRAME_TIME = 1 / 60;

const DEFAULT_E: Record<Material, number> = {
  Elastic: 3e5,
  ElastoPlastic: 1e6,
  Sand: 1e6,
  Snow: 1e6,
  Liquid: 1e6,
};

type Sim = {
  x: Float64Array;
  v: Float64Array;
  C: Float64Array;
  F: Float64Array;
  Jp: Float64Array;
  band: Uint8Array;
  gm: Float64Array;
  gv: Float64Array;
  t: number;
  diverged: boolean;
};

/** Fill the block with particles at rest, on a lattice, or uniformly at random as the 'random' sampler of sand and snow. */
function createSim(material: Material): Sim {
  const x = new Float64Array(2 * N);
  const band = new Uint8Array(N);
  const isRandom = material === "Sand" || material === "Snow";
  let seed = 12345;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < N_SIDE; i++) {
    for (let j = 0; j < N_SIDE; j++) {
      const k = i * N_SIDE + j;
      const px = BLOCK.x0 + (isRandom ? random() * BLOCK.size : (i + 0.5) * PARTICLE_SIZE);
      const py = BLOCK.y0 + (isRandom ? random() * BLOCK.size : (j + 0.5) * PARTICLE_SIZE);
      x[2 * k] = px;
      x[2 * k + 1] = py;
      band[k] = (Math.floor((px - BLOCK.x0) / 0.05) + Math.floor((py - BLOCK.y0) / 0.05)) % 2;
    }
  }
  const F = new Float64Array(4 * N);
  for (let k = 0; k < N; k++) {
    F[4 * k] = 1;
    F[4 * k + 3] = 1;
  }
  return {
    x,
    v: new Float64Array(2 * N),
    C: new Float64Array(4 * N),
    F,
    Jp: new Float64Array(N).fill(material === "Sand" ? 0 : 1),
    band,
    gm: new Float64Array(NX * NY),
    gv: new Float64Array(2 * NX * NY),
    t: 0,
    diverged: false,
  };
}

/** Advance the particles by one substep: deformation and stress, particle to grid, grid update, grid to particle. */
function substep(sim: Sim, p: Params) {
  const { x, v, C, F, Jp, gm, gv } = sim;
  const dt = p.dt;
  const lam0 = (p.E * p.nu) / ((1 + p.nu) * (1 - 2 * p.nu));
  // A liquid takes mu = 0 unless it is viscous.
  const mu0 = p.material === "Liquid" && !p.viscous ? 0 : p.E / (2 * (1 + p.nu));
  const stressScale = -dt * P_VOL * 4 * INV_DX * INV_DX;
  const sinPhi = Math.sin((p.frictionAngle * Math.PI) / 180);
  const alpha = Math.sqrt(2 / 3) * ((2 * sinPhi) / (3 - sinPhi));
  gm.fill(0);
  gv.fill(0);

  for (let k = 0; k < N; k++) {
    const c00 = C[4 * k], c01 = C[4 * k + 1], c10 = C[4 * k + 2], c11 = C[4 * k + 3];
    const F00 = F[4 * k], F01 = F[4 * k + 1], F10 = F[4 * k + 2], F11 = F[4 * k + 3];
    // F_tmp = (I + dt C) F
    const a00 = 1 + dt * c00, a01 = dt * c01, a10 = dt * c10, a11 = 1 + dt * c11;
    const f00 = a00 * F00 + a01 * F10, f01 = a00 * F01 + a01 * F11;
    const f10 = a10 * F00 + a11 * F10, f11 = a10 * F01 + a11 * F11;

    // F_tmp = U diag(s0, s1) V^T, with U and V proper rotations: the polar rotation, then the eigenvectors of the stretch.
    const px = f00 + f11, py = f10 - f01;
    const pn = Math.hypot(px, py);
    const rc = pn > 1e-12 ? px / pn : 1, rs = pn > 1e-12 ? py / pn : 0;
    const sa = rc * f00 + rs * f10, sb = rc * f01 + rs * f11, sd = -rs * f01 + rc * f11;
    const theta = 0.5 * Math.atan2(2 * sb, sa - sd);
    const vc = Math.cos(theta), vs = Math.sin(theta);
    let s0 = vc * vc * sa + 2 * vc * vs * sb + vs * vs * sd;
    let s1 = vs * vs * sa - 2 * vc * vs * sb + vc * vc * sd;
    const v00 = vc, v01 = -vs, v10 = vs, v11 = vc;
    const u00 = rc * v00 - rs * v10, u01 = rc * v01 - rs * v11;
    const u10 = rs * v00 + rc * v10, u11 = rs * v01 + rc * v11;
    const J = s0 * s1;
    const jp = Jp[k];

    // The return mapping of the material gives the new singular values, or the new F directly for a liquid.
    let isNewF = true;
    let jpNew = jp;
    let n00 = f00, n01 = f01, n10 = f10, n11 = f11;
    if (p.material === "Elastic") {
      isNewF = false;
    } else if (p.material === "ElastoPlastic" && p.useVonMises) {
      s0 = Math.max(s0, 0.05);
      s1 = Math.max(s1, 0.05);
      let e0 = Math.log(s0), e1 = Math.log(s1);
      const h0 = e0 - (e0 + e1) / 2, h1 = e1 - (e0 + e1) / 2;
      const hn = Math.sqrt(h0 * h0 + h1 * h1 + 1e-20);
      const dg = hn - p.yieldStress / (2 * mu0);
      if (dg > 0) {
        e0 -= (dg / hn) * h0;
        e1 -= (dg / hn) * h1;
        s0 = Math.exp(e0);
        s1 = Math.exp(e1);
      } else {
        isNewF = false;
      }
    } else if (p.material === "ElastoPlastic" || p.material === "Snow") {
      const c0 = Math.min(Math.max(s0, 1 - p.yieldLower), 1 + p.yieldHigher);
      const c1 = Math.min(Math.max(s1, 1 - p.yieldLower), 1 + p.yieldHigher);
      if (p.material === "Snow") {
        jpNew = jp * (s0 / c0) * (s1 / c1);
      }
      s0 = c0;
      s1 = c1;
    } else if (p.material === "Sand") {
      let e0 = Math.log(Math.max(Math.abs(s0), 1e-4)), e1 = Math.log(Math.max(Math.abs(s1), 1e-4));
      const tr = e0 + e1 + jp;
      const h0 = e0 - tr / 2, h1 = e1 - tr / 2;
      const hn = Math.sqrt(h0 * h0 + h1 * h1 + 1e-20);
      if (tr >= 0) {
        jpNew = tr;
        s0 = 1;
        s1 = 1;
      } else {
        jpNew = 0;
        const dg = Math.max(0, hn + ((2 * lam0 + 2 * mu0) / (2 * mu0)) * tr * alpha);
        s0 = Math.exp(e0 - (dg / hn) * h0);
        s1 = Math.exp(e1 - (dg / hn) * h1);
      }
    } else {
      // Liquid: F keeps its volume alone.
      isNewF = false;
      const r = Math.sqrt(J);
      n00 = r;
      n01 = 0;
      n10 = 0;
      n11 = r;
    }
    if (isNewF) {
      n00 = u00 * s0 * v00 + u01 * s1 * v01;
      n01 = u00 * s0 * v10 + u01 * s1 * v11;
      n10 = u10 * s0 * v00 + u11 * s1 * v01;
      n11 = u10 * s0 * v10 + u11 * s1 * v11;
    }

    // Kirchhoff stress tau of the material.
    let t00: number, t01: number, t10: number, t11: number;
    const r00 = u00 * v00 + u01 * v01, r01 = u00 * v10 + u01 * v11;
    const r10 = u10 * v00 + u11 * v01, r11 = u10 * v10 + u11 * v11;
    if (p.material === "Elastic" && p.model === "neohooken") {
      const iso = lam0 * Math.log(J) - mu0;
      t00 = mu0 * (f00 * f00 + f01 * f01) + iso;
      t01 = mu0 * (f00 * f10 + f01 * f11);
      t10 = t01;
      t11 = mu0 * (f10 * f10 + f11 * f11) + iso;
    } else if (p.material === "Sand") {
      const l0 = Math.log(s0), l1 = Math.log(s1);
      const k0 = (2 * mu0 * l0 + lam0 * (l0 + l1)) / s0;
      const k1 = (2 * mu0 * l1 + lam0 * (l0 + l1)) / s1;
      const m00 = u00 * k0 * v00 + u01 * k1 * v01, m01 = u00 * k0 * v10 + u01 * k1 * v11;
      const m10 = u10 * k0 * v00 + u11 * k1 * v01, m11 = u10 * k0 * v10 + u11 * k1 * v11;
      t00 = m00 * n00 + m01 * n01;
      t01 = m00 * n10 + m01 * n11;
      t10 = m10 * n00 + m11 * n01;
      t11 = m10 * n10 + m11 * n11;
    } else {
      // Fixed corotated, on F after plasticity, or on F_tmp for a liquid, whose shear the plasticity removes.
      const isLiquid = p.material === "Liquid";
      const g00 = isLiquid ? f00 : n00, g01 = isLiquid ? f01 : n01;
      const g10 = isLiquid ? f10 : n10, g11 = isLiquid ? f11 : n11;
      // Snow hardens as it compacts, by the plastic volume ratio the substep starts from.
      const hardening = p.material === "Snow" ? Math.exp(10 * (1 - jp)) : 1;
      const mu = mu0 * hardening, lam = lam0 * hardening;
      const d00 = g00 - r00, d01 = g01 - r01, d10 = g10 - r10, d11 = g11 - r11;
      const iso = lam * J * (J - 1);
      t00 = 2 * mu * (d00 * g00 + d01 * g01) + iso;
      t01 = 2 * mu * (d00 * g10 + d01 * g11);
      t10 = 2 * mu * (d10 * g00 + d11 * g01);
      t11 = 2 * mu * (d10 * g10 + d11 * g11) + iso;
    }
    F[4 * k] = n00;
    F[4 * k + 1] = n01;
    F[4 * k + 2] = n10;
    F[4 * k + 3] = n11;
    Jp[k] = jpNew;

    // Particle to grid, over the 3 x 3 cells of the quadratic B-spline stencil.
    const A00 = stressScale * t00 + P_MASS * c00, A01 = stressScale * t01 + P_MASS * c01;
    const A10 = stressScale * t10 + P_MASS * c10, A11 = stressScale * t11 + P_MASS * c11;
    const xs = x[2 * k] * INV_DX, ys = x[2 * k + 1] * INV_DX;
    const bx = Math.floor(xs - 0.5), by = Math.floor(ys - 0.5);
    const fx = xs - bx, fy = ys - by;
    const wx0 = 0.5 * (1.5 - fx) ** 2, wx1 = 0.75 - (fx - 1) ** 2, wx2 = 0.5 * (fx - 0.5) ** 2;
    const wy0 = 0.5 * (1.5 - fy) ** 2, wy1 = 0.75 - (fy - 1) ** 2, wy2 = 0.5 * (fy - 0.5) ** 2;
    const mvx = P_MASS * v[2 * k], mvy = P_MASS * v[2 * k + 1];
    for (let i = 0; i < 3; i++) {
      const wx = i === 0 ? wx0 : i === 1 ? wx1 : wx2;
      const dxp = (i - fx) * DX;
      for (let j = 0; j < 3; j++) {
        const w = wx * (j === 0 ? wy0 : j === 1 ? wy1 : wy2);
        const dyp = (j - fy) * DX;
        const g = (bx + i) * NY + (by + j);
        gm[g] += w * P_MASS;
        gv[2 * g] += w * (mvx + A00 * dxp + A01 * dyp);
        gv[2 * g + 1] += w * (mvy + A10 * dxp + A11 * dyp);
      }
    }
  }

  // Grid update: momentum to velocity, gravity, the collision with the floor, then the walls, which stop the velocity
  // into them.
  for (let i = 0; i < NX; i++) {
    for (let j = 0; j < NY; j++) {
      const g = i * NY + j;
      const m = gm[g];
      if (m > 1e-15) {
        let gx = gv[2 * g] / m;
        let gy = gv[2 * g + 1] / m + dt * GRAVITY;
        const px = i * DX, py = j * DX;
        const influence = Math.min(Math.exp(-(py - FLOOR) / COUP_SOFTNESS), 1);
        if (influence > INFLUENCE_MIN && gy < 0) {
          const tangent = Math.abs(gx);
          const tangentNew = tangent > 1e-12 ? (gx / tangent) * Math.max(0, tangent + gy * COUP_FRICTION) : 0;
          gx = tangentNew * influence + gx * (1 - influence);
          gy = -gy * COUP_RESTITUTION * influence + gy * (1 - influence);
        }
        if ((px <= PAD && gx <= 0) || (px >= WIDTH - PAD && gx >= 0)) gx = 0;
        if ((py <= PAD && gy <= 0) || (py >= HEIGHT - PAD && gy >= 0)) gy = 0;
        gv[2 * g] = gx;
        gv[2 * g + 1] = gy;
      }
    }
  }

  // Grid to particle: velocity and affine velocity field, then advection within the walls.
  for (let k = 0; k < N; k++) {
    const xs = x[2 * k] * INV_DX, ys = x[2 * k + 1] * INV_DX;
    const bx = Math.floor(xs - 0.5), by = Math.floor(ys - 0.5);
    const fx = xs - bx, fy = ys - by;
    const wx0 = 0.5 * (1.5 - fx) ** 2, wx1 = 0.75 - (fx - 1) ** 2, wx2 = 0.5 * (fx - 0.5) ** 2;
    const wy0 = 0.5 * (1.5 - fy) ** 2, wy1 = 0.75 - (fy - 1) ** 2, wy2 = 0.5 * (fy - 0.5) ** 2;
    let vx = 0, vy = 0, c00 = 0, c01 = 0, c10 = 0, c11 = 0;
    for (let i = 0; i < 3; i++) {
      const wx = i === 0 ? wx0 : i === 1 ? wx1 : wx2;
      const ox = i - fx;
      for (let j = 0; j < 3; j++) {
        const w = wx * (j === 0 ? wy0 : j === 1 ? wy1 : wy2);
        const oy = j - fy;
        const g = (bx + i) * NY + (by + j);
        const gx = gv[2 * g], gy = gv[2 * g + 1];
        vx += w * gx;
        vy += w * gy;
        const s = 4 * INV_DX * w;
        c00 += s * gx * ox;
        c01 += s * gx * oy;
        c10 += s * gy * ox;
        c11 += s * gy * oy;
      }
    }
    if (!Number.isFinite(vx) || !Number.isFinite(vy) || Math.abs(vx) + Math.abs(vy) > 1e3) {
      sim.diverged = true;
      return;
    }
    let nx = x[2 * k] + dt * vx, ny = x[2 * k + 1] + dt * vy;
    if ((nx >= WIDTH - PAD && vx >= 0) || (nx <= PAD && vx <= 0)) vx = 0;
    if ((ny >= HEIGHT - PAD && vy >= 0) || (ny <= PAD && vy <= 0)) vy = 0;
    nx = Math.min(Math.max(nx, PAD), WIDTH - PAD);
    ny = Math.min(Math.max(ny, PAD), HEIGHT - PAD);
    x[2 * k] = nx;
    x[2 * k + 1] = ny;
    v[2 * k] = vx;
    v[2 * k + 1] = vy;
    C[4 * k] = c00;
    C[4 * k + 1] = c01;
    C[4 * k + 2] = c10;
    C[4 * k + 3] = c11;
  }
  sim.t += dt;
}

type Palette = { fg: string; muted: string; line: string; strong: string; accent: string };

function readPalette(element: Element): Palette {
  const style = getComputedStyle(element);
  const token = (name: string) => style.getPropertyValue(name).trim();
  return {
    fg: token("--color-fg"),
    muted: token("--color-fg-muted"),
    line: token("--color-line"),
    strong: token("--color-line-strong"),
    accent: token("--color-chart-red-6"),
  };
}

function draw(canvas: HTMLCanvasElement, sim: Sim, palette: Palette) {
  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }
  const scale = canvas.width / WIDTH;
  const toY = (y: number) => canvas.height - y * scale;
  context.clearRect(0, 0, canvas.width, canvas.height);

  // The cells of the grid, faint, and the walls the particles stop at.
  context.strokeStyle = palette.line;
  context.lineWidth = 1;
  context.globalAlpha = 0.5;
  context.beginPath();
  for (let i = 0; i <= CELLS_X; i++) {
    const px = Math.round(i * DX * scale) + 0.5;
    context.moveTo(px, 0);
    context.lineTo(px, canvas.height);
  }
  for (let j = 0; j <= CELLS_Y; j++) {
    const py = Math.round(toY(j * DX)) + 0.5;
    context.moveTo(0, py);
    context.lineTo(canvas.width, py);
  }
  context.stroke();
  context.globalAlpha = 1;
  context.strokeStyle = palette.muted;
  context.lineWidth = 1;
  context.strokeRect(PAD * scale, toY(HEIGHT - PAD), (WIDTH - 2 * PAD) * scale, (HEIGHT - 2 * PAD) * scale);

  // The rigid floor.
  context.fillStyle = palette.line;
  context.fillRect(PAD * scale, toY(FLOOR), (WIDTH - 2 * PAD) * scale, (FLOOR - PAD) * scale);
  context.strokeStyle = palette.strong;
  context.lineWidth = Math.max(1, scale * 0.003);
  context.beginPath();
  context.moveTo(PAD * scale, toY(FLOOR));
  context.lineTo((WIDTH - PAD) * scale, toY(FLOOR));
  context.stroke();

  // The particles, in two colors by the square of the block they started in.
  const size = Math.max(1.5, 0.8 * PARTICLE_SIZE * scale);
  for (const band of [0, 1]) {
    context.fillStyle = band === 0 ? palette.accent : palette.fg;
    for (let k = 0; k < N; k++) {
      if (sim.band[k] === band) {
        context.fillRect(sim.x[2 * k] * scale - size / 2, toY(sim.x[2 * k + 1]) - size / 2, size, size);
      }
    }
  }
}

/** Format a positive number as Python would write it in a script, e.g. 3e5 or 1.5e4. */
function sci(value: number): string {
  const exponent = Math.floor(Math.log10(value) + 1e-9);
  const mantissa = Math.round((value / 10 ** exponent) * 10) / 10;
  return mantissa === 10 ? `1e${exponent + 1}` : `${mantissa}e${exponent}`;
}

/** Drop a block of one MPM material onto the floor of a 2D box, and change its parameters while it moves. */
export default function MpmPlayground() {
  const [material, setMaterial] = useState<Material>("Elastic");
  const [model, setModel] = useState<"corotation" | "neohooken">("corotation");
  const [useVonMises, setUseVonMises] = useState(true);
  const [logE, setLogE] = useState(Math.log10(DEFAULT_E.Elastic));
  const [nu, setNu] = useState(0.2);
  const [logYieldStress, setLogYieldStress] = useState(4);
  const [yieldLower, setYieldLower] = useState(2.5e-2);
  const [yieldHigher, setYieldHigher] = useState(4.5e-3);
  const [frictionAngle, setFrictionAngle] = useState(45);
  const [viscous, setViscous] = useState(false);
  const [logDt, setLogDt] = useState(Math.log10(SUGGESTED_DT));
  const [playing, setPlaying] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [diverged, setDiverged] = useState(false);

  const E = Number(sci(10 ** logE));
  const yieldStress = Number(sci(10 ** logYieldStress));
  const round = (value: number, digits: number) => Number(value.toFixed(digits));
  const dt = Number((10 ** logDt).toPrecision(2));
  const params: Params = { material, model, useVonMises, E, nu, yieldStress, yieldLower, yieldHigher, frictionAngle, viscous, dt };
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const clockRef = useRef<HTMLSpanElement | null>(null);
  const simRef = useRef<Sim>(createSim("Elastic"));
  const paletteRef = useRef<Palette | null>(null);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (canvas && paletteRef.current) {
      draw(canvas, simRef.current, paletteRef.current);
    }
    if (clockRef.current) {
      clockRef.current.textContent = `t = ${simRef.current.t.toFixed(2)} s`;
    }
  }, []);

  const reset = useCallback(
    (next: Material) => {
      simRef.current = createSim(next);
      setDiverged(false);
      redraw();
    },
    [redraw],
  );

  useEffect(() => {
    setIsMounted(true);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPlaying(true);
    }
  }, []);

  // Size the canvas to its box in device pixels, and read the colors of the current theme.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    paletteRef.current = readPalette(canvas);
    const resize = () => {
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round((canvas.clientWidth * ratio * CELLS_Y) / CELLS_X);
      redraw();
    };
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    const themeObserver = new MutationObserver(() => {
      paletteRef.current = readPalette(canvas);
      redraw();
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
    const visibilityObserver = new IntersectionObserver(([entry]) => setIsVisible(entry.isIntersecting));
    visibilityObserver.observe(canvas);
    return () => {
      resizeObserver.disconnect();
      themeObserver.disconnect();
      visibilityObserver.disconnect();
    };
  }, [isMounted, redraw]);

  useEffect(() => {
    if (!playing || !isVisible || diverged) {
      return;
    }
    let frame = 0;
    const tick = () => {
      const p = paramsRef.current;
      const sim = simRef.current;
      const n = Math.min(MAX_SUBSTEPS_PER_FRAME, Math.ceil(FRAME_TIME / p.dt));
      for (let i = 0; i < n && !sim.diverged; i++) {
        substep(sim, p);
      }
      redraw();
      if (sim.diverged) {
        setDiverged(true);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, isVisible, diverged, redraw]);

  const selectMaterial = (next: Material) => {
    setMaterial(next);
    setLogE(Math.log10(DEFAULT_E[next]));
    setNu(0.2);
    reset(next);
  };

  const title = translate({ id: "mpm.title" });
  const materialArgs: Record<Material, string> = {
    Elastic: `model="${model}"`,
    ElastoPlastic: useVonMises
      ? `von_mises_yield_stress=${sci(yieldStress)}`
      : `use_von_mises=False, yield_lower=${round(yieldLower, 4)}, yield_higher=${round(yieldHigher, 4)}`,
    Sand: `friction_angle=${frictionAngle}`,
    Snow: `yield_lower=${round(yieldLower, 4)}, yield_higher=${round(yieldHigher, 4)}`,
    Liquid: `viscous=${viscous ? "True" : "False"}`,
  };
  const substepsPerFrame = Math.min(MAX_SUBSTEPS_PER_FRAME, Math.ceil(FRAME_TIME / dt));
  const speed = (substepsPerFrame * dt) / FRAME_TIME;
  const clampSliders = (
    <>
      <Slider label="yield_lower" value={yieldLower} min={0} max={0.1} step={0.0025} onChange={setYieldLower} format={(v) => v.toFixed(4)} />
      <Slider label="yield_higher" value={yieldHigher} min={0} max={0.05} step={0.0005} onChange={setYieldHigher} format={(v) => v.toFixed(4)} />
    </>
  );

  return (
    <Frame
      title={title}
      caption={translate({ id: "mpm.caption" })}
      controls={
        <>
          <Choice
            label={translate({ id: "mpm.material" })}
            value={material}
            options={(["Elastic", "ElastoPlastic", "Sand", "Snow", "Liquid"] as Material[]).map((value) => ({ value, label: value }))}
            onChange={selectMaterial}
          />
          {material === "Elastic" && (
            <Choice
              label="model"
              value={model}
              options={[
                { value: "corotation", label: "corotation" },
                { value: "neohooken", label: "neohooken" },
              ]}
              onChange={(value) => {
                setModel(value);
                reset(material);
              }}
            />
          )}
          {material === "ElastoPlastic" && (
            <Choice
              label="use_von_mises"
              value={useVonMises ? "True" : "False"}
              options={[
                { value: "True", label: "True" },
                { value: "False", label: "False" },
              ]}
              onChange={(value) => {
                setUseVonMises(value === "True");
                reset(material);
              }}
            />
          )}
          {material === "Liquid" && (
            <Choice
              label="viscous"
              value={viscous ? "True" : "False"}
              options={[
                { value: "False", label: "False" },
                { value: "True", label: "True" },
              ]}
              onChange={(value) => setViscous(value === "True")}
            />
          )}
          <Slider label="E" value={logE} min={4} max={6.5} step={0.05} onChange={setLogE} format={() => `${sci(E)} Pa`} />
          <Slider label="nu" value={nu} min={0} max={0.45} step={0.01} onChange={setNu} format={(v) => v.toFixed(2)} />
          {material === "ElastoPlastic" && useVonMises && (
            <Slider
              label="von_mises_yield_stress"
              value={logYieldStress}
              min={2.5}
              max={5.5}
              step={0.05}
              onChange={setLogYieldStress}
              format={() => sci(yieldStress)}
            />
          )}
          {((material === "ElastoPlastic" && !useVonMises) || material === "Snow") && clampSliders}
          {material === "Sand" && (
            <Slider label="friction_angle" value={frictionAngle} min={5} max={60} step={1} onChange={setFrictionAngle} format={(v) => `${v}°`} />
          )}
          <Slider
            label={translate({ id: "mpm.substep" })}
            value={logDt}
            min={-4}
            max={-2.7}
            step={0.02}
            onChange={setLogDt}
            format={() => `${(dt * 1000).toFixed(2)} ms`}
          />
          <div className={styles.buttons}>
            <Button variant="secondary" size="sm" onClick={() => setPlaying((value) => !value)}>
              {playing ? translate({ id: "mpm.pause" }) : translate({ id: "mpm.play" })}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => reset(material)}>
              {translate({ id: "mpm.reset" })}
            </Button>
          </div>
        </>
      }
    >
      <div className={styles.stage}>
        {isMounted ? (
          <canvas ref={canvasRef} className={styles.canvas} role="img" aria-label={title} />
        ) : (
          <svg viewBox={`0 0 ${CELLS_X} ${CELLS_Y}`} role="img" aria-label={title}>
            <rect x={3} y={3} width={CELLS_X - 6} height={CELLS_Y - 6} className={visual.edgeDim} />
            <line x1={3} y1={CELLS_Y - FLOOR * GRID_DENSITY} x2={CELLS_X - 3} y2={CELLS_Y - FLOOR * GRID_DENSITY} className={visual.edge} />
            <rect
              x={BLOCK.x0 * GRID_DENSITY}
              y={CELLS_Y - (BLOCK.y0 + BLOCK.size) * GRID_DENSITY}
              width={BLOCK.size * GRID_DENSITY}
              height={BLOCK.size * GRID_DENSITY}
              className={visual.accent}
            />
          </svg>
        )}
      </div>
      <div className={visual.info} aria-live="polite">
        <span ref={clockRef}>t = 0.00 s</span>
        {", "}
        {diverged
          ? translate({ id: "mpm.diverged" })
          : translate(
              { id: "mpm.speed" },
              { substeps: substepsPerFrame, speed: speed.toFixed(2), suggested: (SUGGESTED_DT * 1000).toFixed(2) },
            )}
      </div>
      <div className={visual.codeLine}>{`material=gs.materials.MPM.${material}(E=${sci(E)}, nu=${round(nu, 2)}, ${materialArgs[material]})`}</div>
    </Frame>
  );
}
