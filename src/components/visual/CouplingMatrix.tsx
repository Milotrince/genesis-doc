import Link from "@docusaurus/Link";
import { translate } from "@site/src/content/Translate";
import { useState } from "react";

import facts from "@site/src/data/engine-facts.json";

import Frame, { Choice } from "@site/src/runtime/Frame";
import styles from "@site/src/runtime/styles/coupling.module.css";

const solvers = ["Rigid", "MPM", "SPH", "PBD", "FEM"] as const;
type Solver = (typeof solvers)[number];
type Coupler = "legacy" | "sap" | "ipc";

const label = (solver: string) => solvers.find((name) => name.toLowerCase() === solver) as Solver;

// The legacy coupler's pairs are its flags, which apigen reads from LegacyCouplerOptions. The pairs of SAP and IPC
// are the contact handlers their couplers build (SAPCoupler.build, IPCCoupler), which no option names. A pair of one
// solver with itself is left to that solver unless the coupler takes it over.
const flags: Record<string, string> = Object.fromEntries(
  facts.legacyCouplerPairs.map(({ flag, solvers: [a, b] }) => [key(label(a), label(b)), flag]),
);
const pairs: Record<Coupler, string[]> = {
  legacy: Object.keys(flags),
  sap: ["Rigid-FEM", "FEM-FEM", "Rigid-Rigid"],
  ipc: ["Rigid-FEM", "FEM-FEM", "Rigid-Rigid"],
};

const pages: Record<Coupler, string> = {
  legacy: "/guides/physics/coupling/",
  sap: "/guides/physics/coupling/sap-coupler/",
  ipc: "/guides/physics/coupling/ipc-coupler/",
};

function key(a: Solver, b: Solver): string {
  const [i, j] = [solvers.indexOf(a), solvers.indexOf(b)].sort((x, y) => x - y);
  return `${solvers[i]}-${solvers[j]}`;
}

/** Which solver pairs each coupler resolves contact between. */
export default function CouplingMatrix() {
  const [coupler, setCoupler] = useState<Coupler>("legacy");
  const [hover, setHover] = useState<string | null>("Rigid-MPM");
  const supported = new Set(pairs[coupler]);

  const describe = (pair: string) => {
    const [a, b] = pair.split("-");
    if (supported.has(pair)) {
      if (coupler === "legacy") {
        return translate(
          { id: "coupling.legacy.pair" },
          { pair: `${a}-${b}`, flag: flags[pair] },
        );
      }
      return translate({ id: "coupling.pair" }, { pair: `${a}-${b}` });
    }
    if (a === b) {
      return translate(
        { id: "coupling.self" },
        { solver: a },
      );
    }
    return translate({ id: "coupling.none" }, { pair: `${a}-${b}` });
  };

  return (
    <Frame
      title={translate({ id: "coupling.title" })}
      caption={
        <>
          {translate({ id: "coupling.caption" })}
          <Link to={pages[coupler]}>{translate({ id: "coupling.open" })}</Link>
        </>
      }
      controls={
        <Choice
          label={translate({ id: "coupling.coupler" })}
          value={coupler}
          options={[
            { value: "legacy", label: translate({ id: "coupling.legacy" }) },
            { value: "sap", label: "SAP" },
            { value: "ipc", label: "IPC" },
          ]}
          onChange={setCoupler}
        />
      }
    >
      <div className={styles.wrap}>
        <div className={styles.matrix}>
          <span />
          {solvers.map((solver) => (
            <span key={solver} className={styles.colHead}>
              {solver}
            </span>
          ))}
          {solvers.map((row, i) => [
            <span key={row} className={styles.rowHead}>
              {row}
            </span>,
            ...solvers.map((col, j) => {
              const pair = key(row, col);
              const state = j < i ? "mirror" : supported.has(pair) ? "on" : i === j ? "self" : "off";
              return state === "mirror" ? (
                <span key={col} />
              ) : (
                <button
                  key={col}
                  type="button"
                  className={`${styles.cell} ${styles[state]} ${hover === pair ? styles.hover : ""}`}
                  onMouseEnter={() => setHover(pair)}
                  onFocus={() => setHover(pair)}
                  aria-label={describe(pair)}
                >
                  {state === "on" ? "●" : state === "self" ? "○" : ""}
                </button>
              );
            }),
          ])}
        </div>
        <div className={styles.legend}>
          <span>● {translate({ id: "coupling.legend.on" })}</span>
          <span>○ {translate({ id: "coupling.legend.self" })}</span>
        </div>
      </div>
      {hover && (
        <div className={styles.info} aria-live="polite">
          {describe(hover)}
        </div>
      )}
    </Frame>
  );
}
