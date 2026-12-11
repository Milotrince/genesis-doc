import { translate } from "@site/src/content/Translate";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@site/src/runtime/Button";

import Frame, { Choice, Slider } from "@site/src/runtime/Frame";
import styles from "@site/src/runtime/styles/sph.module.css";
import visual from "@site/src/runtime/styles/visual.module.css";

// A 2D reduction of the SPH solver of genesis-world, genesis/engine/solvers/sph_solver.py: the same cubic spline
// kernel, density sum, ghost particles of the walls, viscosity, surface tension, and the divergence and density solves
// of DFSPH with their warm start, relaxation and stopping rules. The facts it shows are stated on
// docs/concepts/physics/soft-solvers/sph.mdx.
const PARTICLE_SIZE = 0.02;
const SUPPORT_RADIUS = 2 * PARTICLE_SIZE;
const PARTICLE_VOLUME = PARTICLE_SIZE * PARTICLE_SIZE;
// The 2D normalization of the cubic spline, which the source normalizes by 8 / (pi h^3) in 3D
const KERNEL_NORM = 40 / (7 * Math.PI * SUPPORT_RADIUS * SUPPORT_RADIUS);
const KERNEL_DIST_MIN = 1e-5;
const VISCOSITY_EPS = 0.01 * SUPPORT_RADIUS * SUPPORT_RADIUS;
const SURFACE_NORMAL_MIN = 0.2 / SUPPORT_RADIUS;
const STIFFNESS_EPS = 1e-5;
const JACOBI_RELAXATION = 0.5;
const WARM_START_SCALE = 0.5;
const FACTOR_EPS = 1e-6;
const MAX_DIVERGENCE_ERROR = 0.1;
// The source skips the divergence of a particle with fewer than 20 neighbors in 3D, about 75% of the 26 neighbors of a
// particle at rest, and the same share of the 8 neighbors a particle has at rest in 2D is 6.
const N_NEIGHBORS_MIN = 6;
// The source defaults to 100 iterations per solve. Half of them bounds the time of a frame, and the density solve
// rarely needs more at the tolerances of the slider.
const MAX_ITERS = 50;
const MAX_NEIGHBORS = 32;

const BOX_W = 1.6;
const BOX_H = 0.8;
const COLUMN_NX = 24;
const COLUMN_NZ = 32;
const N = COLUMN_NX * COLUMN_NZ;
const RHO0 = 1000;
const GRAVITY = -9.81;
const DT = 2e-3;
// Four substeps of 2 ms per frame play the dam break at about half speed at 60 frames per second.
const SUBSTEPS_PER_FRAME = 4;
const T_END = 12;
const SPEED_FULL = 3;
const ERROR_FULL = 0.01;

function kernel(dist: number): number {
  const q = dist / SUPPORT_RADIUS;
  if (q > 1) {
    return 0;
  }
  return q <= 0.5 ? KERNEL_NORM * (6 * q * q * q - 6 * q * q + 1) : 2 * KERNEL_NORM * (1 - q) ** 3;
}

/** The kernel gradient at an offset (dx, dz) of length `dist` is this factor times the offset. */
function kernelGradScale(dist: number): number {
  const q = dist / SUPPORT_RADIUS;
  if (dist <= KERNEL_DIST_MIN || q > 1) {
    return 0;
  }
  const scale = 1 / (dist * SUPPORT_RADIUS);
  return q <= 0.5 ? 6 * KERNEL_NORM * q * (3 * q - 2) * scale : -6 * KERNEL_NORM * (1 - q) ** 2 * scale;
}

const KERNEL_SELF = kernel(0);

type Params = { mu: number; surfaceTension: number; maxDensityErrorPercent: number };

