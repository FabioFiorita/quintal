import { useEffect, useEffectEvent, useRef } from "react";

export function useFrame(message: unknown, onMessage: (data: unknown) => void) {
  const frame = useRef<HTMLIFrameElement>(null);
  const written = JSON.stringify(message);
  const tell = () => frame.current?.contentWindow?.postMessage(JSON.parse(written), "*");
  const hear = useEffectEvent((event: MessageEvent) => {
    if (event.source === frame.current?.contentWindow) onMessage(event.data);
  });

  useEffect(() => {
    window.addEventListener("message", hear);
    return () => window.removeEventListener("message", hear);
  }, []);

  useEffect(() => {
    frame.current?.contentWindow?.postMessage(JSON.parse(written), "*");
  }, [written]);

  return { frame, tell };
}
