import { useCanGoBack, usePathname, useRouter, type Href } from "expo-router";
import { useEffect } from "react";

export function useGoBack() {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace("/"));
}

export function KeepFirstScreenUnder({
  sheets,
  firstScreen,
}: {
  sheets: readonly (Href & string)[];
  firstScreen: Href;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const canGoBack = useCanGoBack();
  useEffect(() => {
    const sheet = sheets.find((path) => path === pathname);
    if (sheet === undefined || canGoBack) return;
    router.replace(firstScreen);
    router.push(sheet);
  }, [pathname, firstScreen, canGoBack]);
  return null;
}
