import type { CSSProperties, ReactNode } from "react";
import { Img } from "remotion";

const phoneScreen = { width: 402, height: 874 };

export function Phone({
  width,
  style,
  children,
}: {
  width: number;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const scale = width / phoneScreen.width;
  return (
    <div
      style={{
        position: "absolute",
        width,
        height: phoneScreen.height * scale,
        borderRadius: 54 * scale,
        overflow: "hidden",
        boxShadow: `0 0 0 ${5 * scale}px #17131f, 0 0 0 ${5 * scale + 3}px #5a5560, 0 60px 120px rgba(20, 15, 40, 0.3)`,
        ...style,
      }}
    >
      <div style={{ ...phoneScreen, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        {children}
      </div>
    </div>
  );
}

export function Screenshot({ src }: { src: string }) {
  return <Img src={src} style={{ ...phoneScreen, display: "block" }} />;
}
