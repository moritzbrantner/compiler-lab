import { expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";

import { analyzeSource, describeStep, readStep } from "../../lib/compiler";
import { workloads } from "../../lib/benchmarks";
import { labels } from "../../lib/examples";
import { initSync } from "../../wasm/compiler_lab_wasm.js";

initSync({
  module: readFileSync(new URL("../../wasm/compiler_lab_wasm_bg.wasm", import.meta.url)),
});

test("the site offers every committed program", () => {
  const files = readdirSync(new URL("../../../corpus/", import.meta.url));
  const programs = files.filter((file) => file.endsWith(".lab"));
  expect(
    Object.keys(labels)
      .map((id) => `${id}.lab`)
      .toSorted(),
  ).toEqual(programs.toSorted());
});

test("places cut the same text out of a JavaScript string", () => {
  const source = "// \u{1F600} é\nlet a = 12 * b;";
  const { tokens, steps } = analyzeSource(source);
  expect(tokens.map(({ place }) => place.text)).toEqual(["let", "a", "=", "12", "*", "b", ";"]);
  for (const { place } of [...tokens, ...steps]) {
    expect(source.slice(place.start, place.end)).toBe(place.text);
  }
});

test("a stronger operator takes the value from a weaker one", () => {
  const said = analyzeSource("1 + 2 * 3;").steps.map(describeStep);
  expect(said).toEqual([
    "Formed Number: 1",
    "+ has strength 1 and 0 is enough here, so it takes the value before it.",
    "Formed Number: 2",
    "* has strength 3 and 2 is enough here, so it takes the value before it.",
    "Formed Number: 3",
    "Formed Multiply: 2 * 3",
    "Formed Add: 1 + 2 * 3",
  ]);
});

test("a step from the address is used only when it exists", () => {
  expect(readStep("1", 5)).toBe(0);
  for (const value of [undefined, null, "", "0", "7", "-1", "1.5", "x"]) {
    expect(readStep(value, 5)).toBe(5);
  }
});

test("both methods are compared on the same programs", () => {
  for (const { results } of workloads) {
    const [spans, copies] = ["spans", "copies"].map((method) =>
      results.filter((row) => row.method === method),
    );
    expect(spans!.map((row) => [row.functions, row.tokens])).toEqual(
      copies!.map((row) => [row.functions, row.tokens]),
    );
  }
});
