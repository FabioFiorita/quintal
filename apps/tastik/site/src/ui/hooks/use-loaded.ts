import { useEffect, useState } from "react";

export type Loaded<T> =
  | { status: "loading" }
  | { status: "loaded"; value: T }
  | { status: "failed" };

export function useLoaded<T>(load: () => Promise<T>): { loaded: Loaded<T>; retry: () => void } {
  const [loaded, setLoaded] = useState<Loaded<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    load().then(
      (value) => {
        if (current) setLoaded({ status: "loaded", value });
      },
      (error: unknown) => {
        console.error(error);
        if (current) setLoaded({ status: "failed" });
      },
    );
    return () => {
      current = false;
    };
  }, [load, attempt]);
  return {
    loaded,
    retry: () => {
      setLoaded({ status: "loading" });
      setAttempt((count) => count + 1);
    },
  };
}
