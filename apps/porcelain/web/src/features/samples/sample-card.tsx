import { type ShownSample, useSampleCard } from "@porcelain/client";
import { folderOf, nameOf, type Sample } from "@porcelain/contracts";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@quintal/ui/shadcn/collapsible";
import type { ReactNode } from "react";
import { useCounts } from "@/features/counts.ts";
import { ChevronDownIcon, ChevronRightIcon, FileCodeIcon } from "@/ui/icons.ts";
import { CodePeek } from "@/ui/code/code-peek.tsx";
import { Row } from "@/ui/row.tsx";

export function SampleCard({ onOpen, ...shown }: ShownSample) {
  const { open } = shown;
  const counts = useCounts();
  const { part, text, path, opening, tokens, others, differ, unfolded, unfold } =
    useSampleCard(shown);
  return (
    <section aria-label={part} className="rounded-xl border bg-raised p-1.5 shadow-key">
      <Row selected={open === path} onClick={() => onOpen(path)} className="flex-col gap-2">
        <span className="flex flex-col gap-0.5">
          <span className="text-base font-semibold">{part}</span>
          <span className="text-pretty text-muted-foreground">{text}</span>
        </span>
        {opening ? <CodePeek code={opening} tokens={tokens} /> : null}
        <FileName path={path} />
      </Row>
      {others.length > 0 ? (
        <Collapsible open={unfolded} onOpenChange={unfold}>
          <CollapsibleTrigger className="group flex h-9 w-full items-center gap-2 rounded-lg px-3 text-left text-muted-foreground transition-colors hover:bg-hover hover:text-foreground">
            <span>{counts.alike(others.length)}</span>
            {differ > 0 ? (
              <span className="rounded-md bg-amber-soft px-1.5 text-xs text-amber-ink">
                {counts.differ(differ)}
              </span>
            ) : null}
            <ChevronRightIcon
              aria-hidden="true"
              className="ml-auto size-4 shrink-0 transition-transform group-aria-expanded:rotate-90"
            />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul>
              {others.map(({ path: other, differs }) => (
                <li key={other}>
                  <Row
                    selected={open === other}
                    onClick={() => onOpen(other)}
                    className="flex-col gap-0.5 py-1.5"
                  >
                    <FileName path={other} />
                    {differs ? (
                      <span className="pl-6 text-xs text-pretty text-amber-ink">{differs}</span>
                    ) : null}
                  </Row>
                </li>
              ))}
            </ul>
          </CollapsibleContent>
        </Collapsible>
      ) : null}
    </section>
  );
}

export function SampleFlow({
  samples,
  cardOf,
}: {
  samples: readonly Sample[];
  cardOf: (sample: Sample) => ReactNode;
}) {
  return (
    <ol className="flex flex-col">
      {samples.map((sample, index) => (
        <li key={`${sample.part} ${sample.path}`}>
          {index > 0 ? (
            <span
              aria-hidden="true"
              className="flex h-8 flex-col items-center text-muted-foreground"
            >
              <span className="w-px flex-1 bg-edge" />
              <ChevronDownIcon className="-mt-2.5 -mb-1 size-4" />
            </span>
          ) : null}
          {cardOf(sample)}
        </li>
      ))}
    </ol>
  );
}

const nearest = 3;

function FileName({ path }: { path: string }) {
  const folders = folderOf(path).split("/");
  const folder =
    folders.length > nearest ? `…/${folders.slice(-nearest).join("/")}` : folders.join("/");
  return (
    <span title={path} className="flex w-full min-w-0 items-center gap-2">
      <FileCodeIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      <span className="truncate">{nameOf(path)}</span>
      <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{folder}</span>
    </span>
  );
}
