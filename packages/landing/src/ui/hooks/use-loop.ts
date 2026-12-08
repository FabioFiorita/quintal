import { callAt } from "@quintal/ui/hooks/use-render-again-at";
import { useEffect, useRef, useState } from "react";

export function useLoop<T extends Element>(steps: number, interval = 1200) {
  const ref = useRef<T>(null);
  const [step, setStep] = useState(0);
  const [seen, setSeen] = useState(false);
  const [still, setStill] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStill(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setSeen(entry?.isIntersecting ?? false),
      { threshold: 0.35 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!seen || still) return;
    return callAt(Date.now() + interval, () => setStep((current) => (current + 1) % steps));
  }, [seen, still, step, steps, interval]);

  return { ref, step: still ? steps - 1 : step };
}
