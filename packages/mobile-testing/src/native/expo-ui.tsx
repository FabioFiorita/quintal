import { createContext, use, useState, type ReactNode } from "react";

interface Modifier {
  accessibilityLabel?: string;
}

export const accessibilityLabel = (label: string): Modifier => ({ accessibilityLabel: label });
export const frame = (): Modifier => ({});
export const opacity = (): Modifier => ({});
export const contentShape = (): Modifier => ({});
export const shapes = { rectangle: () => undefined };

const CloseMenu = createContext(() => {});

export function Host({ children }: { children?: ReactNode }) {
  return <>{children}</>;
}

export function Rectangle() {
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
      <button type="button" aria-label={name} onClick={() => setOpen(!open)} />
      {label}
      {open ? (
        <div role="menu">
          <CloseMenu value={() => setOpen(false)}>{children}</CloseMenu>
        </div>
      ) : null}
    </>
  );
}

export function Section({ title, children }: { title?: string; children?: ReactNode }) {
  return (
    <div role="group" aria-label={title}>
      {children}
    </div>
  );
}

export function Button({ label, onPress }: { label: string; onPress?: () => void }) {
  return <MenuOption label={label} onPress={onPress} />;
}

export function Toggle({
  label,
  isOn,
  onIsOnChange,
}: {
  label: string;
  isOn: boolean;
  onIsOnChange?: (isOn: boolean) => void;
}) {
  return <MenuOption label={label} pressed={isOn} onPress={() => onIsOnChange?.(!isOn)} />;
}

function MenuOption({
  label,
  pressed,
  onPress,
}: {
  label: string;
  pressed?: boolean;
  onPress?: () => void;
}) {
  const close = use(CloseMenu);
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={() => {
        close();
        onPress?.();
      }}
    >
      {label}
    </button>
  );
}
