import Link from "@docusaurus/Link";
import { translate } from "@site/src/content/Translate";
import { useEffect, useState } from "react";
import { Button } from "@site/src/runtime/Button";

import Frame, { Choice, Slider } from "@site/src/runtime/Frame";
import styles from "@site/src/runtime/styles/pipeline.module.css";

type Stage = { id: string; label: string; about: string; to?: string; group?: "substep" };

function useStages(view: "step" | "rigid", substeps: number): Stage[] {
  if (view === "rigid") {
    return [
      {
        id: "fk",
        label: translate({ id: "pipeline.rigid.fk" }),
        about: translate({ id: "pipeline.rigid.fk.about" }),
        to: "/concepts/physics/rigid-solver/forward-dynamics/#kinematics",
      },
      {
        id: "mass",
        label: translate({ id: "pipeline.rigid.mass" }),
        about: translate({ id: "pipeline.rigid.mass.about" }),
        to: "/concepts/physics/rigid-solver/forward-dynamics/#mass-matrix",
      },
      {
        id: "forces",
        label: translate({ id: "pipeline.rigid.forces" }),
        about: translate({ id: "pipeline.rigid.forces.about" }),
        to: "/concepts/physics/rigid-solver/forward-dynamics/#forces-before-contact",
      },
      {
        id: "broad",
        label: translate({ id: "pipeline.rigid.broad" }),
        about: translate({ id: "pipeline.rigid.broad.about" }),
        to: "/concepts/physics/rigid-solver/collision-detection/",
      },
      {
        id: "narrow",
        label: translate({ id: "pipeline.rigid.narrow" }),
        about: translate({ id: "pipeline.rigid.narrow.about" }),
        to: "/concepts/physics/rigid-solver/collision-detection/",
      },
      {
        id: "constraints",
        label: translate({ id: "pipeline.rigid.constraints" }),
        about: translate({ id: "pipeline.rigid.constraints.about" }),
        to: "/concepts/physics/rigid-solver/constraints/",
      },
      {
        id: "integrate",
        label: translate({ id: "pipeline.rigid.integrate" }),
        about: translate({ id: "pipeline.rigid.integrate.about" }),
        to: "/concepts/physics/rigid-solver/forward-dynamics/#integration",
      },
    ];
  }
  // The stages in the order the numbered list of docs/concepts/physics/scene-and-build.mdx gives, which is the home of that
  // fact: change both together.
  const physics: Stage[] = [];
  for (let i = 0; i < substeps; i++) {
    physics.push(
      {
        id: `pre-${i}`,
        group: "substep",
        label: translate({ id: "pipeline.step.pre" }),
        about: translate({ id: "pipeline.step.pre.about" }),
        to: "/concepts/physics/",
      },
      {
        id: `couple-${i}`,
        group: "substep",
        label: translate({ id: "pipeline.step.couple" }),
        about: translate({ id: "pipeline.step.couple.about" }),
        to: "/guides/physics/coupling/",
      },
      {
        id: `post-${i}`,
        group: "substep",
        label: translate({ id: "pipeline.step.post" }),
        about: translate({ id: "pipeline.step.post.about" }),
      },
    );
  }
  return [
    {
      id: "callbacks",
      label: translate({ id: "pipeline.step.callbacks" }),
      about: translate({ id: "pipeline.step.callbacks.about" }),
      to: "/api/engine/scene/#genesis.engine.scene.Scene.register_pre_step_callback",
    },
    {
      id: "recorders",
      label: translate({ id: "pipeline.step.recorders" }),
      about: translate({ id: "pipeline.step.recorders.about" }),
      to: "/guides/sensing/recorders/",
    },
    {
      id: "errors",
      label: translate({ id: "pipeline.step.errors" }),
      about: translate({ id: "pipeline.step.errors.about" }),
      to: "/api/engine/scene/#genesis.engine.scene.Scene.get_error_envs_mask",
    },
    ...physics,
    {
      id: "sensors",
      label: translate({ id: "pipeline.step.sensors" }),
      about: translate({ id: "pipeline.step.sensors.about" }),
      to: "/guides/sensing/",
    },
    {
      id: "visualizer",
      label: translate({ id: "pipeline.step.visualizer" }),
      about: translate({ id: "pipeline.step.visualizer.about" }),
      to: "/guides/viewer/visualization/",
    },
  ];
}

