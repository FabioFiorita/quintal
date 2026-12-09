import { useLayoutEffect } from "react";
import type { MainActionProps, PinnedAction, PinnedSlot } from "../../mobile/pinned-context.ts";

export function usePinnedAction(
  pinned: PinnedAction | null,
  owner: object,
  slot: PinnedSlot,
  action: MainActionProps,
) {
  useLayoutEffect(() => {
    pinned?.show(owner, slot, action);
  });
  useLayoutEffect(() => {
    if (pinned === null) return;
    return () => pinned.clear(owner, slot);
  }, [pinned, owner, slot]);
}
