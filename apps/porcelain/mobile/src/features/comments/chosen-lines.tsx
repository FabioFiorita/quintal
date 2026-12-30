import { type LinesTarget, type Patched, targetOn } from "@porcelain/client";
import { createContext, use, useState, type ReactNode } from "react";
import { type ChosenLines, type CodeRange, withLine } from "../../ui/index.ts";
import { usePlace } from "../topic/place.ts";
import { LinesBar } from "./lines-bar.tsx";
import { useProofComments } from "./open-comment.ts";

interface Chosen extends ChosenLines {
  readonly at: string;
  readonly target: LinesTarget;
}

const Choosing = createContext<{
  chosen: Chosen | undefined;
  choose: (chosen: Chosen | undefined) => void;
}>({ chosen: undefined, choose: () => undefined });

export function ChoosingLines({ children }: { children: ReactNode }) {
  const [chosen, choose] = useState<Chosen>();
  return <Choosing value={{ chosen, choose }}>{children}</Choosing>;
}

const useAt = () => {
  const { claim, cite, path } = usePlace().target;
  return `${path} ${claim} ${cite}`;
};

export function useChosenLines(patched: Patched, oldPath: string | null) {
  const { chosen, choose } = use(Choosing);
  const at = useAt();
  const shown = chosen?.at === at ? chosen.range : undefined;
  const press = (side: CodeRange["side"], line: number) => {
    const next = withLine(shown && chosen, side, line);
    choose(next && { at, ...next, target: targetOn(patched, oldPath, next.range) });
  };
  return { chosen: shown, press };
}

export function useForgetLines() {
  const { choose } = use(Choosing);
  return () => choose(undefined);
}

export function OrLinesBar({ children }: { children?: ReactNode }) {
  const { chosen, choose } = use(Choosing);
  const { write } = useProofComments();
  const at = useAt();
  if (chosen?.at !== at) return children;
  const { range, target } = chosen;
  return (
    <LinesBar
      range={range}
      onCancel={() => choose(undefined)}
      onComment={() => {
        choose(undefined);
        write(target);
      }}
    />
  );
}