class DamBreak {
  x = new Float64Array(N);
  z = new Float64Array(N);
  vx = new Float64Array(N);
  vz = new Float64Array(N);
  ax = new Float64Array(N);
  az = new Float64Array(N);
  rho = new Float64Array(N);
  p = new Float64Array(N);
  factor = new Float64Array(N);
  k = new Float64Array(N);
  nx = new Float64Array(N);
  nz = new Float64Array(N);
  densityErr = new Float64Array(N);
  wallVol = new Float64Array(N);
  wallGx = new Float64Array(N);
  wallGz = new Float64Array(N);
  wallMx = new Float64Array(N);
  wallMz = new Float64Array(N);
  isNearWall = new Uint8Array(N);
  nbCount = new Int32Array(N);
  nbIdx = new Int32Array(N * MAX_NEIGHBORS);
  nbW = new Float64Array(N * MAX_NEIGHBORS);
  nbGx = new Float64Array(N * MAX_NEIGHBORS);
  nbGz = new Float64Array(N * MAX_NEIGHBORS);
  nbDx = new Float64Array(N * MAX_NEIGHBORS);
  nbDz = new Float64Array(N * MAX_NEIGHBORS);
  gridW = Math.ceil(BOX_W / SUPPORT_RADIUS);
  gridH = Math.ceil(BOX_H / SUPPORT_RADIUS);
  cellStart = new Int32Array(this.gridW * this.gridH + 1);
  cellFill = new Int32Array(this.gridW * this.gridH);
  cellItems = new Int32Array(N);
  cellOf = new Int32Array(N);
  denIters = 0;
  meanDensityErr = 0;
  t = 0;

  constructor() {
    this.reset();
  }

  /** Place the column on the lattice of the walls, one particle per square of the particle size, at rest. */
  reset() {
    for (let j = 0; j < COLUMN_NZ; j++) {
      for (let i = 0; i < COLUMN_NX; i++) {
        this.x[j * COLUMN_NX + i] = (i + 0.5) * PARTICLE_SIZE;
        this.z[j * COLUMN_NX + i] = (j + 0.5) * PARTICLE_SIZE;
      }
    }
    this.vx.fill(0);
    this.vz.fill(0);
    this.p.fill(0);
    this.densityErr.fill(0);
    this.denIters = 0;
    this.meanDensityErr = 0;
    this.t = 0;
  }

  /** Sort the particles into a uniform grid of cells of the support radius and list the neighbors of each one. */
  buildNeighbors() {
    const { gridW, gridH, cellStart, cellFill, cellItems, cellOf } = this;
    cellStart.fill(0);
    for (let i = 0; i < N; i++) {
      const cx = Math.min(gridW - 1, Math.floor(this.x[i] / SUPPORT_RADIUS));
      const cz = Math.min(gridH - 1, Math.floor(this.z[i] / SUPPORT_RADIUS));
      cellOf[i] = cz * gridW + cx;
      cellStart[cellOf[i] + 1]++;
    }
    for (let c = 0; c < gridW * gridH; c++) {
      cellStart[c + 1] += cellStart[c];
      cellFill[c] = cellStart[c];
    }
    for (let i = 0; i < N; i++) {
      cellItems[cellFill[cellOf[i]]++] = i;
    }
    for (let i = 0; i < N; i++) {
      const cx = cellOf[i] % gridW;
      const cz = (cellOf[i] - cx) / gridW;
      const base = i * MAX_NEIGHBORS;
      let count = 0;
      for (let zz = Math.max(0, cz - 1); zz <= Math.min(gridH - 1, cz + 1); zz++) {
        for (let xx = Math.max(0, cx - 1); xx <= Math.min(gridW - 1, cx + 1); xx++) {
          const cell = zz * gridW + xx;
          for (let s = cellStart[cell]; s < cellStart[cell + 1]; s++) {
            const j = cellItems[s];
            const dx = this.x[i] - this.x[j];
            const dz = this.z[i] - this.z[j];
            const dist = Math.sqrt(dx * dx + dz * dz);
            if (j !== i && dist < SUPPORT_RADIUS && count < MAX_NEIGHBORS) {
              const m = base + count++;
              const g = kernelGradScale(dist);
              this.nbIdx[m] = j;
              this.nbW[m] = kernel(dist);
              this.nbGx[m] = g * dx;
              this.nbGz[m] = g * dz;
              this.nbDx[m] = dx;
              this.nbDz[m] = dz;
            }
          }
        }
      }
      this.nbCount[i] = count;
    }
  }

