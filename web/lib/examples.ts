export type Example = { id: string; label: string; source: string };

/** The committed programs, in the order the page offers them. */
export const labels: Record<string, string> = {
  precedence: "Times before plus",
  "left-to-right": "Left to right",
  grouping: "Parentheses",
  function: "A function",
  "missing-operand": "Missing number",
  "several-errors": "Several errors",
  "unknown-character": "Unknown character",
};
