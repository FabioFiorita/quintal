import {
  cloneElement,
  createContext,
  use,
  useState,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
} from "react";
import { useRegistered } from "../ui/hooks/use-registered.ts";
import { useSetOptions } from "../ui/hooks/use-set-options.ts";

const fonts = {
  regular: { fontFamily: "System", fontWeight: "400" },
  medium: { fontFamily: "System", fontWeight: "500" },
  bold: { fontFamily: "System", fontWeight: "600" },
  heavy: { fontFamily: "System", fontWeight: "700" },
} as const;

export const DefaultTheme = {
  dark: false,
  colors: {
    primary: "rgb(0, 122, 255)",
    background: "rgb(242, 242, 242)",
    card: "rgb(255, 255, 255)",
    text: "rgb(28, 28, 30)",
    border: "rgb(216, 216, 216)",
    notification: "rgb(255, 59, 48)",
  },
  fonts,
};

export const DarkTheme = {
  dark: true,
  colors: {
    primary: "rgb(10, 132, 255)",
    background: "rgb(1, 1, 1)",
    card: "rgb(18, 18, 18)",
    text: "rgb(229, 229, 231)",
    border: "rgb(39, 39, 41)",
    notification: "rgb(255, 69, 58)",
  },
  fonts,
};

export function ThemeProvider({ children }: { children?: ReactNode }) {
  return <>{children}</>;
}

let headerShownByScreens: boolean | undefined;
const headerListeners = new Set<() => void>();

function showHeader(shown: boolean) {
  if (shown === headerShownByScreens) return;
  headerShownByScreens = shown;
  for (const listener of headerListeners) listener();
}

function useHeaderShown() {
  const shown = useSyncExternalStore(
    (listener) => {
      headerListeners.add(listener);
      return () => headerListeners.delete(listener);
    },
    () => headerShownByScreens,
  );
  return shown ?? history.routeHeaderShown ?? true;
}

function Screen({
  options,
}: {
  options?: {
    title?: string;
    headerShown?: boolean;
    headerLeft?: (props: { canGoBack: boolean }) => ReactNode;
    headerRight?: () => ReactNode;
    unstable_headerLeftItems?: () => readonly {
      accessibilityLabel?: string;
      onPress?: () => void;
    }[];
  };
}) {
  useSetOptions(options?.headerShown, showHeader);
  if (!useHeaderShown()) return null;
  return (
    <>
      {options?.title ? <h1>{options.title}</h1> : null}
      {options?.headerLeft?.({ canGoBack: history.headerBack ?? history.canGoBack })}
      {options?.headerRight?.()}
      {options?.unstable_headerLeftItems?.().map(({ accessibilityLabel, onPress }) => (
        <button
          key={accessibilityLabel}
          type="button"
          aria-label={accessibilityLabel}
          onClick={onPress}
        />
      ))}
    </>
  );
}

const CloseMenu = createContext(() => {});

function Toolbar({ children }: { children?: ReactNode }) {
  return <div role="toolbar">{children}</div>;
}

function ToolbarButton({
  accessibilityLabel,
  onPress,
}: {
  accessibilityLabel?: string;
  onPress?: () => void;
}) {
  return <button type="button" aria-label={accessibilityLabel} onClick={onPress} />;
}

