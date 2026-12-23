//! Generated programs, checked against rules written separately from the parser.

use compiler_lab::{
    BinaryOperator, ExprId, ExprKind, ExpressionTree, SourceFile, StmtKind, TokenKind, TraceStep,
    UnaryOperator, lex, parse_expression, parse_program, trace_program,
};
use proptest::prelude::*;

/// An expression as its author means it. Grouping is structure here, not syntax.
#[derive(Clone, Debug, PartialEq)]
enum Meaning {
    Atom(String),
    Prefix(char, Box<Meaning>),
    Infix(Box<Meaning>, char, Box<Meaning>),
}

fn meaning() -> impl Strategy<Value = Meaning> {
    let atom = prop_oneof!["[0-9]{1,4}", "[xyz_][a-z0-9_]{0,3}"].prop_map(Meaning::Atom);
    atom.prop_recursive(7, 60, 2, |inner| {
        prop_oneof![
            1 => (prop::sample::select(vec!['+', '-']), inner.clone())
                .prop_map(|(sign, operand)| Meaning::Prefix(sign, Box::new(operand))),
            3 => (inner.clone(), prop::sample::select(vec!['+', '-', '*', '/']), inner)
                .prop_map(|(left, sign, right)| Meaning::Infix(Box::new(left), sign, Box::new(right))),
        ]
    })
}

const fn strength(meaning: &Meaning) -> u8 {
    match meaning {
        Meaning::Infix(_, '+' | '-', _) => 1,
        Meaning::Infix(..) => 2,
        Meaning::Prefix(..) => 3,
        Meaning::Atom(_) => 4,
    }
}

/// Writes the expression with parentheses only where ordinary arithmetic needs them.
fn write(meaning: &Meaning, gap: &str) -> String {
    let wrap = |inner: &Meaning, needed: bool| {
        let text = write(inner, gap);
        if needed { format!("({text})") } else { text }
    };
    match meaning {
        Meaning::Atom(text) => text.clone(),
        Meaning::Prefix(sign, operand) => {
            format!("{sign}{gap}{}", wrap(operand, strength(operand) < 3))
        }
        Meaning::Infix(left, sign, right) => {
            let own = strength(meaning);
            let left = wrap(left, strength(left) < own);
            let right = wrap(right, strength(right) <= own);
            format!("{left}{gap}{sign}{gap}{right}")
        }
    }
}

fn read(source: &SourceFile<'_>, tree: &ExpressionTree, id: ExprId) -> Meaning {
    let node = tree.node(id);
    match node.kind() {
        ExprKind::Integer | ExprKind::Name => {
            Meaning::Atom(source.span_text(node.span()).to_owned())
        }
        ExprKind::Group { expression } => read(source, tree, expression),
        ExprKind::Unary { operator, operand } => {
            let sign = match operator {
                UnaryOperator::Positive => '+',
                UnaryOperator::Negate => '-',
            };
            Meaning::Prefix(sign, Box::new(read(source, tree, operand)))
        }
        ExprKind::Binary {
            left,
            operator,
            right,
        } => {
            let sign = match operator {
                BinaryOperator::Add => '+',
                BinaryOperator::Subtract => '-',
                BinaryOperator::Multiply => '*',
                BinaryOperator::Divide => '/',
            };
            Meaning::Infix(
                Box::new(read(source, tree, left)),
                sign,
                Box::new(read(source, tree, right)),
            )
        }
    }
}

/// Text that is often nearly valid, with a few characters the language does not know.
fn program_like() -> impl Strategy<Value = String> {
    let piece = prop::sample::select(vec![
        "let ",
        "fn ",
        "return ",
        "x",
        "y1",
        "42",
        "(",
        ")",
        "{",
        "}",
        ",",
        ":",
        ";",
        "+",
        "-",
        "*",
        "/",
        "=",
        "->",
        ">",
        " ",
        "\n",
        "\r\n",
        "\t",
        "// note\n",
        "π",
        "😀",
        "\"",
        "\u{0}",
    ]);
    prop::collection::vec(piece, 0..80).prop_map(|pieces| pieces.concat())
}

