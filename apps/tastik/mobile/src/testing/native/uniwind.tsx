import type { ComponentType } from "react";

export function withUniwind<Props extends object>(Component: ComponentType<Props>) {
  return Component;
}

export function useCSSVariable(name: string | string[]) {
  return Array.isArray(name) ? name.map(() => undefined) : undefined;
}