/** What one `scene.step()` runs, in order, and what one substep of the rigid solver runs. */
export default function StepPipeline({ initialView = "step" }: { initialView?: "step" | "rigid" }) {
  const [view, setView] = useState<"step" | "rigid">(initialView);
  const [substeps, setSubsteps] = useState(2);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const stages = useStages(view, substeps);

  useEffect(() => setIndex(0), [view, substeps]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    setPlaying(true);
  }, []);

  useEffect(() => {
    if (!playing) {
      return;
    }
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % stages.length), 1400);
    return () => window.clearInterval(timer);
  }, [playing, stages.length]);

  const current = stages[Math.min(index, stages.length - 1)];
  const substepOf = (stage: Stage) => (stage.group === "substep" ? Number(stage.id.split("-")[1]) : null);

  // Consecutive stages of one substep share a row, every other stage has a row of its own.
  const groups: { substep: number | null; items: { stage: Stage; i: number }[] }[] = [];
  stages.forEach((stage, i) => {
    const substep = substepOf(stage);
    const last = groups[groups.length - 1];
    if (substep !== null && last?.substep === substep) {
      last.items.push({ stage, i });
    } else {
      groups.push({ substep, items: [{ stage, i }] });
    }
  });

  const StageButton = ({ stage, i }: { stage: Stage; i: number }) => (
    <button
      type="button"
      className={`${styles.stageButton} ${i === index ? styles.active : ""} ${i < index ? styles.done : ""}`}
      onClick={() => {
        setIndex(i);
        setPlaying(false);
      }}
    >
      {stage.label}
    </button>
  );

  return (
    <Frame
      title={
        view === "step"
          ? translate({ id: "pipeline.title.step" })
          : translate({ id: "pipeline.title.rigid" })
      }
      caption={
        view === "step"
          ? translate({ id: "pipeline.caption.step" })
          : translate({ id: "pipeline.caption.rigid" })
      }
      controls={
        <>
          <Choice
            label={translate({ id: "pipeline.view" })}
            value={view}
            options={[
              { value: "step", label: "scene.step()" },
              { value: "rigid", label: translate({ id: "pipeline.view.rigid" }) },
            ]}
            onChange={setView}
          />
          {view === "step" && (
            <Slider label="substeps" value={substeps} min={1} max={4} step={1} onChange={setSubsteps} />
          )}
          <Button variant="secondary" size="sm" className={styles.play} onClick={() => setPlaying((value) => !value)}>
            {playing
              ? translate({ id: "pipeline.pause" })
              : translate({ id: "pipeline.play" })}
          </Button>
        </>
      }
    >
      <ol className={styles.track}>
        {groups.map((group) =>
          group.substep === null ? (
            group.items.map(({ stage, i }) => (
              <li key={stage.id} className={styles.row}>
                <StageButton stage={stage} i={i} />
              </li>
            ))
          ) : (
            <li key={`substep-${group.substep}`} className={styles.substep}>
              <span className={styles.substepTag}>
                substep {group.substep + 1} / {substeps}
              </span>
              <div className={styles.substepStages}>
                {group.items.map(({ stage, i }, k) => (
                  <span key={stage.id} className={styles.stageCell}>
                    {k > 0 && <span className={styles.arrow}>→</span>}
                    <StageButton stage={stage} i={i} />
                  </span>
                ))}
              </div>
            </li>
          ),
        )}
      </ol>
      <div className={styles.detail} aria-live="polite">
        <strong>{current.label}.</strong> {current.about}{" "}
        {current.to && (
          <Link to={current.to}>{translate({ id: "pipeline.readMore" })}</Link>
        )}
      </div>
    </Frame>
  );
}
