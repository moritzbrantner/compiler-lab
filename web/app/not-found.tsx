import { Button } from "@moritzbrantner/ui/components/stable/button";
import {
  PageActions,
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
} from "@moritzbrantner/ui/shell";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
  description: "This address has no page in Compiler Lab.",
};

export default function NotFound() {
  return (
    <PageContent>
      <PageHeader>
        <div className="grid gap-2">
          <PageTitle>Page not found</PageTitle>
          <PageDescription>
            Compiler Lab has two pages: the parser, which you can step through, and the benchmarks.
          </PageDescription>
        </div>
        <PageActions>
          <Button asChild>
            <Link href="/">Open the parser</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/benchmarks/">Open the benchmarks</Link>
          </Button>
        </PageActions>
      </PageHeader>
    </PageContent>
  );
}
