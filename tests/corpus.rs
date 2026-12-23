//! Every `corpus/*.lab` file must give exactly the tree or errors in its `.expected` file.
//!
//! Run with `UPDATE_CORPUS=1` to rewrite the expectations after an intended change.

use std::{fs, path::Path};

use compiler_lab::{SourceFile, lex, outline_text, parse_program};

fn describe(text: &str) -> String {
    let source = SourceFile::new(text).expect("fixture must fit in one source unit");
    let lexed = lex(&source);
    let parsed = parse_program(&lexed);
    let mut result: String = lexed
        .diagnostics()
        .iter()
        .chain(parsed.diagnostics())
        .map(|diagnostic| format!("{}\n", source.diagnostic_view(*diagnostic)))
        .collect();
    if let Some(tree) = parsed.tree() {
        result.push_str(&outline_text(&source, tree));
    }
    result
}

#[test]
fn every_program_gives_its_recorded_tree_or_errors() {
    let directory = Path::new(env!("CARGO_MANIFEST_DIR")).join("corpus");
    let mut programs = 0;
    for entry in fs::read_dir(directory).expect("corpus directory") {
        let path = entry.expect("corpus entry").path();
        if path.extension().is_none_or(|extension| extension != "lab") {
            continue;
        }
        programs += 1;
        let actual = describe(&fs::read_to_string(&path).expect("program"));
        let expected = path.with_extension("expected");
        if std::env::var_os("UPDATE_CORPUS").is_some() {
            fs::write(&expected, &actual).expect("write expectation");
        }
        assert_eq!(
            actual,
            fs::read_to_string(&expected).expect("expectation"),
            "{}",
            path.display()
        );
    }
    assert_eq!(programs, 7);
}
