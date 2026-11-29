export const light = {
  page: "#f5f4eb",
  text: "#232c25",
  "text-muted": "#505d52",
  surface: "#fffef8",
  "surface-muted": "#e9eee3",
  border: "#d5dacf",
  "input-border": "#788276",
  primary: "#2e5141",
  "primary-hover": "#244234",
  "on-primary": "#fffef8",
  danger: "#9a302a",
  "danger-surface": "#fff2ee",
} as const;

export type ColorRole = keyof typeof light;
export type ColorTokens = Record<ColorRole, string>;

export const dark = {
  page: "#171e19",
  text: "#f2f4eb",
  "text-muted": "#b5c1b4",
  surface: "#202a22",
  "surface-muted": "#2a382d",
  border: "#465347",
  "input-border": "#89998a",
  primary: "#b9dfc4",
  "primary-hover": "#cee9d3",
  "on-primary": "#17281d",
  danger: "#ffb4a9",
  "danger-surface": "#392722",
} as const satisfies ColorTokens;
