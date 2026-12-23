//! Lets the website show what the compiler did. All decisions are the compiler's own.

use compiler_lab::{
    Diagnostic, SourceFile, Span, Token, TokenKind, TraceStep, lex, outline, trace_program,
};
use serde_json::{Value, json};
use wasm_bindgen::prelude::wasm_bindgen;

/// Lexes and parses the source and returns the tokens, steps, tree and errors as JSON.
#[wasm_bindgen]
#[must_use]
pub fn analyze(text: &str) -> String {
    let source = SourceFile::new(text).expect("browser text is far below 4 GiB");
    let lexed = lex(&source);
    let (parsed, steps) = trace_program(&lexed);
    let place = |span: Span| Place::new(text, span);

    let tokens: Vec<Value> = lexed
        .tokens()
        .iter()
        .filter(|token| token.kind() != TokenKind::Eof)
        .map(|token| json!({ "kind": format!("{:?}", token.kind()), "place": place(token.span()).json() }))
        .collect();
    let steps: Vec<Value> = steps
        .iter()
        .map(|step| match step {
            TraceStep::Compared(comparison) => json!({
                "type": "compared",
                "place": place(comparison.operator).json(),
                "power": comparison.binding_power,
                "minimum": comparison.minimum,
                "taken": comparison.taken,
            }),
            TraceStep::Formed(node) => json!({
                "type": "formed",
                "label": node.kind().label(),
                "place": place(node.span()).json(),
            }),
        })
        .collect();
    let tree: Option<Vec<Value>> = parsed.tree().map(|tree| {
        outline(tree)
            .iter()
            .map(|row| {
                json!({
                    "depth": row.depth,
                    "label": row.label,
                    "place": place(row.span).json(),
                    "expression": row.expression,
                })
            })
            .collect()
    });
    let problem = |diagnostic: &Diagnostic| {
        json!({
            "code": diagnostic.code(),
            "place": place(diagnostic.span()).json(),
            "text": source.diagnostic_view(*diagnostic).to_string(),
        })
    };
    let problems: Vec<Value> = lexed
        .diagnostics()
        .iter()
        .chain(parsed.diagnostics())
        .map(problem)
        .collect();
    json!({
        "tokens": tokens,
        "steps": steps,
        "tree": tree,
        "problems": problems,
        "bytes": {
            "source": text.len(),
            "tokens": tokens.len() * size_of::<Token>(),
            "words": lexed.tokens().iter().map(|token| token.span().len()).sum::<u32>(),
        },
    })
    .to_string()
}

/// A span with offsets that JavaScript can use, since its strings count UTF-16 units.
struct Place<'text> {
    start: usize,
    end: usize,
    text: &'text str,
}

impl<'text> Place<'text> {
    fn new(source: &'text str, span: Span) -> Self {
        let units = |bytes: u32| source[..bytes as usize].encode_utf16().count();
        Self {
            start: units(span.start()),
            end: units(span.end()),
            text: &source[span.start() as usize..span.end() as usize],
        }
    }

    fn json(&self) -> Value {
        json!({ "start": self.start, "end": self.end, "text": self.text })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn offsets_count_utf16_units() {
        let result: Value = serde_json::from_str(&analyze("// \u{1F600}\n1 + é;")).expect("JSON");
        assert_eq!(result["tokens"][0]["place"]["start"], 6);
        assert_eq!(result["problems"][0]["place"]["start"], 10);
        assert_eq!(result["problems"][0]["place"]["text"], "é");
        assert_eq!(result["tree"], Value::Null);
    }
}