function ToolbarMenu({
  accessibilityLabel,
  title,
  inline = false,
  children,
}: {
  accessibilityLabel?: string;
  title?: string;
  inline?: boolean;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  if (inline) {
    return (
      <div role="group" aria-label={title}>
        {children}
      </div>
    );
  }
  return (
    <>
      <button type="button" aria-label={accessibilityLabel} onClick={() => setOpen(!open)} />
      {open ? <CloseMenu value={() => setOpen(false)}>{children}</CloseMenu> : null}
    </>
  );
}

function ToolbarMenuAction({
  isOn,
  onPress,
  children,
}: {
  isOn?: boolean;
  onPress?: () => void;
  children?: ReactNode;
}) {
  const close = use(CloseMenu);
  return (
    <button
      type="button"
      aria-pressed={isOn}
      onClick={() => {
        close();
        onPress?.();
      }}
    >
      {children}
    </button>
  );
}

function SearchBar({
  placeholder,
  onChangeText,
  onCancelButtonPress,
}: {
  placeholder?: string;
  onChangeText?: (event: { nativeEvent: { text: string } }) => void;
  onCancelButtonPress?: () => void;
}) {
  return (
    <>
      <input
        type="search"
        placeholder={placeholder}
        onChange={({ target }) => onChangeText?.({ nativeEvent: { text: target.value } })}
      />
      <button type="button" onClick={onCancelButtonPress}>
        Cancel
      </button>
    </>
  );
}

export const Stack = {
  Screen,
  SearchBar,
  Toolbar: Object.assign(Toolbar, {
    Button: ToolbarButton,
    Menu: ToolbarMenu,
    MenuAction: ToolbarMenuAction,
    Spacer: () => null,
  }),
};

const noOpening: (open: boolean) => void = () => {};

const LinkMenu = createContext({ href: "", open: false, setOpen: noOpening });

function LinkRoot({ href, children }: { href: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <LinkMenu value={{ href, open, setOpen }}>{children}</LinkMenu>;
}

function LinkTrigger({
  children,
}: {
  children: ReactElement<{ onPress?: () => void; onLongPress?: () => void }>;
}) {
  const { href, setOpen } = use(LinkMenu);
  return cloneElement(children, {
    onPress: () => router.navigate(href),
    onLongPress: () => setOpen(true),
  });
}

function LinkContextMenu({
  title,
  inline = false,
  children,
}: {
  title?: string;
  inline?: boolean;
  children?: ReactNode;
}) {
  const { open, setOpen } = use(LinkMenu);
  if (inline) return <ToolbarMenu inline title={title} children={children} />;
  return open ? (
    <div role="menu">
      <CloseMenu value={() => setOpen(false)}>{children}</CloseMenu>
    </div>
  ) : null;
}

export const Link = Object.assign(LinkRoot, {
  Trigger: LinkTrigger,
  Menu: LinkContextMenu,
  MenuAction: ToolbarMenuAction,
});

interface Prevented {
  data: { action: { type: "GO_BACK" | "POP" | "POP_TO" | "POP_TO_TOP" } };
  repeat: () => void;
}

let preventedRemove: ((prevented: Prevented) => void) | undefined;

export function usePreventRemove(prevent: boolean, onPrevented: (prevented: Prevented) => void) {
  useRegistered(prevent ? onPrevented : undefined, (handler) => {
    preventedRemove = handler;
    return () => {
      if (preventedRemove === handler) preventedRemove = undefined;
    };
  });
  return () => {
    preventedRemove = undefined;
  };
}

function remove(navigation: string, type: Prevented["data"]["action"]["type"] = "GO_BACK") {
  if (!preventedRemove) {
    navigations.push(navigation);
    return;
  }
  preventedRemove({
    data: { action: { type } },
    repeat: () => {
      preventedRemove = undefined;
      navigations.push(navigation);
    },
  });
}

export function systemBack() {
  remove("back");
}

const navigations: string[] = [];
const replacements: string[] = [];
interface RouterHistory {
  canGoBack: boolean;
  pathname: string;
  routeHeaderShown?: boolean;
  headerBack?: boolean;
  focused?: boolean;
  params?: Record<string, string>;
  below?: string;
  above?: string;
}

let history: RouterHistory = { canGoBack: false, pathname: "/" };

export function routerNavigations(): readonly string[] {
  return [...navigations];
}

export function routerReplacements(): readonly string[] {
  return [...replacements];
}

export function forgetRouterNavigations() {
  navigations.length = 0;
  replacements.length = 0;
  history = { canGoBack: false, pathname: "/" };
  headerShownByScreens = undefined;
  preventedRemove = undefined;
}

const stackListeners = new Set<() => void>();

export function setRouterHistory(next: Partial<RouterHistory>) {
  history = { ...history, ...next };
  for (const listener of stackListeners) listener();
}

export function useIsFocused() {
  return history.focused ?? true;
}

export function useCanGoBack() {
  return history.canGoBack || history.above !== undefined;
}

export function usePathname() {
  return history.pathname;
}

const noParams = {};

export function useLocalSearchParams() {
  return useSyncExternalStore(onStackChange, () => history.params ?? noParams);
}

export function useGlobalSearchParams() {
  return useLocalSearchParams();
}

function setParams(changes: Record<string, string | undefined>) {
  const params = { ...history.params, ...changes };
  setRouterHistory({
    params: Object.fromEntries(
      Object.entries(params).filter((entry): entry is [string, string] => entry[1] !== undefined),
    ),
  });
}

export const router = {
  push: (path: string) => navigations.push(path),
  navigate: (path: string) => navigations.push(path),
  replace: (path: string) => {
    replacements.push(path);
    return navigations.push(path);
  },
  dismissTo: (path: string) => remove(path, "POP_TO"),
  dismissAll: () => remove("dismiss all", "POP_TO_TOP"),
  dismiss: (count = 1) => remove(count === 1 ? "back" : `dismiss ${count}`, "POP"),
  back: () => remove("back"),
  setParams,
  canGoBack: () => history.canGoBack || history.above !== undefined,
};

export function useRouter() {
  return router;
}

const noCleanup = () => undefined;

function replaceWith(href: string) {
  router.replace(href);
  return noCleanup;
}

export function Redirect({ href }: { href: string }) {
  useRegistered(href, replaceWith);
  return null;
}

const here = { key: "here", name: "here" };

function stackRoutes() {
  return [
    ...((history.headerBack ?? history.canGoBack)
      ? [{ key: "below", name: history.below ?? "index" }]
      : []),
    here,
    ...(history.above === undefined ? [] : [{ key: "above", name: history.above }]),
  ];
}

const navigation = {
  addListener: () => noCleanup,
  goBack: () => remove("navigation.goBack"),
  isFocused: () => history.focused ?? true,
  setOptions: () => undefined,
  getState: () => {
    const routes = stackRoutes();
    return { index: routes.length - 1, routes };
  },
};

function onStackChange(listener: () => void) {
  stackListeners.add(listener);
  return () => {
    stackListeners.delete(listener);
  };
}

export function useNavigation() {
  return navigation;
}

export function useRootNavigationState() {
  const first = useNavigationState(({ routes }) => routes[0]);
  return { routes: [{ state: { routes: [first] } }] };
}

export function useNavigationState<T>(
  select: (state: ReturnType<typeof navigation.getState>) => T,
) {
  return useSyncExternalStore(onStackChange, () => select(navigation.getState()));
}

export function useRoute() {
  return here;
}
