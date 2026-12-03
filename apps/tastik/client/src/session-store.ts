export interface SessionStore {
  get(): string | null | Promise<string | null>;
  set(token: string | null): void | Promise<void>;
}

export function memorySessionStore(token: string | null = null): SessionStore {
  let current = token;
  return {
    get: () => current,
    set: (next) => {
      current = next;
    },
  };
}
