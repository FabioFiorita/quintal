import type { ReactNode } from "react";

function Screen({
  options,
}: {
  options?: { title?: string; headerLeft?: () => ReactNode; headerRight?: () => ReactNode };
}) {
  return (
    <>
      {options?.title ? <h1>{options.title}</h1> : null}
      {options?.headerLeft?.()}
      {options?.headerRight?.()}
    </>
  );
}

export const Stack = { Screen };

export function usePreventRemove() {}

const navigations: string[] = [];

export function routerNavigations(): readonly string[] {
  return [...navigations];
}

export function forgetRouterNavigations() {
  navigations.length = 0;
}

export function useRouter() {
  return {
    push: (path: string) => navigations.push(path),
    replace: (path: string) => navigations.push(path),
    dismissTo: (path: string) => navigations.push(path),
    replace: (path: string) => navigations.push(`replace ${path}`),
    back: () => navigations.push("back"),
  };
}
