import type { UseQueryResult } from "@tanstack/react-query";
import { createContext, use, type ReactNode } from "react";
import { useLastDecision } from "../ui/hooks/use-last-decision.ts";
import { Loading } from "./loading.tsx";

export function firstAnswerPending({ isPending, fetchStatus, isFetched }: UseQueryResult) {
  return isPending && fetchStatus === "fetching" && !isFetched;
}

export function entryDecision<Entry extends Readonly<Record<string, unknown>>>() {
  const Decided = createContext<Entry | undefined>(undefined);

  function KeepEntry({
    decided,
    hold,
    label,
    children,
  }: {
    decided: Entry | undefined;
    hold?: (last: Entry) => boolean;
    label: string;
    children: (opens: Entry) => ReactNode;
  }) {
    const opens = useLastDecision(decided, hold);
    if (!opens) return <Loading label={label} />;
    return <Decided value={opens}>{children(opens)}</Decided>;
  }

  function useEntry() {
    const decided = use(Decided);
    if (!decided) throw new Error("useEntry reads the decision of an entry gate above it.");
    return decided;
  }

  return { KeepEntry, useEntry };
}

export function LoadingWhile({
  waiting,
  label,
  children,
}: {
  waiting: boolean;
  label: string;
  children: ReactNode;
}) {
  return waiting ? <Loading label={label} /> : children;
}
