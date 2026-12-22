import { useEffect, useEffectEvent, useReducer } from "react";

const longestTimeout = 2 ** 31 - 1;

export function callAt(moment: number, call: () => void) {
  let timeout: ReturnType<typeof setTimeout>;
  const wait = () => {
    const left = Math.min(Math.max(moment - Date.now(), 0), longestTimeout);
    timeout = setTimeout(() => (Date.now() < moment ? wait() : call()), left);
  };
  wait();
  return () => clearTimeout(timeout);
}

export function useAt(moment: number | null, call: () => void) {
  const due = useEffectEvent(call);
  useEffect(() => (moment === null ? undefined : callAt(moment, () => due())), [moment]);
}

export function useRenderAgainAt(moment: number | null) {
  const [, renderAgain] = useReducer((renders: number) => renders + 1, 0);
  useAt(moment, renderAgain);
}
