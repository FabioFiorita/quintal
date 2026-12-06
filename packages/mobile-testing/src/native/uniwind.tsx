import type { ComponentType, ReactNode } from "react";

export function withUniwind<Props extends object>(Component: ComponentType<Props>) {
  return Component;
}

export function useCSSVariable(name: string | string[]) {
  return Array.isArray(name) ? name.map(() => undefined) : undefined;
}

export function useUniwind() {
  return { theme: "light" as const, hasAdaptiveThemes: true };
}

export function ScopedVariables({ children }: { children?: ReactNode }) {
  return <>{children}</>;
}
