import { useSyncExternalStore } from "react";

const changes = ["focus", "blur", "visibilitychange"];

function subscribe(onChange: () => void) {
  for (const change of changes) window.addEventListener(change, onChange);
  return () => {
    for (const change of changes) window.removeEventListener(change, onChange);
  };
}

const isLooking = () => document.visibilityState === "visible" && document.hasFocus();

export const useLooking = () => useSyncExternalStore(subscribe, isLooking, () => false);
