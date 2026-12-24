"use client";

import { Button } from "@moritzbrantner/ui/components/stable/button";
import { Slider } from "@moritzbrantner/ui/components/stable/slider";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@moritzbrantner/ui/components/stable/table";
import { Textarea } from "@moritzbrantner/ui/components/stable/textarea";
import {
  LoadingState,
  StateView,
  StateViewActions,
  StateViewDescription,
  StateViewTitle,
} from "@moritzbrantner/ui/patterns";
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
import {
  type CSSProperties,
  type FormEvent,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  type Analysis,
  type Place,
  type Step,
  analyzeSource,
  describeStep,
  groupOf,
  loadCompiler,
  oneLine,
  readStep,
} from "../lib/compiler";
import type { Example } from "../lib/examples";
import { type Query, useQuery } from "../lib/query";

const longest = 2000;
const number = new Intl.NumberFormat("en");

type Show = (query: Query, mode: "push" | "replace") => void;
type Props = { examples: Example[]; query?: URLSearchParams; show: Show };

export function ParserSteps({ examples }: { examples: Example[] }) {
  return (
    <Suspense fallback={<ParserView examples={examples} show={() => {}} />}>
      <LinkedParser examples={examples} />
    </Suspense>
  );
}

function LinkedParser({ examples }: { examples: Example[] }) {
  const [query, setQuery] = useQuery();
  return <ParserView examples={examples} query={query} show={setQuery} />;
}

