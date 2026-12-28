import { useFrame } from "./hooks/use-frame.ts";

export function SandboxedPage({
  src,
  title,
  message,
  onMessage,
}: {
  src: string;
  title: string;
  message: unknown;
  onMessage: (data: unknown) => void;
}) {
  const { frame, tell } = useFrame(message, onMessage);
  return (
    <iframe
      ref={frame}
      src={src}
      title={title}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      onLoad={tell}
      className="h-full w-full border-0 bg-raised"
    />
  );
}
