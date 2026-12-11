import { useEffect } from "react";

export function useWhileAllowed(allowed: boolean, follow: () => () => void) {
  useEffect(() => (allowed ? follow() : undefined), [allowed, follow]);
}
