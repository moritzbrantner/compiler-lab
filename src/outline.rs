use core::fmt::Write as _;

use crate::{
    BinaryOperator, BlockId, ExprId, ExprKind, ProgramItem, ProgramTree, SourceFile, Span, StmtId,
    StmtKind, UnaryOperator,
};

/// One line of a printed tree.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct OutlineRow {
    pub depth: usize,
    pub label: &'static str,
    pub span: Span,
    /// The expression this row shows, as its position in the order of formation.
    pub expression: Option<usize>,
}

enum Pending {
    Item(ProgramItem),
    Statement(StmtId),
    Block(BlockId),
    Expression(ExprId),
}

/// Lists the tree from the outside in. Nothing is copied from the source.
///
/// The walk keeps its own stack, because a long sum is as deep as it is long.
#[must_use]
pub fn outline(tree: &ProgramTree) -> Vec<OutlineRow> {
    let mut rows = Vec::new();
    let mut pending: Vec<(usize, Pending)> = tree
        .items()
        .iter()
        .rev()
        .map(|item| (0, Pending::Item(*item)))
        .collect();
    while let Some((depth, next)) = pending.pop() {
        let mut children = Vec::new();
        let (label, span, expression) = match next {
            Pending::Item(ProgramItem::Statement(id)) => {
                pending.push((depth, Pending::Statement(id)));
                continue;
            }
            Pending::Item(ProgramItem::Function(id)) => {
                let function = tree.function(id);
                children.push(Pending::Block(function.body()));
                ("Function", function.span(), None)
            }
            Pending::Block(id) => {
                let statements = tree.block_statements(id);
                children.extend(statements.iter().map(|id| Pending::Statement(*id)));
                ("Block", tree.block(id).span(), None)
            }
            Pending::Statement(id) => {
                let statement = tree.statement(id);
                let label = match statement.kind() {
                    StmtKind::Let { initializer, .. } => {
                        children.push(Pending::Expression(initializer));
                        "Let"
                    }
                    StmtKind::Return { value } => {
                        children.extend(value.map(Pending::Expression));
                        "Return"
                    }
                    StmtKind::Expression { expression } => {
                        children.push(Pending::Expression(expression));
                        "Statement"
                    }
                    StmtKind::Block { block } => {
                        pending.push((depth, Pending::Block(block)));
                        continue;
                    }
                };
                (label, statement.span(), None)
            }
            Pending::Expression(id) => {
                let node = tree.expression(id);
                match node.kind() {
                    ExprKind::Integer | ExprKind::Name => {}
                    ExprKind::Group { expression } => {
                        children.push(Pending::Expression(expression))
                    }
                    ExprKind::Unary { operand, .. } => children.push(Pending::Expression(operand)),
                    ExprKind::Binary { left, right, .. } => {
                        children.push(Pending::Expression(left));
                        children.push(Pending::Expression(right));
                    }
                }
                (node.kind().label(), node.span(), Some(id.index()))
            }
        };
        rows.push(OutlineRow {
            depth,
            label,
            span,
            expression,
        });
        pending.extend(children.into_iter().rev().map(|child| (depth + 1, child)));
    }
    rows
}

/// Prints the tree as indented text, for fixtures and debugging.
#[must_use]
pub fn outline_text(source: &SourceFile<'_>, tree: &ProgramTree) -> String {
    let mut text = String::new();
    for row in outline(tree) {
        let excerpt = source.span_text(row.span).replace('\n', " ");
        let _ = writeln!(
            text,
            "{:indent$}{} `{excerpt}`",
            "",
            row.label,
            indent = row.depth * 2
        );
    }
    text
}

impl ExprKind {
    /// A short English name for the kind of expression.
    #[must_use]
    pub const fn label(self) -> &'static str {
        match self {
            Self::Integer => "Number",
            Self::Name => "Name",
            Self::Group { .. } => "Group",
            Self::Unary {
                operator: UnaryOperator::Positive,
                ..
            } => "Plus sign",
            Self::Unary {
                operator: UnaryOperator::Negate,
                ..
            } => "Negate",
            Self::Binary {
                operator: BinaryOperator::Add,
                ..
            } => "Add",
            Self::Binary {
                operator: BinaryOperator::Subtract,
                ..
            } => "Subtract",
            Self::Binary {
                operator: BinaryOperator::Multiply,
                ..
            } => "Multiply",
            Self::Binary {
                operator: BinaryOperator::Divide,
                ..
            } => "Divide",
        }
    }
}
