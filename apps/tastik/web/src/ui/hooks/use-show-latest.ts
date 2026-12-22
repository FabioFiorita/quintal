import { useEffect, useRef } from "react";

export function useShowLatest(changes: string) {
  const latest = useRef<HTMLDivElement>(null);
  useEffect(() => {
    latest.current?.scrollIntoView({ block: "end" });
  }, [changes]);
  return latest;
}
