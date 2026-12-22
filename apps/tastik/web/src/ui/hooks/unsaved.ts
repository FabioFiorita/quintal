import { useLayoutEffect } from "react";

export type SetUnsaved = (changed: boolean) => void;

export function useUnsaved(changed: boolean, setUnsaved: SetUnsaved) {
  useLayoutEffect(() => {
    setUnsaved(changed);
    return () => setUnsaved(false);
  }, [changed, setUnsaved]);
}
