import Link from "@docusaurus/Link";
import { translate } from "@site/src/content/Translate";
import { useState } from "react";

// The sensors live in src/data/sensors.json, which `npm run check` validates against the API reference.
import sensorData from "@site/src/data/sensors.json";

import { Choice } from "@site/src/runtime/Frame";
import { type Localized, useLocalized } from "./localized";
import styles from "@site/src/runtime/styles/sensors.module.css";

type Quantity = "motion" | "contact" | "geometry" | "image" | "temperature";

type Sensor = { page: string; title: Localized; classes: string[]; measures: Localized; quantities: Quantity[] };

const sensors = sensorData as Sensor[];

/** The built-in sensors, filtered by the quantity they measure, or all of them while no quantity is selected. */
export default function SensorPicker() {
  const [quantity, setQuantity] = useState<Quantity | null>(null);
  const localized = useLocalized();
  return (
    <div className={styles.picker}>
      <Choice
        label={translate({ id: "sensors.measure" })}
        value={quantity}
        options={[
          { value: "motion", label: translate({ id: "sensors.quantity.motion" }) },
          { value: "contact", label: translate({ id: "sensors.quantity.contact" }) },
          { value: "geometry", label: translate({ id: "sensors.quantity.geometry" }) },
          { value: "image", label: translate({ id: "sensors.quantity.image" }) },
          { value: "temperature", label: translate({ id: "sensors.quantity.temperature" }) },
        ]}
        onChange={setQuantity}
        onClear={() => setQuantity(null)}
      />
      <div className={styles.grid}>
        {sensors
          .filter((sensor) => quantity === null || sensor.quantities.includes(quantity))
          .map((sensor) => (
            <Link key={sensor.page} to={sensor.page} className={styles.card}>
              <span className={styles.title}>{localized(sensor.title)}</span>
              <span className={styles.measures}>{localized(sensor.measures)}</span>
              <span className={styles.classes}>
                {sensor.classes.map((name) => (
                  <code key={name}>gs.sensors.{name}</code>
                ))}
              </span>
            </Link>
          ))}
      </div>
    </div>
  );
}
