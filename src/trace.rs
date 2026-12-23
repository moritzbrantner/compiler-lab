use crate::{ExprNode, Span};

/// One question the expression parser answered: does this operator extend the operand before it?
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Comparison {
    /// The operator that comes next in the source.
    pub operator: Span,
    /// How strongly the operator pulls on the operand before it.
    pub binding_power: u8,
    /// What the surrounding expression requires.
    pub minimum: u8,
    /// Whether the operator was strong enough.
    pub taken: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TraceStep {
    Compared(Comparison),
    Formed(ExprNode),
}

/// Receives parser decisions. Ordinary parsing uses [`Untraced`], which compiles to nothing.
pub(crate) trait Observer {
    fn compared(&mut self, comparison: Comparison);
    fn formed(&mut self, node: ExprNode);
}

pub(crate) struct Untraced;

impl Observer for Untraced {
    fn compared(&mut self, _: Comparison) {}
    fn formed(&mut self, _: ExprNode) {}
}

impl Observer for &mut Vec<TraceStep> {
    fn compared(&mut self, comparison: Comparison) {
        self.push(TraceStep::Compared(comparison));
    }

    fn formed(&mut self, node: ExprNode) {
        self.push(TraceStep::Formed(node));
    }
}
