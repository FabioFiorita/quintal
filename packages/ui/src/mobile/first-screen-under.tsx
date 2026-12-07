import {
  useCanGoBack,
  useIsFocused,
  useNavigation,
  usePathname,
  useRouter,
  type Href,
} from "expo-router";
import { useWhenReady } from "../ui/hooks/use-when-ready.ts";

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
