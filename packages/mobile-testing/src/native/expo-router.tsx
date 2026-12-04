function Screen({ options }: { options?: { title?: string } }) {
  return options?.title ? <h1>{options.title}</h1> : null;
}

export const Stack = { Screen };

export function usePreventRemove() {}

const pushed: string[] = [];

export function useRouter() {
  return { push: (path: string) => pushed.push(path), back: () => {} };
}
