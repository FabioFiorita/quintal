export interface Greeting {
  id: string;
  name: string;
  message: string;
  createdAt: string;
}

export interface GreetingStore {
  insert(greeting: Greeting): Promise<void>;
  newest(limit: number): Promise<Greeting[]>;
}

export async function createGreeting(
  store: GreetingStore,
  name: string,
  id: string,
  createdAt: string,
): Promise<Greeting> {
  const greeting = { id, name, message: `Hello, ${name}!`, createdAt };
  await store.insert(greeting);
  return greeting;
}

export function listGreetings(store: GreetingStore): Promise<Greeting[]> {
  return store.newest(50);
}
