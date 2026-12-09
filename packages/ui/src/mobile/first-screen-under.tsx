import {
  useCanGoBack,
  useIsFocused,
  useNavigation,
  usePathname,
  useRoute,
  useRouter,
  type Href,
  type NativeStackNavigationOptions,
} from "expo-router";
import { useSyncExternalStore } from "react";
import { useWhenReady } from "../ui/hooks/use-when-ready.ts";

export interface StackPosition {
  readonly navigation: {
    getState(): { readonly routes: readonly { readonly key: string }[] } | undefined;
  };
  readonly route: { readonly key?: string };
}

function firstInStack({ navigation, route }: StackPosition) {
  const first = navigation.getState()?.routes[0];
  return first !== undefined && first.key === route.key;
}

const firstScreenPaywall = {
  headerShown: false,
  title: "",
} as const satisfies NativeStackNavigationOptions;

export function paywallRoute(position: StackPosition, opened: NativeStackNavigationOptions) {
  return firstInStack(position) ? firstScreenPaywall : opened;
}

export function useFirstInStack() {
  const navigation = useNavigation();
  const route = useRoute();
  return useSyncExternalStore(
    (changed) => navigation.addListener("state", changed),
    () => firstInStack({ navigation, route }),
  );
}

export function useGoBack() {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace("/"));
}

export function useCloseWhenSubscribed(subscribed: boolean, alsoClose: string) {
  const router = useRouter();
  const navigation = useNavigation();
  const inFront = useIsFocused();
  useWhenReady(subscribed && inFront ? "subscribed" : undefined, () => {
    if (!router.canGoBack()) return router.replace("/");
    const stack = navigation.getState();
    const under = stack?.routes[stack.index - 1]?.name;
    router.dismiss(under === alsoClose ? 2 : 1);
  });
}

export function KeepFirstScreenUnder({
  sheets,
  firstScreen,
  allowed,
}: {
  sheets: readonly (Href & string)[];
  firstScreen: Href & string;
  allowed: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const canGoBack = useCanGoBack();
  const sheet = sheets.find((path) => path === pathname);
  const alone = allowed && sheet !== undefined && !canGoBack;
  useWhenReady(alone ? `${sheet} over ${firstScreen}` : undefined, () => {
    router.replace(firstScreen);
    router.navigate(sheet!);
  });
  return null;
}
