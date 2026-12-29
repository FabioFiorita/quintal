import { useSyncExternalStore, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { useAfterHiding } from "../ui/hooks/use-after-hiding.ts";

type AccessibilityRole =
  | "button"
  | "checkbox"
  | "link"
  | "header"
  | "alert"
  | "progressbar"
  | "switch"
  | "image";

interface Accessible {
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string;
  accessibilityState?: {
    disabled?: boolean;
    checked?: boolean;
    selected?: boolean;
    busy?: boolean;
  };
  accessibilityValue?: { text?: string };
  "aria-hidden"?: boolean;
  children?: ReactNode;
}

const domRoles: Record<AccessibilityRole, string> = {
  button: "button",
  link: "link",
  header: "heading",
  alert: "alert",
  progressbar: "progressbar",
  switch: "switch",
  checkbox: "checkbox",
  image: "img",
};

function accessible({
  accessibilityRole,
  accessibilityLabel,
  accessibilityState,
  accessibilityValue,
  "aria-hidden": hidden,
}: Accessible) {
  return {
    role: accessibilityRole ? domRoles[accessibilityRole] : undefined,
    "aria-label": accessibilityLabel,
    "aria-disabled": accessibilityState?.disabled,
    "aria-checked": accessibilityState?.checked,
    "aria-selected": accessibilityState?.selected,
    "aria-busy": accessibilityState?.busy,
    "aria-valuetext": accessibilityValue?.text,
    "aria-hidden": hidden || undefined,
  };
}

type MeasureLayout = (
  relativeTo: Element,
  onSuccess: (left: number, top: number, width: number, height: number) => void,
) => void;

function hostRef<Node extends Element>(ref: Ref<Node> | undefined, extra: object = {}) {
  return (node: Node | null) => {
    if (node === null) return;
    const measureLayout: MeasureLayout = (relativeTo, onSuccess) => {
      const own = node.getBoundingClientRect();
      const base = relativeTo.getBoundingClientRect();
      onSuccess(own.left - base.left, own.top - base.top, own.width, own.height);
    };
    const measureInWindow = (
      onSuccess: (left: number, top: number, width: number, height: number) => void,
    ) => {
      const own = node.getBoundingClientRect();
      onSuccess(own.left, own.top, own.width, own.height);
    };
    Object.assign(node, { measureLayout, measureInWindow }, extra);
    if (typeof ref === "function") return ref(node);
    if (ref) ref.current = node;
    return () => {
      if (ref) ref.current = null;
    };
  };
}

function reportLayout(node: HTMLElement, onLayout: (event: LayoutEvent) => void) {
  const sizes = new ResizeObserver(() => {
    const layout = {
      x: node.offsetLeft,
      y: node.offsetTop,
      width: node.clientWidth,
      height: node.clientHeight,
    };
    onLayout({ nativeEvent: { layout } });
  });
  sizes.observe(node);
  return () => sizes.disconnect();
}

export function View({
  ref,
  onLayout,
  className,
  ...props
}: Accessible & {
  ref?: Ref<HTMLDivElement>;
  onLayout?: (event: LayoutEvent) => void;
  className?: string;
}) {
  const attach = (node: HTMLDivElement | null) => {
    const release = hostRef(ref)(node);
    if (node === null || onLayout === undefined) return release;
    const stop = reportLayout(node, onLayout);
    return () => {
      stop();
      if (typeof release === "function") release();
    };
  };
  return (
    <div ref={attach} className={className} {...accessible(props)}>
      {props.children}
    </div>
  );
}

export function Text({ ref, ...props }: Accessible & { ref?: Ref<HTMLSpanElement> }) {
  return (
    <span ref={hostRef(ref)} {...accessible(props)}>
      {props.children}
    </span>
  );
}

interface LayoutEvent {
  nativeEvent: { layout: { x: number; y: number; width: number; height: number } };
}

export interface NativeScroll {
  contentOffset: { x: number; y: number };
  contentSize: { width: number; height: number };
  layoutMeasurement: { width: number; height: number };
  contentInset: { top: number; left: number; bottom: number; right: number };
}

const nativeScroll = "native-scroll";

export function reportScroll(scrollView: Element, nativeEvent: NativeScroll) {
  scrollView.dispatchEvent(new CustomEvent(nativeScroll, { detail: nativeEvent }));
}

export function ScrollView({
  ref,
  children,
  horizontal = false,
  onLayout,
  onContentSizeChange,
  onScroll,
}: {
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
  horizontal?: boolean;
  automaticallyAdjustKeyboardInsets?: boolean;
  scrollToOverflowEnabled?: boolean;
  onLayout?: (event: LayoutEvent) => void;
  onContentSizeChange?: (width: number, height: number) => void;
  onScroll?: (event: { nativeEvent: NativeScroll }) => void;
  scrollEventThrottle?: number;
  contentInsetAdjustmentBehavior?: "automatic" | "never";
}) {
  const scroller = (node: HTMLDivElement | null) => {
    if (node !== null) {
      Object.assign(node.style, { maxHeight: "100vh", overflow: "auto" });
      if (horizontal) node.style.whiteSpace = "nowrap";
    }
    const release = hostRef(ref, {
      scrollTo: ({ x = 0, y = 0 }: { x?: number; y?: number }) => {
        if (node) Object.assign(node, { scrollLeft: x, scrollTop: y });
      },
      scrollToEnd: () => {
        if (node) node.scrollTop = node.scrollHeight;
      },
    })(node);
    if (node === null) return release;
    const sizes = new ResizeObserver(() => {
      const layout = { x: 0, y: 0, width: node.clientWidth, height: node.clientHeight };
      onLayout?.({ nativeEvent: { layout } });
      onContentSizeChange?.(node.scrollWidth, node.scrollHeight);
    });
    sizes.observe(node);
    for (const child of node.children) sizes.observe(child);
    const scrolled = (event: Event) => onScroll?.({ nativeEvent: (event as CustomEvent).detail });
    node.addEventListener(nativeScroll, scrolled);
    return () => {
      node.removeEventListener(nativeScroll, scrolled);
      sizes.disconnect();
      if (typeof release === "function") release();
    };
  };
  return (
    <div ref={scroller} data-testid="scroll-view">
      {children}
    </div>
  );
}

export function ActivityIndicator(props: Accessible & { colorClassName?: string }) {
  return (
    <span
      role="progressbar"
      aria-label={props.accessibilityLabel}
      data-color={props.colorClassName}
    />
  );
}

export function Pressable({
  onPress,
  onLongPress,
  onPressOut,
  onLayout,
  disabled = false,
  children,
  ...props
}: Accessible & {
  onLayout?: (event: LayoutEvent) => void;
  onPress?: () => void;
  onLongPress?: () => void;
  onPressOut?: () => void;
  disabled?: boolean;
  children?: ReactNode | ((state: { pressed: boolean }) => ReactNode);
}) {
  return (
    <button
      ref={(node) => (node && onLayout ? reportLayout(node, onLayout) : undefined)}
      type="button"
      {...accessible(props)}
      disabled={disabled}
      onClick={onPress}
      onContextMenu={() => {
        onLongPress?.();
        onPressOut?.();
      }}
    >
      {typeof children === "function" ? children({ pressed: false }) : children}
    </button>
  );
}

const keyboardInputModes = {
  default: undefined,
  "number-pad": "numeric",
  "decimal-pad": "decimal",
  "numbers-and-punctuation": undefined,
  "email-address": "email",
  url: "url",
} as const;

const enterKeyHints = {
  default: undefined,
  done: "done",
  next: "next",
} as const;

export function TextInput({
  ref,
  accessibilityLabel,
  value,
  onChangeText,
  onSubmitEditing,
  onFocus,
  onBlur,
  placeholder,
  secureTextEntry = false,
  autoFocus = false,
  multiline = false,
  submitBehavior = multiline ? "newline" : "blurAndSubmit",
  autoComplete,
  textContentType,
  keyboardType = "default",
  returnKeyType = "default",
}: {
  ref?: Ref<HTMLElement>;
  accessibilityLabel?: string;
  value?: string;
  onChangeText?: (value: string) => void;
  onSubmitEditing?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  autoFocus?: boolean;
  multiline?: boolean;
  submitBehavior?: "submit" | "blurAndSubmit" | "newline";
  autoComplete?: string;
  textContentType?: string;
  keyboardType?: keyof typeof keyboardInputModes;
  returnKeyType?: keyof typeof enterKeyHints;
}) {
  const field = {
    ref: hostRef(ref),
    "aria-label": accessibilityLabel,
    inputMode: keyboardInputModes[keyboardType],
    enterKeyHint: enterKeyHints[returnKeyType],
    value,
    placeholder,
    autoFocus,
    autoComplete,
    "data-text-content-type": textContentType,
    onChange: (event: { currentTarget: { value: string } }) =>
      onChangeText?.(event.currentTarget.value),
    onFocus,
    onBlur,
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.key !== "Enter" || submitBehavior === "newline") return;
      event.preventDefault();
      if (submitBehavior === "blurAndSubmit") event.currentTarget.blur();
      onSubmitEditing?.();
    },
  };
  if (multiline) return <textarea {...field} />;
  return <input {...field} type={secureTextEntry ? "password" : "text"} />;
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

