import type { KeyboardEvent, ReactNode } from "react";

type AccessibilityRole = "button" | "link" | "header" | "alert" | "progressbar" | "switch";

interface Accessible {
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string;
  accessibilityState?: { disabled?: boolean; checked?: boolean; selected?: boolean };
  children?: ReactNode;
}

const domRoles: Record<AccessibilityRole, string> = {
  button: "button",
  link: "link",
  header: "heading",
  alert: "alert",
  progressbar: "progressbar",
  switch: "switch",
};

function accessible({ accessibilityRole, accessibilityLabel, accessibilityState }: Accessible) {
  return {
    role: accessibilityRole ? domRoles[accessibilityRole] : undefined,
    "aria-label": accessibilityLabel,
    "aria-disabled": accessibilityState?.disabled,
    "aria-checked": accessibilityState?.checked,
    "aria-selected": accessibilityState?.selected,
  };
}

export function View(props: Accessible) {
  return <div {...accessible(props)}>{props.children}</div>;
}

export function Text(props: Accessible) {
  return <span {...accessible(props)}>{props.children}</span>;
}

export function ScrollView({ children }: { children?: ReactNode }) {
  return <div>{children}</div>;
}

export function KeyboardAvoidingView({ children }: { children?: ReactNode }) {
  return <div>{children}</div>;
}

export function ActivityIndicator(props: Accessible) {
  return <span role="progressbar" aria-label={props.accessibilityLabel} />;
}

export function Pressable({
  onPress,
  disabled = false,
  children,
  ...props
}: Accessible & {
  onPress?: () => void;
  disabled?: boolean;
  children?: ReactNode | ((state: { pressed: boolean }) => ReactNode);
}) {
  return (
    <button type="button" {...accessible(props)} disabled={disabled} onClick={onPress}>
      {typeof children === "function" ? children({ pressed: false }) : children}
    </button>
  );
}

export function TextInput({
  accessibilityLabel,
  value,
  onChangeText,
  onSubmitEditing,
  placeholder,
  secureTextEntry = false,
  autoFocus = false,
  multiline = false,
}: {
  accessibilityLabel?: string;
  value?: string;
  onChangeText?: (value: string) => void;
  onSubmitEditing?: () => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  autoFocus?: boolean;
  multiline?: boolean;
}) {
  const field = {
    "aria-label": accessibilityLabel,
    value,
    placeholder,
    autoFocus,
    onChange: (event: { currentTarget: { value: string } }) =>
      onChangeText?.(event.currentTarget.value),
  };
  if (multiline) return <textarea {...field} />;
  return (
    <input
      {...field}
      type={secureTextEntry ? "password" : "text"}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key === "Enter") onSubmitEditing?.();
      }}
    />
  );
}

export function Switch({
  accessibilityLabel,
  value = false,
  onValueChange,
}: {
  accessibilityLabel?: string;
  value?: boolean;
  onValueChange?: (value: boolean) => void;
}) {
  return (
    <input
      type="checkbox"
      role="switch"
      aria-label={accessibilityLabel}
      aria-checked={value}
      checked={value}
      onChange={(event) => onValueChange?.(event.currentTarget.checked)}
    />
  );
}

export function Modal({ visible = true, children }: { visible?: boolean; children?: ReactNode }) {
  return visible ? <div role="dialog">{children}</div> : null;
}

export function FlatList<Item>({
  data,
  renderItem,
  keyExtractor,
  ListHeaderComponent,
  ListEmptyComponent,
  ListFooterComponent,
}: {
  data: readonly Item[];
  renderItem: (entry: { item: Item; index: number }) => ReactNode;
  keyExtractor: (item: Item, index: number) => string;
  ListHeaderComponent?: ReactNode;
  ListEmptyComponent?: ReactNode;
  ListFooterComponent?: ReactNode;
}) {
  return (
    <div>
      {ListHeaderComponent}
      {data.length === 0
        ? ListEmptyComponent
        : data.map((item, index) => (
            <div key={keyExtractor(item, index)}>{renderItem({ item, index })}</div>
          ))}
      {ListFooterComponent}
    </div>
  );
}

export const AppState = {
  currentState: "active",
  addEventListener: () => ({ remove: () => {} }),
};

interface AlertButton {
  text: string;
  style?: "default" | "cancel" | "destructive";
  onPress?: () => void;
}

export const Alert = {
  alert(title: string, message?: string, buttons: AlertButton[] = [{ text: "OK" }]) {
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "alertdialog");
    dialog.setAttribute("aria-label", title);
    const detail = document.createElement("p");
    detail.textContent = message ?? "";
    dialog.append(detail);
    for (const { text, onPress } of buttons) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.addEventListener("click", () => {
        dialog.remove();
        onPress?.();
      });
      dialog.append(button);
    }
    document.body.append(dialog);
  },
};

export const Linking = {
  openURL: async (url: string) => url,
};
