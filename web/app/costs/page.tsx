import type { Metadata } from "next";

import { Costs } from "../../components/costs";

export const metadata: Metadata = {
  title: "Costs",
  description: "What a compiler saves by remembering places instead of copying words.",
};

export default function Page() {
  return <Costs />;
}