export function Image({
  source,
  accessibilityLabel,
  onError,
}: {
  source: { uri: string };
  accessibilityLabel?: string;
  onError?: () => void;
}) {
  return <img src={source.uri} alt={accessibilityLabel ?? ""} onError={onError} />;
}

export function Modal({
  visible = true,
  onDismiss,
  children,
}: {
  visible?: boolean;
  statusBarTranslucent?: boolean;
  navigationBarTranslucent?: boolean;
  onDismiss?: () => void;
  children?: ReactNode;
}) {
  useAfterHiding(visible, () => {
    if (Platform.OS === "ios") onDismiss?.();
  });
  return visible ? <div role="dialog">{children}</div> : null;
}

export interface FlatListHandle {
  getNativeScrollRef: () => HTMLDivElement;
  getScrollResponder: () => { getInnerViewRef: () => HTMLDivElement | null };
  scrollToOffset: (params: { offset: number; animated?: boolean }) => void;
}

export function FlatList<Item>({
  ref,
  data,
  renderItem,
  keyExtractor,
  numColumns = 1,
  ListHeaderComponent,
  ListEmptyComponent,
  ListFooterComponent,
  keyboardShouldPersistTaps,
  refreshControl,
  onLayout,
}: {
  data: readonly Item[];
  onLayout?: (event: LayoutEvent) => void;
  numColumns?: number;
  renderItem: (entry: { item: Item; index: number }) => ReactNode;
  keyExtractor: (item: Item, index: number) => string;
  ListHeaderComponent?: ReactNode;
  ListEmptyComponent?: ReactNode;
  ListFooterComponent?: ReactNode;
  keyboardDismissMode?: "none" | "on-drag" | "interactive";
  keyboardShouldPersistTaps?: "always" | "never" | "handled";
  refreshControl?: ReactNode;
  contentInsetAdjustmentBehavior?: "automatic" | "never";
  scrollToOverflowEnabled?: boolean;
  ref?: Ref<FlatListHandle>;
}) {
  let content: HTMLDivElement | null = null;
  const scroller = (node: HTMLDivElement | null) => {
    if (node === null) return;
    Object.assign(node.style, { maxHeight: "100vh", overflow: "auto" });
    hostRef<HTMLDivElement>(undefined)(node);
    const handle: FlatListHandle = {
      getNativeScrollRef: () => node,
      getScrollResponder: () => ({ getInnerViewRef: () => content }),
      scrollToOffset: ({ offset }) => {
        node.scrollTop = offset;
      },
    };
    const stop = onLayout && reportLayout(node, onLayout);
    if (typeof ref === "function") return ref(handle);
    if (ref) ref.current = handle;
    return () => {
      stop?.();
      if (ref) ref.current = null;
    };
  };
  const inner = (node: HTMLDivElement | null) => {
    content = node;
    return hostRef<HTMLDivElement>(undefined)(node);
  };
  const inColumns = (node: HTMLDivElement | null) => {
    if (node === null) return;
    const gridTemplateColumns = `repeat(${numColumns}, minmax(0, 1fr))`;
    Object.assign(node.style, { display: "grid", gridTemplateColumns });
  };
  return (
    <div ref={scroller} data-testid="list" data-keyboard-taps={keyboardShouldPersistTaps}>
      <div ref={inner}>
        {refreshControl}
        {ListHeaderComponent}
        {data.length === 0 ? (
          ListEmptyComponent
        ) : (
          <div ref={inColumns}>
            {data.map((item, index) => (
              <div key={keyExtractor(item, index)}>{renderItem({ item, index })}</div>
            ))}
          </div>
        )}
        {ListFooterComponent}
      </div>
    </div>
  );
}

