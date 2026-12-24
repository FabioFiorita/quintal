import { createContext, use, useState, type ReactNode } from "react";
import { Loading } from "./loading.tsx";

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

function changed<Decision extends Readonly<Record<string, unknown>>>(
  decided: Decision,
  last: Decision | undefined,
) {
  return last === undefined || Object.keys(decided).some((key) => decided[key] !== last[key]);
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
    const [last, setLast] = useState(decided);
    const held = last !== undefined && hold?.(last) === true;
    if (!held && decided !== undefined && changed(decided, last)) setLast(decided);
    const opens = held ? last : (decided ?? last);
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
