import type { Metadata } from "next";

import { ParserSteps } from "../components/parser-steps";
import { readExamples } from "../lib/read-examples";

export const metadata: Metadata = {
  // The home page does not get the title template of the layout beside it.
  title: { absolute: "Parser · Compiler Lab" },
  description: "Follow a small compiler as it turns text into a tree, one decision at a time.",
};

export default function Page() {
  return <ParserSteps examples={readExamples()} />;
}
