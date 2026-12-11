"""Encode the showcase renders into the clips of the landing-page slider, and export the code of each shot.

The renders and the scene scripts live in the genesis-world-examples workspace. This script reads the shots, their order
and the part of each render to keep from `src/data/showcase/shots.json`, where `poster` optionally sets the time of the
poster in the clip (1 s by default), and `crf` the quality of a clip that would weigh too much. It writes one clip and
one poster per shot to `static/media/landing/`, and the code between the `showcase` markers of each script, with the
imports it uses, to `src/data/showcase/generated.json`:

    python scripts/landing/build_hero_video.py <renders dir> <scene scripts dir>

It needs ffmpeg with libx264 on the PATH.
"""

import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).parents[2]
WIDTH, CRF = 2560, 26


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
            + ["-vf", f"fps=30,{fit}", "-an", "-c:v", "libx264", "-preset", "slow", "-crf", f"{shot.get('crf', CRF)}"]
            + ["-pix_fmt", "yuv420p", "-movflags", "+faststart", str(clip)],
            check=True,
        )
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-ss", f"{shot.get('poster', 1.0)}", "-i", str(clip), "-frames:v", "1"]
            + ["-q:v", "4", str(out_dir / f"{shot['id']}.jpg")],
            check=True,
        )
        print(f"{clip.name}: {clip.stat().st_size / 1e6:.1f} MB, {end - start:.1f} s")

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
