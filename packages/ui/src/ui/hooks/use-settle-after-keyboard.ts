import { useEffect, useRef, type RefObject } from "react";
import {
  Keyboard,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from "react-native";
import { offsetAfterKeyboard, type ScrollPlace } from "./offset-after-keyboard.ts";

export function useSettleAfterKeyboard(
  scroll: RefObject<ScrollViewInstance | null>,
  bottomInset: number,
) {
  const place = useRef<ScrollPlace | undefined>(undefined);
  const beforeKeyboard = useRef<number | undefined>(undefined);
  useEffect(() => {
    const hiding = Keyboard.addListener("keyboardWillHide", () => {
      if (place.current === undefined) return;
      const y = offsetAfterKeyboard(place.current, beforeKeyboard.current, bottomInset);
      if (y === undefined) return;
      beforeKeyboard.current = y;
      scroll.current?.scrollTo({ y, animated: true });
    });
    return () => hiding.remove();
  }, [scroll, bottomInset]);
  return ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    place.current = {
      offset: nativeEvent.contentOffset.y,
      content: nativeEvent.contentSize.height,
      viewport: nativeEvent.layoutMeasurement.height,
    };
    if (nativeEvent.contentInset.bottom === 0) beforeKeyboard.current = nativeEvent.contentOffset.y;
  };
}
