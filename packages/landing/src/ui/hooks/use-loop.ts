import { useMediaQuery } from "@quintal/ui/hooks/use-media-query";
import { callAt } from "@quintal/ui/hooks/use-render-again-at";
import { useEffect, useState } from "react";

export function useLoop<T extends Element>(steps: number, interval = 1200) {
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [element, ref] = useState<T | null>(null);
  const [step, setStep] = useState(0);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    if (element === null) return;
    const observer = new IntersectionObserver(
      ([entry]) => setSeen(entry?.isIntersecting ?? false),
      { threshold: 0.35 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  useEffect(() => {
    if (!seen || still) return;
    return callAt(Date.now() + interval, () => setStep((current) => (current + 1) % steps));
  }, [seen, still, step, steps, interval]);

  return { ref, step: still ? steps - 1 : step };
}
