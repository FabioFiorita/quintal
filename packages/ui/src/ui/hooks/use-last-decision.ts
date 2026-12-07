import { useState } from "react";

export function useLastDecision<Decision extends Readonly<Record<string, unknown>>>(
  decided: Decision | undefined,
  hold: (last: Decision) => boolean = () => false,
): Decision | undefined {
  const [last, setLast] = useState(decided);
  const held = last !== undefined && hold(last);
  const changed =
    !held &&
    decided !== undefined &&
    (last === undefined || Object.keys(decided).some((key) => decided[key] !== last[key]));
  if (changed) setLast(decided);
  return held ? last : (decided ?? last);
}
