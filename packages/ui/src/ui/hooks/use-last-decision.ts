import { useState } from "react";

export function useLastDecision<Decision extends Readonly<Record<string, unknown>>>(
  decided: Decision | undefined,
): Decision | undefined {
  const [last, setLast] = useState(decided);
  const changed =
    decided !== undefined &&
    (last === undefined || Object.keys(decided).some((key) => decided[key] !== last[key]));
  if (changed) setLast(decided);
  return decided ?? last;
}
