//! What tokens cost when they refer to the source, against copying every word.
//!
//! Every value is a count or a size, never a time. `scripts/performance.py` compares the
//! output with the committed results.

use compiler_lab::{Lexed, SourceFile, Token, TokenKind, TraceStep, lex, trace_program};
use serde_json::{Value, json};

const FUNCTIONS: [usize; 5] = [8, 16, 32, 64, 128];

/// The usual alternative: every token owns the word it was read from.
struct CopiedToken {
    _kind: TokenKind,
    text: String,
}

fn program(functions: usize, long_names: bool) -> String {
    let [first, second, area] = if long_names {
        [
            "measured_width_in_pixels",
            "measured_height_in_pixels",
            "covered_area_in_pixels",
        ]
    } else {
        ["w", "h", "a"]
    };
    (0..functions)
        .map(|index| {
            format!(
                "fn f{index:03}({first}: number, {second}: number) -> number {{\n    \
                 let {area} = {first} * {second} + 2 * ({first} - 1);\n    return {area};\n}}\n"
            )
        })
        .collect()
}

fn copy_words(lexed: &Lexed<'_>) -> Vec<CopiedToken> {
    let copy = |token: &Token| CopiedToken {
        _kind: token.kind(),
        text: lexed.token_text(*token).to_owned(),
    };
    lexed.tokens().iter().map(copy).collect()
}

fn rows(functions: usize, long_names: bool) -> [Value; 2] {
    let text = program(functions, long_names);
    let source = SourceFile::new(&text).expect("small program");
    let lexed = lex(&source);
    let (parsed, steps) = trace_program(&lexed);
    let nodes = parsed.tree().expect("valid program").expressions().len();
    let decisions = steps
        .iter()
        .filter(|step| matches!(step, TraceStep::Compared(_)))
        .count();
    let copies = copy_words(&lexed);
    let copied: usize = copies.iter().map(|token| token.text.len()).sum();
    let row = |method: &str, token_bytes: usize, copied_bytes: usize| {
        json!({
            "method": method,
            "functions": functions,
            "source_bytes": text.len(),
            "tokens": lexed.tokens().len(),
            "expressions": nodes,
            "decisions": decisions,
            "token_bytes": token_bytes,
            "copied_bytes": copied_bytes,
        })
    };
    [
        row("spans", size_of_val(lexed.tokens()), 0),
        row("copies", size_of_val(&copies[..]) + copied, copied),
    ]
}

fn main() {
    let workload = |id: &str, long_names: bool| {
        let results: Vec<Value> = FUNCTIONS
            .iter()
            .flat_map(|functions| rows(*functions, long_names))
            .collect();
        json!({ "id": id, "results": results })
    };
    let workloads = [workload("short-names", false), workload("long-names", true)];
    println!(
        "{}",
        serde_json::to_string_pretty(&workloads).expect("results serialize")
    );
}
