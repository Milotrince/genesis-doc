"""Encode the showcase renders into the clips of the landing-page slider, and export the code of each shot.

The renders and the scene scripts live in the genesis-world-examples workspace. This script reads the shots, their order
and the part of each render to keep from `src/data/showcase/shots.json`, where `poster` optionally sets the time of the
poster in the clip (1 s by default), and `crf` the quality of a clip that would weigh too much. It writes one clip and
one poster per shot to `static/media/landing/`, and the code between the `showcase` markers of each script, with the
imports it uses, to `src/data/showcase/generated.json`. A shot with `readings` also gets a readings file, which the page
draws over the clip, from the `.npz` file that sits beside its render:

    python scripts/landing/build_hero_video.py <renders dir> <scene scripts dir>

It needs NumPy, and ffmpeg with libx264 on the PATH.
"""

import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).parents[2]
WIDTH, CRF = 2560, 26
FPS = 30
IMU_RATE, IMU_WINDOW = 100, 3.0


def taxel_readings(readings, start: float, end: float) -> dict:
    """Give the taxel forces of both palms at each frame of the clip, the right one first as the camera sees them.

    A catch can last only two physics steps, so each frame shows the sample with the highest total force of the last
    50 ms.
    """
    dt = float(readings["dt"])
    plots = [readings["right_taxels"], readings["left_taxels"]]
    active = np.concatenate([forces[forces > 0] for forces in plots])
    force_max = np.percentile(active, 99)
    data = []
    for forces in plots:
        totals = forces.sum(axis=(1, 2))
        cells, force = [], []
        for i_frame in range(round((end - start) * FPS)):
            stop = min(round((start + (i_frame + 1) / FPS) / dt), len(totals))
            first = max(0, stop - round(0.05 / dt))
            peak = first + int(totals[first:stop].argmax())
            colors = 255 * np.sqrt(np.clip(forces[peak] / force_max, 0, 1))
            cells.append(colors.round().astype(int).reshape(-1).tolist())
            force.append(round(float(totals[peak]), 1))
        data.append({"shape": forces.shape[1:], "cells": cells, "force": force})
    return {"rate": FPS, "lead": 0, "window": 0, "plots": data}


def imu_readings(readings, start: float, end: float) -> dict:
    """Give the accelerometer and gyroscope samples of the clip and of the plot window before it."""
    dt = float(readings["dt"])
    lead = min(start, IMU_WINDOW)
    steps = np.arange(round((lead + end - start) * IMU_RATE) + 1) / IMU_RATE + start - lead
    steps = np.minimum((steps / dt).round().astype(int), len(readings["lin_acc"]) - 1)
    data = []
    # The range of an axis spans nearly all of its run, so a rare spike clips rather than flattens the trace, and at
    # least the minimum span of its sensor, so that noise stays small.
    for name, span_min in (("lin_acc", 2.0), ("ang_vel", 1.0)):
        axes = []
        for values in readings[name].T:
            low, high = np.percentile(values, (0.5, 99.5))
            middle, half = 0.5 * (low + high), 0.55 * max(high - low, span_min)
            samples = [round(value, 2) for value in values[steps].tolist()]
            axes.append({"low": round(middle - half, 3), "high": round(middle + half, 3), "values": samples})
        data.append({"axes": axes})
    return {"rate": IMU_RATE, "lead": lead, "window": IMU_WINDOW, "plots": data}


READINGS = {"taxels": taxel_readings, "imu": imu_readings}


def main(renders_dir: Path, scripts_dir: Path) -> None:
    shots = json.loads((ROOT / "src/data/showcase/shots.json").read_text())
    out_dir = ROOT / "static/media/landing"
    out_dir.mkdir(parents=True, exist_ok=True)

    excerpts = {}
    for shot in shots:
        start, end = shot["clip"]
        clip = out_dir / f"{shot['id']}.mp4"
        fit = f"scale={WIDTH}:{WIDTH * 9 // 16}:force_original_aspect_ratio=increase,crop={WIDTH}:{WIDTH * 9 // 16}"
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-ss", f"{start}", "-to", f"{end}", "-i", str(renders_dir / f"{shot['id']}.mp4")]
            + ["-vf", f"fps={FPS},{fit}", "-an", "-c:v", "libx264", "-preset", "slow", "-crf", f"{shot.get('crf', CRF)}"]
            + ["-pix_fmt", "yuv420p", "-movflags", "+faststart", str(clip)],
            check=True,
        )
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-ss", f"{shot.get('poster', 1.0)}", "-i", str(clip), "-frames:v", "1"]
            + ["-q:v", "4", str(out_dir / f"{shot['id']}.jpg")],
            check=True,
        )
        print(f"{clip.name}: {clip.stat().st_size / 1e6:.1f} MB, {end - start:.1f} s")

        if "readings" in shot:
            with np.load(renders_dir / f"{shot['id']}.npz") as readings:
                data = READINGS[shot["readings"]["kind"]](readings, start, end)
            (out_dir / f"{shot['id']}.json").write_text(json.dumps(data, separators=(",", ":")) + "\n")

        lines = (scripts_dir / f"{shot['id']}.py").read_text().splitlines()
        begin = next(i for i, line in enumerate(lines) if line.strip() == "# showcase:start")
        stop = next(i for i, line in enumerate(lines) if line.strip() == "# showcase:end")
        # The lines between 'showcase:hide' and 'showcase:show' run but stay off the page: the viewer, the solver
        # bounds and the floor.
        body, is_hidden = [], False
        for line in lines[begin + 1 : stop]:
            if line.strip() in ("# showcase:hide", "# showcase:show"):
                is_hidden = line.strip() == "# showcase:hide"
            elif not is_hidden and not line.lstrip().startswith("#"):
                body.append(line)
        indent = min(len(line) - len(line.lstrip()) for line in body if line.strip())
        code = "\n".join(line[indent:] for line in body)
        # A call whose arguments are all hidden closes on its own line, so it joins back into one.
        code = re.sub(r"\(\n\s*\)", "()", code)
        # The excerpt opens with the module imports of the script that its code uses, in the order of the script.
        header, i_previous = "", None
        for i_line, line in enumerate(lines):
            match = re.fullmatch(r"import (\S+)(?: as (\S+))?|from \S+ import (.+)", line)
            if match:
                names = [match[2] or match[1].split(".")[0]] if match[1] else match[3].split(", ")
                if any(re.search(rf"\b{name}\b", code) for name in names):
                    # The blank line between two groups of imports stays.
                    if i_previous is not None:
                        header += "\n\n" if i_line - i_previous > 1 else "\n"
                    header, i_previous = header + line, i_line
        excerpts[shot["id"]] = header + "\n\n" + code
    (ROOT / "src/data/showcase/generated.json").write_text(json.dumps({"excerpts": excerpts}, indent=2) + "\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
