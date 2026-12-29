import { useRef } from "react";

const pause = 60;

export function useIntent(onIntent: () => void) {
  const timer = useRef<number>(undefined);
  const stop = () => window.clearTimeout(timer.current);
  const start = () => {
    stop();
    timer.current = window.setTimeout(onIntent, pause);
  };
  return { onPointerEnter: start, onPointerLeave: stop };
}
