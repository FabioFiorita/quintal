import { useSyncExternalStore, type ComponentType, type ReactNode } from "react";

type ThemeName = "light" | "dark";
type ThemeVariables = Record<ThemeName, Record<string, string>>;

const appearance: { theme: ThemeName; variables: ThemeVariables } = {
  theme: "light",
  variables: { light: {}, dark: {} },
};
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function useTheme() {
  return useSyncExternalStore(subscribe, () => appearance.theme);
}

export const Uniwind = {
  setTheme(theme: ThemeName) {
    appearance.theme = theme;
    for (const listener of listeners) listener();
  },
};

export function setThemeVariables(variables: ThemeVariables) {
  appearance.variables = variables;
}

export function resetAppearance() {
  appearance.theme = "light";
  appearance.variables = { light: {}, dark: {} };
}

export function withUniwind<Props extends object>(
  Component: ComponentType<Props>,
  _options?: unknown,
) {
  return Component;
}

export function useCSSVariable(name: string | string[]) {
  const variables = appearance.variables[useTheme()];
  return Array.isArray(name) ? name.map((each) => variables[each]) : variables[name];
}

export function useUniwind() {
  return { theme: useTheme(), hasAdaptiveThemes: true };
}

export function ScopedVariables({ children }: { children?: ReactNode }) {
  return <>{children}</>;
}
