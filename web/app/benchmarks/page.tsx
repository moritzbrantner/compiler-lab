import type { Metadata } from "next";

import { Benchmarks } from "../../components/benchmarks";

export const metadata: Metadata = {
  title: "Benchmarks",
  description: "What a compiler saves by remembering places instead of copying words.",
};

export default function Page() {
  return <Benchmarks />;
}
