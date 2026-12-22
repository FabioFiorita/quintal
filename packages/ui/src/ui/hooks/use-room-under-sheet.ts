import { useEffect, useState, type RefObject } from "react";
import { findNodeHandle, Keyboard, type HostInstance } from "react-native";

export function useRoomUnderSheet(
  bottomEdge: RefObject<HostInstance | null>,
  {
    floats,
    windowHeight,
    placeInWindow,
  }: {
    floats: boolean;
    windowHeight: number;
    placeInWindow: (view: number) => Promise<{ y: number }>;
  },
) {
  const [room, setRoom] = useState(0);
  useEffect(() => {
    if (!floats) return;
    const measure = () => {
      const edge = findNodeHandle(bottomEdge.current);
      if (typeof edge !== "number") return;
      placeInWindow(edge).then(
        ({ y }) => setRoom(Math.max(0, windowHeight - y)),
        () => undefined,
      );
    };
    measure();
    const showing = Keyboard.addListener("keyboardWillShow", measure);
    const shown = Keyboard.addListener("keyboardDidShow", measure);
    return () => {
      showing.remove();
      shown.remove();
    };
  }, [bottomEdge, floats, windowHeight, placeInWindow]);
  return floats ? room : 0;
}