  /**
   * The walls as ghost particles at rest on the lattice continued beyond each wall: their kernel volume around a
   * particle, its gradient, and its first moment applied to the gravity (func_wall_volume in the source).
   */
  computeWallVolume(i: number) {
    const lowX = this.x[i];
    const lowZ = this.z[i];
    const upX = BOX_W - lowX;
    const upZ = BOX_H - lowZ;
    const wallDist = Math.min(lowX, lowZ, upX, upZ);
    let vol = 0;
    let gx = 0;
    let gz = 0;
    let mx = 0;
    let mz = 0;
    if (wallDist < SUPPORT_RADIUS) {
      const nearX = Math.min(lowX, upX);
      const nearZ = Math.min(lowZ, upZ);
      const dirX = lowX <= upX ? 1 : -1;
      const dirZ = lowZ <= upZ ? 1 : -1;
      const startX = Math.floor(nearX / PARTICLE_SIZE - 1.5);
      const startZ = Math.floor(nearZ / PARTICLE_SIZE - 1.5);
      for (let a = 0; a < 4; a++) {
        for (let b = 0; b < 4; b++) {
          if (startX + a < 0 || startZ + b < 0) {
            const ox = dirX * ((startX + a + 0.5) * PARTICLE_SIZE - nearX);
            const oz = dirZ * ((startZ + b + 0.5) * PARTICLE_SIZE - nearZ);
            const dist = Math.hypot(ox, oz);
            const s = -PARTICLE_VOLUME * kernelGradScale(dist);
            vol += PARTICLE_VOLUME * kernel(dist);
            gx += s * ox;
            gz += s * oz;
            mx += oz * GRAVITY * s * ox;
            mz += oz * GRAVITY * s * oz;
          }
        }
      }
    }
    this.wallVol[i] = vol;
    this.wallGx[i] = gx;
    this.wallGz[i] = gz;
    this.wallMx[i] = mx;
    this.wallMz[i] = mz;
    this.isNearWall[i] = wallDist < SUPPORT_RADIUS ? 1 : 0;
  }

  /** Store what the divergence or the density solve cancels for every particle, and return the summed error. */
  computeDensityRate(solveDensity: boolean): number {
    let errSum = 0;
    for (let i = 0; i < N; i++) {
      const base = i * MAX_NEIGHBORS;
      let rate = this.vx[i] * this.wallGx[i] + this.vz[i] * this.wallGz[i];
      for (let m = base; m < base + this.nbCount[i]; m++) {
        const j = this.nbIdx[m];
        rate += PARTICLE_VOLUME * ((this.vx[i] - this.vx[j]) * this.nbGx[m] + (this.vz[i] - this.vz[j]) * this.nbGz[m]);
      }
      if (solveDensity) {
        const drho = this.rho[i] / RHO0 + DT * rate;
        const kappa = -this.p[i] / RHO0;
        this.k[i] = Math.min(kappa + JACOBI_RELAXATION * (drho - 1) * this.factor[i], 0) - kappa;
        this.densityErr[i] = drho - 1;
        errSum += RHO0 * Math.abs(kappa >= 0 ? Math.max(drho - 1, 0) : drho - 1);
      } else {
        const drho = this.nbCount[i] < N_NEIGHBORS_MIN && this.wallVol[i] <= 0 ? 0 : Math.max(rate, 0);
        this.k[i] = drho * this.factor[i];
        errSum += RHO0 * drho;
      }
    }
    return errSum;
  }

