import { createContext, use, useState } from "react";
import { useKeepRoom } from "../ui/hooks/use-keep-room.ts";

export type KeepRoom = (owner: object, room: number) => void;

export const KeyboardRoomContext = createContext<KeepRoom | null>(null);

export function useKeyboardRooms() {
  const [rooms, setRooms] = useState<ReadonlyMap<object, number>>(() => new Map());
  const [keep] = useState(() => {
    const keepRoom: KeepRoom = (owner, room) =>
      setRooms((kept) => {
        if ((kept.get(owner) ?? 0) === room) return kept;
        const next = new Map(kept);
        if (room > 0) next.set(owner, room);
        else next.delete(owner);
        return next;
      });
    return keepRoom;
  });
  let total = 0;
  for (const room of rooms.values()) total += room;
  return { keep, total };
}

export function useKeepRoomAboveKeyboard(room: number) {
  const [owner] = useState(() => ({}));
  useKeepRoom(use(KeyboardRoomContext), owner, room);
}
