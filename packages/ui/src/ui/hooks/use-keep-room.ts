import { useLayoutEffect } from "react";
import type { KeepRoom } from "../../mobile/keyboard-room.ts";

export function useKeepRoom(keep: KeepRoom | null, owner: object, room: number) {
  useLayoutEffect(() => {
    keep?.(owner, room);
  }, [keep, owner, room]);
  useLayoutEffect(() => {
    if (keep === null) return;
    return () => keep(owner, 0);
  }, [keep, owner]);
}
