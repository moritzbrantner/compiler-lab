# AGENTS.md

## Scope

These rules apply to the whole repository.

## Compiler architecture

- Keep the original source buffer authoritative throughout front-end work.
- Tokens, diagnostics and syntax/semantic nodes should reference source by compact spans or stable IDs. Do not store copied lexeme/source strings unless ownership is required by semantics.
- Avoid whole-representation cloning between compiler stages or optimization passes. Prefer mutation through explicit local changes or construction of the next genuinely different representation.
- Expensive derived views such as formatted AST/IR, snapshots and debug dumps are on-demand observability surfaces, not ordinary pipeline state.
- Cache a derived analysis only when repeated use is demonstrated and the invalidation boundary is explicit.
- Make stage boundaries deterministic and fail closed on malformed internal state.

## Validation

Before a slice is integrated, run:

```text
cargo fmt --check
cargo clippy --workspace --all-targets --all-features -- -D warnings
cargo test --workspace --all-targets --all-features
./scripts/performance.py check
./scripts/build-wasm.sh && cd web && bun install && bun run check && bun run test:browser
```

Add focused regression tests for semantic changes. Prefer tests that prove stable spans, IDs, diagnostics and replayable outputs over broad snapshots.

## Performance evidence

Do not start with micro-optimizations or arbitrary timing budgets. First make multiplicative costs observable: source/IR bytes copied, materializations, node/pass visits, repeated analyses and allocation-heavy boundaries. Runtime budgets should come after repeated representative measurements.

`performance.py check` compares sizes and counts with `.performance/results.json`. Run `update` only for an intended change and explain the difference in the pull request.

## Website

`web/` uses the stack shared by all labs: a Next.js static export with React, TypeScript, Tailwind 4 and `@moritzbrantner/ui`, and Bun for installs, scripts and unit tests. Next.js prerenders the pages. The shared frame is described in [project sites](https://github.com/moritzbrantner/ui/blob/main/docs/project-sites.md). `web/wasm/` is generated.

Every token, decision, tree and error on the site comes from the Rust compiler through `crates/compiler-lab-wasm`. Do not reimplement any of it in TypeScript.

`web/test/journeys/model.ts` states what visitors can do and must see. It imports nothing from the site. Playwright runs journeys generated from it, so extend the model with each new page or control.
