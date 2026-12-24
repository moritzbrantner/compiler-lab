import init, { analyze } from "../wasm/compiler_lab_wasm.js";

let ready: Promise<unknown> | undefined;

/** Loads the Rust compiler once. It makes every decision shown on the site. A failed load can be tried again. */
export function loadCompiler() {
  ready ??= init().catch((cause: unknown) => {
    ready = undefined;
    throw cause;
  });
  return ready;
}

/** `start` and `end` count JavaScript string units. */
export type Place = { start: number; end: number; text: string };
export type Token = { kind: string; place: Place };
export type Step =
  | { type: "compared"; place: Place; power: number; minimum: number; taken: boolean }
  | { type: "formed"; label: string; place: Place };
export type TreeRow = { depth: number; label: string; place: Place; expression: number | null };
export type Problem = { code: string; place: Place; text: string };
export type Analysis = {
  tokens: Token[];
  steps: Step[];
  tree: TreeRow[] | null;
  problems: Problem[];
  bytes: { source: number; tokens: number; words: number };
};

export function analyzeSource(source: string): Analysis {
  return JSON.parse(analyze(source)) as Analysis;
}

export const oneLine = (text: string) => text.replaceAll(/\s+/g, " ");

export function describeStep(step: Step): string {
  const text = oneLine(step.place.text);
  if (step.type === "formed") return `Formed ${step.label}: ${text}`;
  const { power, minimum } = step;
  return step.taken
    ? `${text} has strength ${power} and ${minimum} is enough here, so it takes the value before it.`
    : `${text} has strength ${power} but ${minimum} is needed here, so the value before it is complete.`;
}

/** The step in the address counts from 1. Anything else means the last step. */
export function readStep(value: string | null | undefined, last: number): number {
  const step = /^[1-9]\d*$/.test(value ?? "") ? Number(value) - 1 : last;
  return step <= last ? step : last;
}

const groups: Record<string, string> = {
  Let: "keyword",
  Fn: "keyword",
  Return: "keyword",
  Identifier: "name",
  Integer: "number",
};
export const groupOf = (kind: string) => groups[kind] ?? "symbol";
