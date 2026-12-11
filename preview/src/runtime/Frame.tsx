import type { ReactNode } from "react";
export default function Frame({ title, caption, controls, children }: { title: ReactNode; caption?: ReactNode; controls?: ReactNode; children: ReactNode }) {
  return <figure className="preview-figure"><h3>{title}</h3>{children}{controls && <fieldset>{controls}</fieldset>}<figcaption>{caption}</figcaption></figure>;
}
export function Slider({ label, value, min, max, step, onChange, format }: { label: ReactNode; value: number; min: number; max: number; step: number; onChange: (value: number) => void; format?: (value: number) => string }) {
  return <label>{label} <input type="range" min={min} max={max} step={step} value={value} onChange={event => onChange(Number(event.target.value))} /> {format ? format(value) : value}</label>;
}
export function Choice<T extends string | number>({ label, value, options, onChange, onClear }: { label: ReactNode; value: T | null; options: { value: NoInfer<T>; label: ReactNode }[]; onChange: (value: NoInfer<T>) => void; onClear?: () => void }) {
  return <fieldset><legend>{label}</legend>{options.map(option => <button type="button" key={option.value} aria-pressed={value === option.value} onClick={() => value === option.value && onClear ? onClear() : onChange(option.value)}>{option.label}</button>)}</fieldset>;
}
