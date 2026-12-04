function Screen({ options }: { options?: { title?: string } }) {
  return options?.title ? <h1>{options.title}</h1> : null;
}

export const Stack = { Screen };

export function usePreventRemove() {}

const navigations: string[] = [];

export function routerNavigations(): readonly string[] {
  return [...navigations];
}

export function useRouter() {
  return {
    push: (path: string) => navigations.push(path),
    dismissTo: (path: string) => navigations.push(path),
    back: () => navigations.push("back"),
  };
}
