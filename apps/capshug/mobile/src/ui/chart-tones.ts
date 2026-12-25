export const chartTones = {
  selected: { fill: "bg-selected", variable: "--color-selected" },
  "running-low": { fill: "bg-running-low", variable: "--color-running-low" },
  destructive: { fill: "bg-destructive", variable: "--color-destructive" },
  skipped: { fill: "bg-skipped", variable: "--color-skipped" },
} as const;

export type ChartTone = keyof typeof chartTones;