  /** One Jacobi iteration on the velocities, the first pass of the density solve being its warm start. */
  iterate(solveDensity: boolean, isWarmStart: boolean) {
    const dvScale = solveDensity ? DT : 1;
    for (let i = 0; i < N; i++) {
      const ki = this.k[i];
      const isNear = this.isNearWall[i] === 1;
      const base = i * MAX_NEIGHBORS;
      let dvx = 0;
      let dvz = 0;
      let weightSum = KERNEL_SELF;
      let kSum = KERNEL_SELF * ki;
      let zSum = KERNEL_SELF * this.z[i];
      for (let m = base; m < base + this.nbCount[i]; m++) {
        const j = this.nbIdx[m];
        const kij = ki + this.k[j];
        if (Math.abs(kij) > STIFFNESS_EPS) {
          dvx += dvScale * kij * PARTICLE_VOLUME * this.nbGx[m];
          dvz += dvScale * kij * PARTICLE_VOLUME * this.nbGz[m];
        }
        if (isNear) {
          weightSum += this.nbW[m];
          kSum += this.nbW[m] * this.k[j];
          zSum += this.nbW[m] * this.z[j];
        }
      }
      // The ghost particles take the stiffness of the liquid around the particle, plus the hydrostatic pressure at warm start
      let kWall = kSum / weightSum;
      let wallDx = 0;
      let wallDz = 0;
      if (isWarmStart) {
        kWall -= GRAVITY * (this.z[i] - zSum / weightSum);
        wallDx = -this.wallMx[i];
        wallDz = -this.wallMz[i];
      }
      this.vx[i] += dvx + dvScale * (wallDx + (ki + kWall) * this.wallGx[i]);
      this.vz[i] += dvz + dvScale * (wallDz + (ki + kWall) * this.wallGz[i]);
      if (solveDensity && !isWarmStart) {
        this.p[i] -= ki * RHO0;
      }
    }
  }

