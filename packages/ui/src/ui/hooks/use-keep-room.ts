import { useLayoutEffect } from "react";
import type { KeepRoom } from "../../mobile/keyboard-room.ts";

export function useKeepRoom(keep: KeepRoom | null, owner: object, room: number) {
  useLayoutEffect(() => {
    if (keep === null) return;
    keep(owner, room);
    return () => keep(owner, 0);
  }, [keep, owner, room]);
}