export function RefreshControl({
  refreshing,
  onRefresh,
}: {
  refreshing: boolean;
  onRefresh?: () => void;
}) {
  const control = (node: HTMLDivElement | null) => {
    if (node !== null) Object.assign(node, { pull: () => onRefresh?.() });
  };
  return <div ref={control} data-testid="refresh-control" data-refreshing={String(refreshing)} />;
}

function followWindowSize(changed: () => void) {
  window.addEventListener("resize", changed);
  return () => window.removeEventListener("resize", changed);
}

function windowSize() {
  return `${window.innerWidth}x${window.innerHeight}`;
}

export function useWindowDimensions() {
  const [width, height] = useSyncExternalStore(followWindowSize, windowSize).split("x").map(Number);
  return { width: width ?? 0, height: height ?? 0, scale: 1, fontScale: 1 };
}

type PlatformName = "ios" | "android";

export const Platform: {
  OS: PlatformName;
  Version: string | number;
  isPad: boolean;
  constants: { osVersion: string };
} = {
  OS: "ios",
  Version: "26.0",
  isPad: false,
  constants: { osVersion: "26.0" },
};

export function setPlatform(
  os: PlatformName,
  version: string | number = os === "ios" ? "26.0" : 36,
  { pad = false }: { pad?: boolean } = {},
) {
  Platform.OS = os;
  Platform.Version = version;
  Platform.isPad = os === "ios" && pad;
}

