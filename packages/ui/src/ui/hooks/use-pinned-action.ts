import { useLayoutEffect } from "react";
import type { MainActionProps, PinnedAction } from "../../mobile/pinned-context.ts";

export function usePinnedAction(
  pinned: PinnedAction | null,
  owner: object,
  action: MainActionProps,
) {
  useLayoutEffect(() => {
    pinned?.show(owner, action);
  });
  useLayoutEffect(() => {
    if (pinned === null) return;
    return () => pinned.clear(owner);
  }, [pinned, owner]);
}
