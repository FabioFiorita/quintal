import { type Sample, folderOf, nameOf } from "@porcelain/contracts";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@quintal/ui/shadcn/collapsible";
import { useState } from "react";
import { useCounts } from "@/features/counts.ts";
import { ChevronRightIcon, FileCodeIcon } from "@/ui/icons.ts";
import { Row } from "@/ui/row.tsx";
import { useSamplesPlace } from "./place.ts";

export function SampleCard({
  area,
  sample: { part, text, path, alike },
  open,
}: {
  area: string;
  sample: Sample;
  open: string | undefined;
}) {
  const counts = useCounts();
  const { openFile } = useSamplesPlace();
  const [unfolded, setUnfolded] = useState(() => alike.some((other) => other.path === open));
  const others = [...alike].sort((a, b) => Number(b.differs !== null) - Number(a.differs !== null));
  return (
    <section aria-label={part} className="rounded-xl border bg-raised p-1.5 shadow-key">
      <Row
        selected={open === path}
        onClick={() => openFile({ area, part, path })}
        className="flex-col gap-1"
      >
        <span className="font-semibold">{part}</span>
        <span className="text-pretty text-muted-foreground">{text}</span>
        <FileName path={path} />
      </Row>
      {others.length > 0 ? (
        <Collapsible open={unfolded} onOpenChange={setUnfolded}>
          <CollapsibleTrigger className="group flex h-9 w-full items-center gap-1 rounded-lg px-3 text-left text-muted-foreground transition-colors hover:bg-hover hover:text-foreground">
            <span>{counts.alike(others.length)}</span>
            <ChevronRightIcon
              aria-hidden="true"
              className="size-4 shrink-0 transition-transform group-aria-expanded:rotate-90"
            />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul>
              {others.map(({ path: other, differs }) => (
                <li key={other}>
                  <Row
                    selected={open === other}
                    onClick={() => openFile({ area, part, path: other })}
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