  substep({ mu, surfaceTension, maxDensityErrorPercent }: Params) {
    this.buildNeighbors();

    // Density, color gradient and DFSPH factor
    for (let i = 0; i < N; i++) {
      this.computeWallVolume(i);
      const base = i * MAX_NEIGHBORS;
      let density = 0;
      let nx = 0;
      let nz = 0;
      let gradSqrSum = 0;
      for (let m = base; m < base + this.nbCount[i]; m++) {
        const gx = PARTICLE_VOLUME * this.nbGx[m];
        const gz = PARTICLE_VOLUME * this.nbGz[m];
        density += PARTICLE_VOLUME * this.nbW[m];
        nx += gx;
        nz += gz;
        gradSqrSum += gx * gx + gz * gz;
      }
      const rhoRel = PARTICLE_VOLUME * KERNEL_SELF + this.wallVol[i] + density;
      this.rho[i] = rhoRel * RHO0;
      this.nx[i] = this.wallGx[i] + nx;
      this.nz[i] = this.wallGz[i] + nz;
      const selfWeight = (PARTICLE_VOLUME * KERNEL_SELF) / (rhoRel - this.wallVol[i]);
      const sum =
        gradSqrSum +
        this.nx[i] * (nx + (1 + selfWeight) * this.wallGx[i]) +
        this.nz[i] * (nz + (1 + selfWeight) * this.wallGz[i]);
      this.factor[i] = sum > FACTOR_EPS ? -1 / sum : 0;
      if (sum <= FACTOR_EPS) {
        this.p[i] = 0;
      }
    }

    // Divergence solve
    const divergenceTol = ((MAX_DIVERGENCE_ERROR * 0.01 * RHO0) / DT) * N;
    let err = this.computeDensityRate(false);
    for (let iter = 0; iter < MAX_ITERS && err > divergenceTol; iter++) {
      this.iterate(false, false);
      err = this.computeDensityRate(false);
    }

    // Gravity, surface tension and viscosity
    const mass = PARTICLE_VOLUME * RHO0;
    for (let i = 0; i < N; i++) {
      const base = i * MAX_NEIGHBORS;
      const normI = Math.hypot(this.nx[i], this.nz[i]);
      let ax = 0;
      let az = GRAVITY;
      for (let m = base; m < base + this.nbCount[i]; m++) {
        const j = this.nbIdx[m];
        const dx = this.nbDx[m];
        const dz = this.nbDz[m];
        const normJ = Math.hypot(this.nx[j], this.nz[j]);
        if (normI > SURFACE_NORMAL_MIN && normJ > SURFACE_NORMAL_MIN) {
          const volJ = mass / this.rho[j];
          const dnx = this.nx[j] / normJ - this.nx[i] / normI;
          const dnz = this.nz[j] / normJ - this.nz[i] / normI;
          const curvature = -volJ * (dnx * this.nbGx[m] + dnz * this.nbGz[m]);
          ax += ((surfaceTension * curvature) / this.rho[i]) * this.nx[i];
          az += ((surfaceTension * curvature) / this.rho[i]) * this.nz[i];
        }
        // Normalized by twice the dimension plus two, 2 (2 + 2) in 2D
        const vDotX = (this.vx[i] - this.vx[j]) * dx + (this.vz[i] - this.vz[j]) * dz;
        const rhoIJ = 0.5 * (this.rho[i] + this.rho[j]);
        const visc = (8 * mu * (mass / rhoIJ) * vDotX) / (dx * dx + dz * dz + VISCOSITY_EPS);
        ax += visc * this.nbGx[m];
        az += visc * this.nbGz[m];
      }
      this.ax[i] = ax;
      this.az[i] = az;
    }

    // Predicted velocity, and the warm start of the density solve from half the pressure of the previous substep
    for (let i = 0; i < N; i++) {
      this.vx[i] += DT * this.ax[i];
      this.vz[i] += DT * this.az[i];
      this.factor[i] /= DT * DT;
      this.p[i] *= WARM_START_SCALE;
      this.k[i] = -this.p[i] / RHO0;
    }

    // Density solve, which iterates at least once after its warm start
    const densityTol = maxDensityErrorPercent * 0.01 * RHO0 * N;
    let iters = -1;
    do {
      this.iterate(true, iters === -1);
      err = this.computeDensityRate(true);
      iters++;
    } while (iters < MAX_ITERS && (iters === 0 || err > densityTol));
    this.denIters = iters;
    this.meanDensityErr = err / (N * RHO0);

    // Advection: a particle within a quarter particle size of a wall stops approaching it, then the walls clamp it
    const approach = 0.25 * PARTICLE_SIZE;
    for (let i = 0; i < N; i++) {
      let vx = this.vx[i];
      let vz = this.vz[i];
      vx = this.x[i] < approach ? Math.max(vx, 0) : BOX_W - this.x[i] < approach ? Math.min(vx, 0) : vx;
      vz = this.z[i] < approach ? Math.max(vz, 0) : BOX_H - this.z[i] < approach ? Math.min(vz, 0) : vz;
      const x = this.x[i] + DT * vx;
      const z = this.z[i] + DT * vz;
      this.vx[i] = (x >= BOX_W && vx >= 0) || (x <= 0 && vx <= 0) ? 0 : vx;
      this.vz[i] = (z >= BOX_H && vz >= 0) || (z <= 0 && vz <= 0) ? 0 : vz;
      this.x[i] = Math.min(BOX_W, Math.max(0, x));
      this.z[i] = Math.min(BOX_H, Math.max(0, z));
    }
    this.t += DT;
  }

  isFinite(): boolean {
    for (let i = 0; i < N; i++) {
      if (!Number.isFinite(this.vx[i]) || !Number.isFinite(this.vz[i])) {
        return false;
      }
    }
    return true;
  }
}

type ColorBy = "speed" | "error";
type Stats = { t: number; iters: number; err: number };

const BINS = 8;

