import { type SnapshotFrom, setup } from "xstate";

/**
 * What a visitor can do and what they must then see, written by hand. It imports
 * nothing from the site, so a wrong page cannot make its own expectation wrong.
 */

type Shown = {
  heading: string;
  /** The button that shows as chosen. Your own program is none of the examples. */
  pressed?: string;
  /** What the parser says about the step in view. */
  says?: string;
  errors?: string[];
};

const parser = "How a compiler reads a program";
const benchmarks = "What copying words costs";
const program = (pressed: string, says?: string, errors?: string[]): Shown => ({
  heading: parser,
  pressed,
  says,
  errors,
});
const missing = ["PARSE001"];
const several = ["PARSE101", "PARSE102", "PARSE103"];

/** Text the visitor types, and the address that must hold it afterwards. */
export const typed = "x * (y + 1);";
const own = "/?source=x+*+%28y+%2B+1%29%3B";

/** Every address in the site. */
export const addresses: Record<string, Shown> = {
  "/": program("Times before plus", "Formed Subtract: 1 + 2 * 3 - 4"),
  "/?step=1": program("Times before plus", "Formed Number: 1"),
  "/?step=2": program(
    "Times before plus",
    "+ has strength 1 and 0 is enough here, so it takes the value before it.",
  ),
  "/?example=left-to-right": program("Left to right", "Formed Subtract: 8 - 3 - 1"),
  "/?example=left-to-right&step=1": program("Left to right", "Formed Number: 8"),
  "/?example=grouping": program("Parentheses", "Formed Multiply: -(value + 2) * +3"),
  "/?example=grouping&step=1": program("Parentheses", "Formed Name: value"),
  "/?example=function": program(
    "A function",
    "Formed Multiply: (width - border) * (height - border)",
  ),
  "/?example=function&step=1": program("A function", "Formed Number: 2"),
  "/?example=missing-operand": program(
    "Missing number",
    "+ has strength 1 and 0 is enough here, so it takes the value before it.",
    missing,
  ),
  "/?example=missing-operand&step=1": program("Missing number", "Formed Number: 1", missing),
  "/?example=several-errors": program("Several errors", "Formed Number: 4", several),
  "/?example=several-errors&step=1": program("Several errors", "Formed Number: 3", several),
  "/?example=unknown-character": program("Unknown character", undefined, ["LEX001", "PARSE101"]),
  [own]: { heading: parser, says: "Formed Multiply: x * (y + 1)" },
  [`${own}&step=1`]: { heading: parser, says: "Formed Name: x" },
  "/benchmarks/": { heading: benchmarks, pressed: "Short names" },
  "/benchmarks/?workload=long-names": { heading: benchmarks, pressed: "Long names" },
};

export type Event =
  | { type: "OPEN"; link: string; to: string }
  | { type: "PICK"; button: string; to: string }
  | { type: "FIRST STEP" | "LAST STEP" | "BACK" | "FORWARD" | "RELOAD" }
  | { type: "PRESS FIRST STEP" | "PRESS NEXT" | "PRESS PREVIOUS" }
  | { type: "TYPE PROGRAM"; to: string };

export const events: Event[] = [
  { type: "OPEN", link: "Parser", to: "/" },
  { type: "OPEN", link: "Benchmarks", to: "/benchmarks/" },
  ...Object.entries(addresses)
    .filter(([address, { pressed }]) => pressed && !address.includes("step="))
    .map(([to, { pressed }]) => ({ type: "PICK" as const, button: pressed!, to })),
  { type: "FIRST STEP" },
  { type: "LAST STEP" },
  { type: "PRESS FIRST STEP" },
  { type: "PRESS NEXT" },
  { type: "PRESS PREVIOUS" },
  { type: "BACK" },
  { type: "FORWARD" },
  { type: "RELOAD" },
  { type: "TYPE PROGRAM", to: own },
];

/** Longest history the model follows. Four let every page be followed by any other. */
const depth = 4;

type Context = { history: string[]; at: number };
const address = ({ history, at }: Context) => history[at]!;
const path = (to: string) => to.split("?")[0]!;
const withoutStep = (to: string) => to.replace(/[?&]step=\d$/, "");
const withFirstStep = (to: string) => `${to}${to.includes("?") ? "&" : "?"}step=1`;

function visit(context: Context, to: string): Context {
  if (to === address(context)) return context;
  const history = [...context.history.slice(0, context.at + 1), to];
  return { history, at: history.length - 1 };
}

function replace(context: Context, to: string): Context {
  return { ...context, history: context.history.with(context.at, to) };
}

const site = setup({ types: { context: {} as Context, events: {} as Event } });
const move = (next: (context: Context, event: Event) => Context) =>
  site.assign(({ context, event }) => next(context, event));
const to = (event: Event) => ("to" in event ? event.to : "");
const fits = (context: Context, event: Event) =>
  to(event) === address(context) || context.at + 1 < depth;

export const machine = site.createMachine({
  context: { history: ["/"], at: 0 },
  on: {
    OPEN: {
      guard: ({ context, event }) => fits(context, event),
      actions: move((context, event) => visit(context, to(event))),
    },
    PICK: {
      guard: ({ context, event }) =>
        path(address(context)) === path(event.to) && fits(context, event),
      actions: move((context, event) => visit(context, to(event))),
    },
    "FIRST STEP": {
      guard: ({ context }) =>
        !!addresses[address(context)]!.says && !address(context).includes("step="),
      actions: move((context) => replace(context, withFirstStep(address(context)))),
    },
    "LAST STEP": {
      guard: ({ context }) => address(context).includes("step="),
      actions: move((context) => replace(context, withoutStep(address(context)))),
    },
    "PRESS FIRST STEP": {
      guard: ({ context }) =>
        !!addresses[address(context)]!.says && !address(context).endsWith("step=1"),
      actions: move((context) => replace(context, withFirstStep(withoutStep(address(context))))),
    },
    // One program is enough to follow the buttons between two neighbouring steps.
    "PRESS NEXT": {
      guard: ({ context }) => address(context) === "/?step=1",
      actions: move((context) => replace(context, "/?step=2")),
    },
    "PRESS PREVIOUS": {
      guard: ({ context }) => address(context) === "/?step=2",
      actions: move((context) => replace(context, "/?step=1")),
    },
    BACK: {
      guard: ({ context }) => context.at > 0,
      actions: move((context) => ({ ...context, at: context.at - 1 })),
    },
    FORWARD: {
      guard: ({ context }) => context.at + 1 < context.history.length,
      actions: move((context) => ({ ...context, at: context.at + 1 })),
    },
    // Everything a visitor sees is in the address, so a reload changes nothing.
    RELOAD: { actions: () => {} },
    "TYPE PROGRAM": {
      guard: ({ context, event }) => path(address(context)) === "/" && fits(context, event),
      actions: move((context, event) => visit(context, to(event))),
    },
  },
});

export type State = SnapshotFrom<typeof machine>;
export const addressOf = (state: State) => address(state.context);
