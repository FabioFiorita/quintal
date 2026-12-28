import { useEffect, useEffectEvent, useRef } from "react";

const enoughToRead = 120;
const threshold = Array.from({ length: 21 }, (_, step) => step / 20);

const isRead = ({
  isIntersecting,
  intersectionRect,
  boundingClientRect,
}: IntersectionObserverEntry) =>
  isIntersecting &&
  intersectionRect.height >= Math.min(boundingClientRect.height / 2, enoughToRead);

export function useRead(waits: boolean, onRead: () => void) {
  const text = useRef<HTMLDivElement>(null);
  const read = useEffectEvent(onRead);

  useEffect(() => {
    const element = text.current;
    if (!waits || !element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some(isRead)) return;
        observer.disconnect();
        read();
      },
      { threshold },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [waits]);

  return text;
}