function draw(canvas: HTMLCanvasElement, sim: DamBreak, colorBy: ColorBy) {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  const style = getComputedStyle(canvas);
  const base = style.getPropertyValue("--color-fg-muted").trim();
  const accent = style.getPropertyValue("--color-chart-red-6").trim();
  const wall = style.getPropertyValue("--color-line-strong").trim();
  const scale = canvas.width / BOX_W;
  const radius = Math.max(1, 0.5 * PARTICLE_SIZE * scale);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = wall;
  ctx.lineWidth = Math.max(1, canvas.width / 400);
  ctx.strokeRect(0, 0, canvas.width, canvas.height);

  // Every particle in the base color, then the accent over it in a few bins of opacity, one path per bin
  const bins: number[][] = Array.from({ length: BINS }, () => []);
  ctx.fillStyle = base;
  ctx.globalAlpha = 0.6;
  ctx.beginPath();
  for (let i = 0; i < N; i++) {
    const px = sim.x[i] * scale;
    const pz = canvas.height - sim.z[i] * scale;
    ctx.moveTo(px + radius, pz);
    ctx.arc(px, pz, radius, 0, 2 * Math.PI);
    const value =
      colorBy === "speed" ? Math.hypot(sim.vx[i], sim.vz[i]) / SPEED_FULL : Math.max(0, sim.densityErr[i]) / ERROR_FULL;
    const bin = Math.min(BINS - 1, Math.floor(value * BINS));
    if (bin > 0) {
      bins[bin].push(i);
    }
  }
  ctx.fill();
  ctx.fillStyle = accent;
  bins.forEach((members, bin) => {
    if (members.length === 0) {
      return;
    }
    ctx.globalAlpha = (bin + 1) / BINS;
    ctx.beginPath();
    for (const i of members) {
      const px = sim.x[i] * scale;
      const pz = canvas.height - sim.z[i] * scale;
      ctx.moveTo(px + radius, pz);
      ctx.arc(px, pz, radius, 0, 2 * Math.PI);
    }
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

const logScale = (exponent: number, digits: number) => Number((10 ** exponent).toPrecision(digits));

/** A 2D dam break simulated with the SPH model of the SPH solver, with its viscosity, surface tension and tolerance. */
export default function SphDamBreak() {
  const [mu, setMu] = useState(0.005);
  const [tensionExp, setTensionExp] = useState(Math.log10(0.0728));
  const [errorExp, setErrorExp] = useState(-2);
  const [colorBy, setColorBy] = useState<ColorBy>("speed");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [stats, setStats] = useState<Stats>({ t: 0, iters: 0, err: 0 });

  const surfaceTension = logScale(tensionExp, 3);
  const maxDensityErrorPercent = logScale(errorExp, 1);
  const paramsRef = useRef<Params>({ mu, surfaceTension, maxDensityErrorPercent });
  paramsRef.current = { mu, surfaceTension, maxDensityErrorPercent };
  const colorRef = useRef<ColorBy>(colorBy);
  colorRef.current = colorBy;

  const simRef = useRef<DamBreak | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const isVisibleRef = useRef(false);

  const redraw = useCallback(() => {
    if (canvasRef.current && simRef.current) {
      draw(canvasRef.current, simRef.current, colorRef.current);
    }
  }, []);

  // Size the canvas to the stage, and redraw when the stage resizes or the theme changes
  useEffect(() => {
    simRef.current = new DamBreak();
    setIsMounted(true);
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) {
      return;
    }
    const resize = () => {
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.round(stage.clientWidth * ratio);
      canvas.height = Math.round(stage.clientHeight * ratio);
      redraw();
    };
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(stage);
    const themeObserver = new MutationObserver(redraw);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      isVisibleRef.current = entry.isIntersecting;
    });
    visibilityObserver.observe(stage);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setIsPlaying(true);
    }
    return () => {
      resizeObserver.disconnect();
      themeObserver.disconnect();
      visibilityObserver.disconnect();
    };
  }, [redraw]);

  useEffect(redraw, [colorBy, redraw]);

  useEffect(() => {
    if (!isPlaying) {
      return;
    }
    let frame = 0;
    let handle = 0;
    const tick = () => {
      const sim = simRef.current;
      if (sim && isVisibleRef.current) {
        for (let s = 0; s < SUBSTEPS_PER_FRAME; s++) {
          sim.substep(paramsRef.current);
        }
        if (!sim.isFinite()) {
          sim.reset();
        }
        redraw();
        if (frame++ % 10 === 0) {
          setStats({ t: sim.t, iters: sim.denIters, err: sim.meanDensityErr });
        }
        if (sim.t >= T_END) {
          setIsPlaying(false);
          return;
        }
      }
      handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [isPlaying, redraw]);

  const reset = () => {
    simRef.current?.reset();
    setStats({ t: 0, iters: 0, err: 0 });
    redraw();
  };

  const title = translate({ id: "sph.title" });
  const isViscosityUnstable = DT * mu > VISCOSITY_EPS;

  return (
    <Frame
      title={title}
      caption={translate({ id: "sph.caption" })}
      controls={
        <>
          <Slider
            label={translate({ id: "sph.mu" })}
            value={mu}
            min={0}
            max={0.05}
            step={0.0005}
            onChange={setMu}
            format={(v) => `${v.toFixed(4)} m²/s`}
          />
          <Slider
            label={translate({ id: "sph.surfaceTension" })}
            value={tensionExp}
            min={-2}
            max={1}
            step={0.01}
            onChange={setTensionExp}
            format={() => `${surfaceTension} N/m`}
          />
          <Slider
            label={translate({ id: "sph.tolerance" })}
            value={errorExp}
            min={-2}
            max={1}
            step={0.1}
            onChange={setErrorExp}
            format={() => `${maxDensityErrorPercent}%`}
          />
          <Choice
            label={translate({ id: "sph.colorBy" })}
            value={colorBy}
            options={[
              { value: "speed", label: translate({ id: "sph.colorBy.speed" }) },
              { value: "error", label: translate({ id: "sph.colorBy.error" }) },
            ]}
            onChange={setColorBy}
          />
        </>
      }
    >
      <div
        ref={stageRef}
        className={styles.stage}
        role="img"
        aria-label={translate({ id: "sph.label" })}
      >
        {!isMounted && (
          <svg className={styles.layer} viewBox={`0 0 ${BOX_W * 100} ${BOX_H * 100}`} aria-hidden="true">
            <rect
              x={0}
              y={(BOX_H - COLUMN_NZ * PARTICLE_SIZE) * 100}
              width={COLUMN_NX * PARTICLE_SIZE * 100}
              height={COLUMN_NZ * PARTICLE_SIZE * 100}
              className={styles.fallbackLiquid}
            />
            <rect x={0} y={0} width={BOX_W * 100} height={BOX_H * 100} className={styles.fallbackWall} />
          </svg>
        )}
        <canvas ref={canvasRef} className={styles.layer} aria-hidden="true" />
      </div>
      <div className={styles.toolbar}>
        <div className={styles.buttons}>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              if (!isPlaying && simRef.current && simRef.current.t >= T_END) {
                reset();
              }
              setIsPlaying(!isPlaying);
            }}
          >
            {isPlaying
              ? translate({ id: "sph.pause" })
              : translate({ id: "sph.play" })}
          </Button>
          <Button variant="secondary" size="sm" onClick={reset}>
            {translate({ id: "sph.reset" })}
          </Button>
        </div>
        <span className={styles.legend}>
          {colorBy === "speed"
            ? translate({ id: "sph.legend.speed" })
            : translate({ id: "sph.legend.error" })}
        </span>
      </div>
      <div className={visual.info}>
        {translate(
          { id: "sph.stats" },
          { t: stats.t.toFixed(2), iters: stats.iters, err: (stats.err * 100).toFixed(3) },
        )}
        {isViscosityUnstable && (
          <span className={styles.warning}>
            {translate({ id: "sph.viscosityWarning" })}
          </span>
        )}
      </div>
      <div className={visual.codeLine}>
        {`sph_options=gs.options.SPHOptions(particle_size=0.02, max_density_error_percent=${maxDensityErrorPercent})`}
        {`\nmaterial=gs.materials.SPH.Liquid(mu=${mu}, surface_tension=${surfaceTension})`}
      </div>
    </Frame>
  );
}