/// Line and column, found by walking the characters.
fn position(text: &str, offset: usize) -> (usize, usize) {
    let mut place = (1, 1);
    for (index, character) in text.char_indices() {
        if index >= offset {
            break;
        }
        place = if character == '\n' {
            (place.0 + 1, 1)
        } else {
            (place.0, place.1 + 1)
        };
    }
    place
}

proptest! {
    #![proptest_config(ProptestConfig { cases: 1000, ..ProptestConfig::default() })]

    #[test]
    fn expressions_mean_what_arithmetic_says(
        expected in meaning(),
        gap in prop::sample::select(vec!["", " ", "\n\t", " // note\n"]),
    ) {
        let text = write(&expected, gap);
        let source = SourceFile::new(&text).expect("small");
        let parsed = parse_expression(&lex(&source));
        prop_assert!(parsed.diagnostics().is_empty(), "{}", text);
        let tree = parsed.tree().expect("a tree without errors");
        prop_assert_eq!(read(&source, tree, tree.root()), expected, "{}", text);
        prop_assert_eq!(source.span_text(tree.node(tree.root()).span()), &text);
    }

    #[test]
    fn any_text_gives_a_tree_or_errors_at_real_places(
        text in prop_oneof![program_like(), any::<String>()],
    ) {
        let source = SourceFile::new(&text).expect("small");
        let lexed = lex(&source);

        let mut end = 0;
        let mut skipped = String::new();
        for token in lexed.tokens() {
            let (start, next) = (token.span().start() as usize, token.span().end() as usize);
            prop_assert!(end <= start && start <= next);
            skipped.push_str(&text[end..start]);
            prop_assert_eq!(token.span().is_empty(), token.kind() == TokenKind::Eof);
            end = next;
        }
        prop_assert_eq!(end, text.len());
        let unknown = lexed.diagnostics().len();
        prop_assert!(skipped.contains("//") || skipped.chars().filter(|c| !" \t\r\n".contains(*c)).count() == unknown);

        let parsed = parse_program(&lexed);
        prop_assert_eq!(parsed.tree().is_none(), !parsed.diagnostics().is_empty());
        for diagnostic in lexed.diagnostics().iter().chain(parsed.diagnostics()) {
            let found = source.position(diagnostic.span());
            prop_assert_eq!((found.line(), found.column()), position(&text, diagnostic.span().start() as usize));
            prop_assert!(source.diagnostic_view(*diagnostic).to_string().contains('^'));
        }
    }

    #[test]
    fn tracing_does_not_change_the_result(text in program_like()) {
        let source = SourceFile::new(&text).expect("small");
        let lexed = lex(&source);
        let (traced, steps) = trace_program(&lexed);
        prop_assert_eq!(&traced, &parse_program(&lexed));
        for step in &steps {
            if let TraceStep::Compared(comparison) = step {
                prop_assert_eq!(comparison.taken, comparison.binding_power >= comparison.minimum);
            }
        }
        if let Some(tree) = traced.tree() {
            let formed: Vec<_> = steps.iter().filter_map(|step| match step {
                TraceStep::Formed(node) => Some(*node),
                TraceStep::Compared(_) => None,
            }).collect();
            prop_assert_eq!(&formed[..], tree.expressions());
            let taken = steps.iter().filter(|step| matches!(step, TraceStep::Compared(c) if c.taken)).count();
            let binary = formed.iter().filter(|node| matches!(node.kind(), ExprKind::Binary { .. })).count();
            prop_assert_eq!(taken, binary);
        }
    }
}

#[test]
fn deep_nesting_is_one_error_instead_of_a_crash() {
    for open in ["(", "-", "{", "-("] {
        let text = open.repeat(200_000);
        let source = SourceFile::new(&text).expect("small");
        let parsed = parse_program(&lex(&source));
        assert!(parsed.tree().is_none());
        assert_eq!(parsed.diagnostics()[0].code(), "PARSE004", "{open}");
    }
}

#[test]
fn long_sums_are_not_nested() {
    let text = format!("0{};", " + 1".repeat(50_000));
    let source = SourceFile::new(&text).expect("small");
    let parsed = parse_program(&lex(&source));
    let tree = parsed.tree().expect("a valid sum");
    assert!(matches!(
        tree.statements()[0].kind(),
        StmtKind::Expression { .. }
    ));
    assert_eq!(compiler_lab::outline(tree).len(), 100_002);
}
