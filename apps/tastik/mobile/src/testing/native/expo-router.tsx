function Screen({ options }: { options?: { title?: string } }) {
  return options?.title ? <h1>{options.title}</h1> : null;
}

export const Stack = { Screen };
