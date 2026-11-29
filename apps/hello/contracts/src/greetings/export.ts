import type { Greeting } from "./schemas.ts";

export type GreetingExport = { status: "saved"; location: string } | { status: "cancelled" };

export interface PlatformBridge {
  exportGreetings(greetings: readonly Greeting[]): Promise<GreetingExport>;
}

export function serializeGreetings(greetings: readonly Greeting[]) {
  return JSON.stringify(greetings, null, 2) + "\n";
}