type KeyboardEventName = "keyboardWillShow" | "keyboardDidShow" | "keyboardWillHide";

const keyboardListeners = new Map<KeyboardEventName, Set<() => void>>();

export const PixelRatio = { getFontScale: () => 1 };

export const Keyboard = {
  dismiss: () => {},
  addListener: (event: KeyboardEventName, listener: () => void) => {
    const listeners = keyboardListeners.get(event) ?? new Set();
    keyboardListeners.set(event, listeners.add(listener));
    return { remove: () => listeners.delete(listener) };
  },
};

export function findNodeHandle(view: unknown) {
  return view === null ? null : 1;
}

export function keyboardListened(event: KeyboardEventName) {
  return (keyboardListeners.get(event)?.size ?? 0) > 0;
}

export function emitKeyboard(event: KeyboardEventName) {
  for (const listener of keyboardListeners.get(event) ?? []) listener();
}

export const AppState = {
  currentState: "active",
  addEventListener: () => ({ remove: () => {} }),
};

let announcements: string[] = [];

export function screenReaderAnnouncements(): readonly string[] {
  return announcements;
}

export function forgetScreenReaderAnnouncements() {
  announcements = [];
}

export const AccessibilityInfo = {
  announceForAccessibility: (words: string) => {
    announcements.push(words);
  },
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

export const DevSettings = {
  reload: () => {},
};

export const Linking = {
  openURL: async (url: string) => url,
};

export const Share = {
  share: async (_content: { message: string; url?: string; title?: string }) => ({
    action: "sharedAction" as const,
  }),
};
