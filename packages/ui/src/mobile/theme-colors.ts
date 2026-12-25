import { useCSSVariable } from "uniwind";

type ThemeColor = `--color-${string}`;

export function useThemeColors<const Names extends readonly ThemeColor[]>(names: Names) {
  const values: readonly unknown[] = useCSSVariable([...names]);
  return values.map((value) => (typeof value === "string" ? value : undefined)) as {
    [Index in keyof Names]: string | undefined;
  };
}
