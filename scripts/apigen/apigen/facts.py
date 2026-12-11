"""Read the engine facts the interactive figures show from the genesis-world source, so that they follow it."""

import ast
import xml.etree.ElementTree as ET
from pathlib import Path

import griffe

SOLVERS = ("rigid", "mpm", "sph", "pbd", "fem")
# The drone the drones guide and its figure use, as `gs.morphs.Drone(file=...)` takes it.
DRONE_FILE = "urdf/drones/cf2x.urdf"


def _default(cls: griffe.Class, name: str) -> object:
    return ast.literal_eval(str(cls.all_members[name].value))


def engine_facts(package: griffe.Module, src_root: Path) -> dict:
    sim = package["options.solvers.SimOptions"]
    rigid = package["options.solvers.RigidOptions"]
    legacy = package["options.solvers.LegacyCouplerOptions"]
    drone = package["options.morphs.Drone"]

    # A pair flag of the legacy coupler is a boolean field named after its two solvers.
    pairs = [
        name.split("_")
        for name, member in legacy.members.items()
        if "pydantic-field" in member.labels and len(name.split("_")) == 2 and set(name.split("_")) <= set(SOLVERS)
    ]

    urdf = ET.parse(src_root / "genesis" / "assets" / DRONE_FILE)
    properties = urdf.find("properties").attrib
    links = {link.get("name"): link for link in urdf.iter("link")}
    propellers = []
    for name, spin in zip(_default(drone, "propellers_link_name"), _default(drone, "propellers_spin")):
        x, y, _ = (float(v) for v in links[name].find("inertial/origin").get("xyz").split())
        propellers.append({"link": name, "x": x, "y": y, "spin": spin})

    return {
        "gravity": _default(sim, "gravity"),
        # The default integrator of the rigid solver, by its name in `gs.integrator`.
        "rigidIntegrator": str(rigid.all_members["integrator"].value).rsplit(".", 1)[-1],
        "legacyCouplerPairs": [{"flag": "_".join(pair), "solvers": pair} for pair in pairs],
        "drone": {
            "file": DRONE_FILE,
            "kf": float(properties["kf"]),
            "km": float(properties["km"]),
            "mass": sum(float(mass.get("value")) for mass in urdf.iter("mass")),
            "propellers": propellers,
        },
    }
