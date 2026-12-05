import type { ReactNode } from "react";

function Screen({
  options,
}: {
  options?: {
    title?: string;
    headerLeft?: (props: { canGoBack: boolean }) => ReactNode;
    headerRight?: () => ReactNode;
  };
}) {
  return (
    <>
      {options?.title ? <h1>{options.title}</h1> : null}
      {options?.headerLeft?.({ canGoBack: history.headerBack ?? history.canGoBack })}
      {options?.headerRight?.()}
    </>
  );
}

export const Stack = { Screen };

export function usePreventRemove() {}

const navigations: string[] = [];
interface RouterHistory {
  canGoBack: boolean;
  pathname: string;
  headerBack?: boolean;
}

let history: RouterHistory = { canGoBack: false, pathname: "/" };

export function routerNavigations(): readonly string[] {
  return [...navigations];
}

export function forgetRouterNavigations() {
  navigations.length = 0;
  history = { canGoBack: false, pathname: "/" };
}

export function setRouterHistory(next: Partial<RouterHistory>) {
  history = { ...history, ...next };
}

export function usePathname() {
  return history.pathname;
}

export const router = {
  push: (path: string) => navigations.push(path),
  replace: (path: string) => navigations.push(path),
  dismissTo: (path: string) => navigations.push(path),
  back: () => navigations.push("back"),
  canGoBack: () => history.canGoBack,
};

export function useRouter() {
  return router;
}
