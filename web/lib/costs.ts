import committed from "../../.performance/results.json";

export type Method = "spans" | "copies";
export type Measure = "token_bytes" | "copied_bytes";
export type Row = {
  method: Method;
  functions: number;
  source_bytes: number;
  tokens: number;
  expressions: number;
  decisions: number;
  token_bytes: number;
  copied_bytes: number;
};
export type Workload = { id: string; results: Row[] };

/** The committed results that CI reproduces exactly. */
export const workloads = committed as Workload[];

export const workloadLabels: Record<string, { label: string; description: string }> = {
  "short-names": {
    label: "Short names",
    description: "Generated functions whose names have one letter, such as w and h.",
  },
  "long-names": {
    label: "Long names",
    description: "The same functions with names such as measured_width_in_pixels.",
  },
};

export const methods: { id: Method; label: string }[] = [
  { id: "spans", label: "Remember the place" },
  { id: "copies", label: "Copy the word" },
];

export const measures: { id: Measure; label: string; description: string }[] = [
  {
    id: "token_bytes",
    label: "Bytes kept",
    description: "Memory for the list of tokens, including any copied words.",
  },
  {
    id: "copied_bytes",
    label: "Bytes copied",
    description: "Source text that was written a second time.",
  },
];

/** Smallest 1, 2, 3 or 5 times a power of ten that covers the value. */
export function niceMaximum(value: number): number {
  const power = 10 ** Math.floor(Math.log10(Math.max(1, value)));
  return [1, 2, 3, 5, 10].map((step) => step * power).find((candidate) => candidate >= value)!;
}
