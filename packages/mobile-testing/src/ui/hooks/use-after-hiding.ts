import { useEffect, useRef } from "react";

export function useAfterHiding(visible: boolean, run: () => void) {
  const wasVisible = useRef(visible);
  useEffect(() => {
    if (wasVisible.current && !visible) void Promise.resolve().then(run);
    wasVisible.current = visible;
  }, [visible]);
}
