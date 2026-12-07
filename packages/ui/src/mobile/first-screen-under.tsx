import { useCanGoBack, usePathname, useRouter, type Href } from "expo-router";
import { useWhenReady } from "../ui/hooks/use-when-ready.ts";

export function useGoBack() {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace("/"));
}

export function KeepFirstScreenUnder({
  sheets,
  firstScreen,
}: {
  sheets: readonly (Href & string)[];
  firstScreen: Href & string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const canGoBack = useCanGoBack();
  const sheet = sheets.find((path) => path === pathname);
  const alone = sheet !== undefined && !canGoBack;
  useWhenReady(alone ? `${sheet} over ${firstScreen}` : undefined, () => {
    router.replace(firstScreen);
    router.navigate(sheet!);
  });
  return null;
}
