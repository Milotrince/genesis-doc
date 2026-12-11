import { translate } from "@site/src/content/Translate";
import { useState } from "react";

import Frame, { Choice } from "@site/src/runtime/Frame";
import styles from "@site/src/runtime/styles/indexing.module.css";

const N_DOFS = 9;

function list(values: number[]) {
  return `[${values.join(", ")}]`;
}

/** The cells a batched getter reads, and the shape it returns, for a choice of n_envs, dofs and envs_idx. */
export function BatchShapes() {
  const [nEnvs, setNEnvs] = useState(4);
  const [dofs, setDofs] = useState<number[]>([]);
  const [envs, setEnvs] = useState<number[]>([]);
  const batched = nEnvs > 0;
  const rows = batched ? nEnvs : 1;
  const selectedDofs = dofs.length ? dofs : [...Array(N_DOFS).keys()];
  const selectedEnvs = envs.length ? envs : [...Array(rows).keys()];

  const toggle = (values: number[], value: number) =>
    (values.includes(value) ? values.filter((v) => v !== value) : [...values, value]).sort((a, b) => a - b);

  const args = [
    dofs.length ? `dofs_idx_local=${list(dofs)}` : null,
    batched && envs.length ? `envs_idx=${list(envs)}` : null,
  ].filter(Boolean);
  const shape = batched ? `(${selectedEnvs.length}, ${selectedDofs.length})` : `(${selectedDofs.length},)`;

  return (
    <Frame
      title={translate({ id: "batch.title" })}
      caption={translate({ id: "batch.caption" })}
      controls={
        <Choice
          label="n_envs"
          value={nEnvs}
          options={[0, 1, 4, 8].map((value) => ({ value, label: String(value) }))}
          onChange={(value) => {
            setNEnvs(value);
            setEnvs([]);
          }}
        />
      }
    >
      <div className={styles.gridWrap}>
        <div className={styles.grid} style={{ gridTemplateColumns: `auto repeat(${N_DOFS}, 2.25rem)` }}>
          <span className={styles.corner}>{batched ? "env \\ dof" : "dof"}</span>
          {[...Array(N_DOFS).keys()].map((dof) => (
            <button
              key={`dof-${dof}`}
              type="button"
              className={dofs.includes(dof) ? styles.headActive : styles.head}
              onClick={() => setDofs((values) => toggle(values, dof))}
            >
              {dof}
            </button>
          ))}
          {[...Array(rows).keys()].map((env) => [
            batched ? (
              <button
                key={`env-${env}`}
                type="button"
                className={envs.includes(env) ? styles.headActive : styles.head}
                onClick={() => setEnvs((values) => toggle(values, env))}
              >
                {env}
              </button>
            ) : (
              <span key={`env-${env}`} className={styles.head}>
                -
              </span>
            ),
            ...[...Array(N_DOFS).keys()].map((dof) => (
              <span
                key={`${env}-${dof}`}
                className={selectedDofs.includes(dof) && selectedEnvs.includes(env) ? styles.cellActive : styles.cell}
              />
            )),
          ])}
        </div>
      </div>
      <div className={styles.code}>
        <span className={styles.codeMuted}>q = </span>franka.get_dofs_position({args.join(", ")})
        <br />
        <span className={styles.codeMuted}>q.shape == </span>
        {shape}
      </div>
    </Frame>
  );
}

type Entity = { name: string; dofs: number };

const entities: Entity[] = [
  { name: "plane", dofs: 0 },
  { name: "franka", dofs: 9 },
  { name: "cube", dofs: 6 },
];

/** One solver array holding the dofs of every rigid entity, and the offset that maps local to global indices. */
export function IndexingExplorer() {
  const [hover, setHover] = useState<{ entity: number; local: number } | null>({ entity: 2, local: 2 });
  const starts = entities.reduce<number[]>((acc, entity, i) => [...acc, i === 0 ? 0 : acc[i - 1] + entities[i - 1].dofs], []);
  const total = entities.reduce((sum, entity) => sum + entity.dofs, 0);
  const current = hover ? entities[hover.entity] : null;

  return (
    <Frame
      title={translate({ id: "indexing.title" })}
      caption={translate({ id: "indexing.caption" })}
    >
      <div className={styles.strip} role="list">
        {entities.map((entity, i) => (
          <div key={entity.name} className={styles.segment} style={{ flexGrow: Math.max(entity.dofs, 1.5) }} role="listitem">
            <div className={styles.segmentName}>
              {entity.name}
              <span className={styles.codeMuted}>
                {" "}
                dof_start={starts[i]}
              </span>
            </div>
            <div className={styles.cells}>
              {entity.dofs === 0 && <div className={styles.empty}>{translate({ id: "indexing.noDofs" })}</div>}
              {[...Array(entity.dofs).keys()].map((local) => {
                const active = hover?.entity === i && hover.local === local;
                return (
                  <button
                    key={local}
                    type="button"
                    className={active ? styles.dofActive : styles.dof}
                    onMouseEnter={() => setHover({ entity: i, local })}
                    onFocus={() => setHover({ entity: i, local })}
                    aria-label={`${entity.name} dof ${local}`}
                  >
                    <span className={styles.local}>{local}</span>
                    <span className={styles.global}>{starts[i] + local}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className={styles.legend}>
        <span>
          <span className={styles.local}>0</span> {translate({ id: "indexing.local" })}
        </span>
        <span>
          <span className={styles.global}>0</span>{" "}
          {translate({ id: "indexing.global" })} {total}
        </span>
      </div>
      {hover && current && (
        <div className={styles.code}>
          {current.name}.get_dofs_position(dofs_idx_local=[{hover.local}])
          <br />
          <span className={styles.codeMuted}>
            # reads global dof {hover.local} + {current.name}.dof_start = {hover.local + starts[hover.entity]}
          </span>
        </div>
      )}
    </Frame>
  );
}
