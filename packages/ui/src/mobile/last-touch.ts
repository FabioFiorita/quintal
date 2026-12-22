import type { GestureResponderEvent } from "react-native";
import type { TouchPoint } from "./menu-place.ts";

let last: TouchPoint | undefined;

type PlaceInWindow = (view: number) => Promise<TouchPoint>;

export function rememberTouch(
  { nativeEvent }: GestureResponderEvent,
  placeInWindow: PlaceInWindow,
) {
  const { pageX, pageY, locationX, locationY } = nativeEvent;
  const touched = { x: pageX, y: pageY };
  last = touched;
  placeInWindow(Number(nativeEvent.target)).then(
    ({ x, y }) => {
      if (last === touched) last = { x: x + locationX, y: y + locationY };
    },
    () => undefined,
  );
}

export function lastTouch(): TouchPoint | undefined {
  return last;
}
