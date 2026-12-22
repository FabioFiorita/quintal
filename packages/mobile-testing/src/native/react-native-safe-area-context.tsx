import type { ReactNode } from "react";

type Edge = "top" | "right" | "bottom" | "left";

const noInsets = { top: 0, right: 0, bottom: 0, left: 0 };
let insets = noInsets;

export function setSafeAreaInsets(next: Partial<typeof noInsets> = {}) {
  insets = { ...noInsets, ...next };
}

export function useSafeAreaInsets() {
  return insets;
}

export function SafeAreaProvider({ children }: { children?: ReactNode }) {
  return children;
}

export function SafeAreaView({
  children,
  edges,
  className,
  onLayout,
}: {
  children?: ReactNode;
  edges?: readonly Edge[];
  className?: string;
  onLayout?: (event: {
    nativeEvent: { layout: { x: number; y: number; width: number; height: number } };
  }) => void;
}) {
  const room = (edge: Edge) => (edges === undefined || edges.includes(edge) ? insets[edge] : 0);
  const height = room("top") + room("bottom");
  const measured = (node: HTMLDivElement | null) => {
    if (node === null) return;
    onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 0, height } } });
  };
  return (
    <div ref={measured} data-safe-area-edges={edges?.join(" ")} className={className}>
      {children}
    </div>
  );
}
