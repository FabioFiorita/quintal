import type { CreateGreeting, Greeting, Greetings } from "@hello/contracts";

export interface HelloClient {
  listGreetings(signal?: AbortSignal): Promise<Greetings>;
  createGreeting(input: CreateGreeting): Promise<Greeting>;
}
