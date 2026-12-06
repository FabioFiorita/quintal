const root = { background: null as string | null };

export function forgetWindowBackground() {
  root.background = null;
}

export function windowBackground() {
  return root.background;
}

export async function setBackgroundColorAsync(color: string | null) {
  root.background = color;
}

export async function getBackgroundColorAsync() {
  return root.background;
}
