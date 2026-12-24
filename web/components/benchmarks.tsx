"use client";

import { ChartLines } from "@moritzbrantner/charts/plain";
import { Table, type TableColumnDef } from "@moritzbrantner/tables/table";
import { Button } from "@moritzbrantner/ui/components/stable/button";
import {
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
  SectionGrid,
  Surface,
  SurfaceContent,
  SurfaceDescription,
  SurfaceHeader,
  SurfaceTitle,
} from "@moritzbrantner/ui/shell";
import { Suspense } from "react";

import {
  type Measure,
  type Method,
  type Row,
  type Workload,
  methods,
  measures,
  workloadLabels,
  workloads,
} from "../lib/benchmarks";
import { useQuery } from "../lib/query";

const source = "https://github.com/moritzbrantner/compiler-lab/blob/main/examples/performance.rs";
const number = new Intl.NumberFormat("en");

/** Lets all columns fit on a phone. */
const narrow = "max-sm:px-2 max-sm:whitespace-normal";

const count = (id: keyof Row, header: string): TableColumnDef<Row> => ({
  id,
  header,
  headerClassName: narrow,
  cellClassName: narrow,
  accessor: id,
  align: "end",
  cell: ({ value }) => number.format(Number(value)),
});

const columns: TableColumnDef<Row>[] = [
  {
    id: "method",
    header: "Method",
    accessor: (row) => methods.find(({ id }) => id === row.method)?.label,
    headerClassName: narrow,
    cellClassName: `whitespace-nowrap ${narrow}`,
  },
  count("functions", "Functions"),
  count("tokens", "Tokens"),
  count("token_bytes", "Bytes kept"),
  count("copied_bytes", "Bytes copied"),
];

export function Benchmarks() {
  return (
    <Suspense fallback={<BenchmarkView show={() => {}} />}>
      <LinkedBenchmarks />
    </Suspense>
  );
}

function LinkedBenchmarks() {
  const [query, setQuery] = useQuery();
  return (
    <BenchmarkView id={query.get("workload")} show={(workload) => setQuery({ workload }, "push")} />
  );
}

function BenchmarkView({ id, show }: { id?: string | null; show(id: string | undefined): void }) {
  const workload = workloads.find((entry) => entry.id === id) ?? workloads[0]!;
  return (
    <PageContent>
      <PageHeader>
        <div className="grid gap-2">
          <PageTitle>What copying words costs</PageTitle>
          <PageDescription>
            A compiler can copy every word out of the source, or only remember where it is. Both
            ways describe the same program.
          </PageDescription>
        </div>
      </PageHeader>
      <div role="group" aria-label="Names" className="flex flex-wrap gap-2">
        {workloads.map((entry) => (
          <Button
            key={entry.id}
            variant={entry === workload ? "default" : "outline"}
            aria-pressed={entry === workload}
            onClick={() => show(entry === workloads[0] ? undefined : entry.id)}
          >
            {workloadLabels[entry.id]?.label ?? entry.id}
          </Button>
        ))}
      </div>
      <p className="max-w-3xl">
        {workloadLabels[workload.id]?.description} <Difference workload={workload} />
      </p>
      <SectionGrid columns="two">
        {measures.map((measure) => (
          <Surface key={measure.id} aria-label={measure.label} className="grid content-start gap-4">
            <SurfaceHeader>
              <SurfaceTitle>{measure.label}</SurfaceTitle>
              <SurfaceDescription>{measure.description}</SurfaceDescription>
            </SurfaceHeader>
            <SurfaceContent>
              <MeasureChart workload={workload} measure={measure.id} label={measure.label} />
            </SurfaceContent>
          </Surface>
        ))}
      </SectionGrid>
      <Table
        ariaLabel="All counts"
        columns={columns}
        density="compact"
        rowKey={(row) => `${row.method}-${row.functions}`}
        rows={workload.results}
      />
      <p className="text-sm text-muted-foreground">
        These are exact sizes on a 64-bit computer, not timings, and every change to the code must
        reproduce them. The copying method exists only for this comparison.{" "}
        <a className="underline" href={source}>
          Read the code that counts them
        </a>
      </p>
    </PageContent>
  );
}

/** Says what the charts show at the largest size. */
function Difference({ workload }: { workload: Workload }) {
  const largest = Math.max(...workload.results.map((row) => row.functions));
  const kept = (method: Method) =>
    workload.results.find((row) => row.functions === largest && row.method === method)!.token_bytes;
  const times = (kept("copies") / kept("spans")).toFixed(1);
  return (
    <>
      For {largest} functions, copying the words keeps {number.format(kept("copies"))} bytes.
      Remembering their places keeps {number.format(kept("spans"))}, so copying takes {times} times
      as much.
    </>
  );
}

function MeasureChart(props: { workload: Workload; measure: Measure; label: string }) {
  const { workload, measure, label } = props;
  return (
    <ChartLines
      ariaLabel={`${label} by number of functions. The table below has every value.`}
      series={methods.map(({ id, label: name }) => ({
        id,
        label: name,
        points: workload.results
          .filter((row) => row.method === id)
          .map((row) => ({ x: row.functions, y: row[measure] })),
      }))}
      xLabel="Functions"
    />
  );
}
