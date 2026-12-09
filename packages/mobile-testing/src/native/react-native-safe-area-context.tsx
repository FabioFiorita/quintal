import type { ReactNode } from "react";

export function useSafeAreaInsets() {
  return { top: 0, right: 0, bottom: 0, left: 0 };
}

export function SafeAreaView({
  children,
  edges,
  className,
}: {
  children?: ReactNode;
  edges?: readonly ("top" | "right" | "bottom" | "left")[];
  className?: string;
}) {
  return (
    <div data-safe-area-edges={edges?.join(" ")} className={className}>
      {children}
    </div>
  );
}
