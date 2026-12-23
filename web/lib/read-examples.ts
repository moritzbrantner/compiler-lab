import { readFileSync } from "node:fs";
import { join } from "node:path";

import { type Example, labels } from "./examples";

/** Reads the programs that `tests/corpus.rs` checks. Runs only while the site is built. */
export function readExamples(): Example[] {
  const directory = join(process.cwd(), "../corpus");
  return Object.entries(labels).map(([id, label]) => ({
    id,
    label,
    source: readFileSync(join(directory, `${id}.lab`), "utf8").trimEnd(),
  }));
}
