# compiler-lab

A focused laboratory for language implementation experiments, progressing from parsing foundations through ASTs and IRs to optimization and execution/code generation.

## Design principles

- Keep source text authoritative; derived structures should reference spans instead of copying text by default.
- Make every compiler stage deterministic and independently testable.
- Preserve explicit diagnostics rather than silently recovering across semantic boundaries.
- Prefer reusable, inspectable intermediate representations over framework-heavy abstractions.
- Measure materialization and recomputation before adding performance budgets.

## Website

[Compiler Lab](https://moritzbrantner.github.io/compiler-lab/) runs the Rust compiler as WebAssembly:

- The parser page steps through every binding-power decision and formed node, for the programs in `corpus/` or your own.
- [Benchmarks](https://moritzbrantner.github.io/compiler-lab/benchmarks/) compares tokens that remember a place with tokens that copy their word. The copying method is a model built only for this comparison in `examples/performance.rs`.

```sh
./scripts/build-wasm.sh
cd web
bun install
bun run dev
```

## Checks

- `tests/properties.rs` writes random expressions with the fewest parentheses arithmetic allows and checks that the parser reads them back unchanged. It also feeds the compiler arbitrary text.
- `corpus/` holds programs with their exact tree or errors. Run `UPDATE_CORPUS=1 cargo test --test corpus` after an intended change.
- `scripts/performance.py check` compares exact sizes and counts with `.performance/results.json`.
- `bun run test:browser` in `web/` walks journeys generated from `web/test/journeys/model.ts`.

The [roadmap](ROADMAP.md) lists what comes next.
