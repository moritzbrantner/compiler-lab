import type { Metadata } from "next";

import { ParserSteps } from "../components/parser-steps";
import { readExamples } from "../lib/read-examples";

export const metadata: Metadata = {
  description: "Follow a small compiler as it turns text into a tree, one decision at a time.",
};

export default function Page() {
  return <ParserSteps examples={readExamples()} />;
}
