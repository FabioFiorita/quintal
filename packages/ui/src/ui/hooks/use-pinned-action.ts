import { useLayoutEffect } from "react";
import type { MainActionProps, PinnedAction } from "../../mobile/pinned-action.tsx";

export function usePinnedAction(pinned: PinnedAction | null, action: MainActionProps) {
  useLayoutEffect(() => {
    pinned?.show(action);
  });
  useLayoutEffect(() => {
    if (pinned === null) return;
    return () => pinned.clear();
  }, [pinned]);
}