/** `?example=` picks a program, `?source=` holds your own, and `?step=` counts from 1. */
function ParserView({ examples, query, show }: Props) {
  const own = query?.get("source")?.slice(0, longest) || undefined;
  const example = examples.find(({ id }) => id === query?.get("example")) ?? examples[0]!;
  const source = own ?? example.source;
  const program: Query = own
    ? { source: own }
    : { example: example === examples[0] ? undefined : example.id };

  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    loadCompiler().then(
      () => setLoaded(true),
      () => setFailed(true),
    );
  }, []);
  useEffect(load, [load]);
  const analysis = useMemo(() => (loaded ? analyzeSource(source) : undefined), [loaded, source]);

  const last = Math.max(0, (analysis?.steps.length ?? 1) - 1);
  const step = readStep(query?.get("step"), last);
  const current = analysis?.steps[step];

  const showStep = (next: number) =>
    show({ ...program, step: next === last ? undefined : String(next + 1) }, "replace");

  const readProgram = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get("source")).replaceAll("\r\n", "\n");
    const known = examples.find((entry) => entry.source === text.trimEnd());
    show(
      known ? { example: known === examples[0] ? undefined : known.id } : { source: text },
      "push",
    );
  };

  return (
    <PageContent>
      <PageHeader>
        <div className="grid gap-2">
          <PageTitle>How a compiler reads a program</PageTitle>
          <PageDescription>
            The parser turns text into a tree. Each operator has a strength, and comparing strengths
            decides which values belong together. Pick an example or write your own program, then go
            through the decisions one step at a time.
          </PageDescription>
        </div>
      </PageHeader>
      <div role="group" aria-label="Example" className="flex flex-wrap gap-2">
        {examples.map((entry) => (
          <Button
            key={entry.id}
            variant={!own && entry === example ? "default" : "outline"}
            aria-pressed={!own && entry === example}
            onClick={() => show({ example: entry === examples[0] ? undefined : entry.id }, "push")}
          >
            {entry.label}
          </Button>
        ))}
      </div>
      <SectionGrid columns="two">
        <Surface aria-label="Program" className="grid content-start gap-4">
          <SurfaceHeader>
            <SurfaceTitle>Program</SurfaceTitle>
            <SurfaceDescription>
              Change it and read it again. The language has whole numbers, names, + - * / and
              parentheses, and the words let, fn and return. Most statements end with a semicolon.
            </SurfaceDescription>
          </SurfaceHeader>
          <SurfaceContent>
            <form onSubmit={readProgram} className="grid justify-items-start gap-3">
              <Textarea
                key={source}
                name="source"
                aria-label="Source"
                required
                readOnly={!loaded}
                maxLength={longest}
                rows={5}
                spellCheck={false}
                autoComplete="off"
                autoCapitalize="off"
                defaultValue={source}
                className="font-mono text-base md:text-sm"
              />
              <Button type="submit" disabled={!loaded}>
                Read this program
              </Button>
            </form>
          </SurfaceContent>
        </Surface>
        <Surface aria-label="Decisions" className="grid content-start gap-4">
          <SurfaceHeader>
            <SurfaceTitle>Decisions</SurfaceTitle>
            <SurfaceDescription>The marked text is what this step is about.</SurfaceDescription>
          </SurfaceHeader>
          <SurfaceContent className="grid content-start gap-4">
            <Source source={source} analysis={analysis} mark={current?.place} />
            {failed ? (
              <StateView variant="error" size="sm">
                <StateViewTitle>The compiler did not load</StateViewTitle>
                <StateViewDescription>
                  It is a WebAssembly file that runs in your browser. Without it there are no steps
                  to show. Check your connection, or try another browser.
                </StateViewDescription>
                <StateViewActions>
                  <Button onClick={load}>Try again</Button>
                </StateViewActions>
              </StateView>
            ) : !analysis ? (
              <>
                <LoadingState size="sm" label="Loading the compiler" />
                <noscript>This page needs JavaScript to run the compiler in your browser.</noscript>
              </>
            ) : analysis.steps.length === 0 ? (
              <p>The parser found no expression to decide about.</p>
            ) : (
              <>
                <div className="grid gap-3">
                  <span id="step-label" className="text-sm font-medium tabular-nums">
                    Step {step + 1} of {last + 1}
                  </span>
                  <Slider
                    aria-labelledby="step-label"
                    min={0}
                    max={last}
                    step={1}
                    value={[step]}
                    onValueChange={([value = last]) => showStep(value)}
                  />
                </div>
                <div role="group" aria-label="Steps" className="flex flex-wrap gap-2">
                  <Button variant="outline" disabled={step === 0} onClick={() => showStep(0)}>
                    First step
                  </Button>
                  <Button
                    variant="outline"
                    disabled={step === 0}
                    onClick={() => showStep(step - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    disabled={step === last}
                    onClick={() => showStep(step + 1)}
                  >
                    Next
                  </Button>
                </div>
                <p role="status" className="min-h-12 break-words">
                  {current ? describeStep(current) : null}
                </p>
              </>
            )}
          </SurfaceContent>
        </Surface>
      </SectionGrid>
      {analysis ? <Result analysis={analysis} step={step} /> : null}
    </PageContent>
  );
}

function Source(props: { source: string; analysis?: Analysis; mark?: Place }) {
  const { source, analysis, mark } = props;
  const paint = (from: number, to: number) => {
    const parts = [];
    let at = from;
    for (const { kind, place } of analysis?.tokens ?? []) {
      if (place.end <= from || place.start >= to) continue;
      parts.push(
        source.slice(at, place.start),
        <span key={place.start} data-token={groupOf(kind)}>
          {place.text}
        </span>,
      );
      at = place.end;
    }
    return [...parts, source.slice(at, to)];
  };
  return (
    <pre className="break-words whitespace-pre-wrap rounded-md border border-border bg-background p-3 font-mono text-sm leading-relaxed">
      {mark ? (
        <>
          {paint(0, mark.start)}
          <mark className="rounded-sm bg-primary/25 text-foreground">
            {paint(mark.start, mark.end)}
          </mark>
          {paint(mark.end, source.length)}
        </>
      ) : (
        paint(0, source.length)
      )}
    </pre>
  );
}

function Result({ analysis, step }: { analysis: Analysis; step: number }) {
  const { tree, problems, tokens, bytes, steps } = analysis;
  const isFormed = (entry: Step) => entry.type === "formed";
  const formed = steps.slice(0, step + 1).filter(isFormed).length;
  const newest = steps[step]?.type === "formed" ? formed - 1 : undefined;
  const complete = step >= steps.length - 1;
  return (
    <>
      {tree ? (
        <Surface aria-label="Tree" className="grid gap-4">
          <SurfaceHeader>
            <SurfaceTitle>Tree</SurfaceTitle>
            <SurfaceDescription>
              A step that forms a value marks its line. Faint lines are not formed yet.
            </SurfaceDescription>
          </SurfaceHeader>
          <SurfaceContent>
            <ul className="grid gap-1 text-sm">
              {tree.map((row, index) => {
                const ready = row.expression === null ? complete : row.expression < formed;
                return (
                  <li
                    key={index}
                    data-formed={ready}
                    aria-current={
                      newest !== undefined && row.expression === newest ? "step" : undefined
                    }
                    className="flex min-w-0 gap-3 rounded-sm ps-[calc(var(--depth)*0.75rem)] aria-[current=step]:bg-primary/25 data-[formed=false]:opacity-50 sm:ps-[calc(var(--depth)*1.25rem)]"
                    style={{ "--depth": Math.min(row.depth, 12) } as CSSProperties}
                  >
                    <span className="shrink-0 font-medium">{row.label}</span>
                    <code className="truncate text-muted-foreground">
                      {oneLine(row.place.text)}
                    </code>
                  </li>
                );
              })}
            </ul>
          </SurfaceContent>
        </Surface>
      ) : null}
      {problems.length > 0 ? (
        <Surface aria-label="Errors" className="grid gap-4">
          <SurfaceHeader>
            <SurfaceTitle>Errors</SurfaceTitle>
            <SurfaceDescription>
              {tree
                ? "The parser skipped what it does not know."
                : "A program with errors gets no tree. The parser skips to the next statement and keeps looking."}
            </SurfaceDescription>
          </SurfaceHeader>
          <SurfaceContent className="grid gap-4">
            {problems.map((problem, index) => (
              <pre
                key={index}
                className="overflow-x-auto font-mono text-sm"
                data-code={problem.code}
              >
                {problem.text}
              </pre>
            ))}
          </SurfaceContent>
        </Surface>
      ) : null}
      <Surface aria-label="Tokens" className="grid gap-4">
        <SurfaceHeader>
          <SurfaceTitle>Tokens</SurfaceTitle>
          <SurfaceDescription>
            {number.format(tokens.length)} tokens take {number.format(bytes.tokens)} bytes. They
            store places, so none of the {number.format(bytes.words)} bytes of words are copied.
          </SurfaceDescription>
        </SurfaceHeader>
        <SurfaceContent className="max-h-80 overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Text</TableHead>
                <TableHead>Kind</TableHead>
                <TableHead className="text-right">Start</TableHead>
                <TableHead className="text-right">End</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tokens.map(({ kind, place }) => (
                <TableRow key={place.start} className="tabular-nums">
                  <TableCell>
                    <code data-token={groupOf(kind)}>{place.text}</code>
                  </TableCell>
                  <TableCell>{kind.replaceAll(/(?<=[a-z])(?=[A-Z])/g, " ")}</TableCell>
                  <TableCell className="text-right">{place.start}</TableCell>
                  <TableCell className="text-right">{place.end}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </SurfaceContent>
      </Surface>
    </>
  );
}
