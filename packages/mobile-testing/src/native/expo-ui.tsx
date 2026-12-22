import { createContext, use, useState, type ReactNode } from "react";

interface Modifier {
  accessibilityLabel?: string;
}

export const accessibilityLabel = (label: string): Modifier => ({ accessibilityLabel: label });
export const contentShape = (): Modifier => ({});
export const frame = (): Modifier => ({});
export const shapes = { rectangle: () => ({}) };

const CloseMenu = createContext(() => {});

export function Host({ children }: { children?: ReactNode }) {
  return <>{children}</>;
}

export function Image() {
  return null;
}

export function Menu({
  label,
  modifiers = [],
  children,
}: {
  label: ReactNode;
  modifiers?: readonly Modifier[];
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const name = modifiers.find((modifier) => modifier.accessibilityLabel)?.accessibilityLabel;
  return (
    <>
      <button type="button" aria-label={name} onClick={() => setOpen(!open)}>
        {label}
      </button>
      {open ? (
        <div role="menu">
          <CloseMenu value={() => setOpen(false)}>{children}</CloseMenu>
        </div>
      ) : null}
    </>
  );
}

export function Button({ label, onPress }: { label: string; onPress?: () => void }) {
  const close = use(CloseMenu);
  return (
    <button
      type="button"
      onClick={() => {
        close();
        onPress?.();
      }}
    >
      {label}
    </button>
  );
}
