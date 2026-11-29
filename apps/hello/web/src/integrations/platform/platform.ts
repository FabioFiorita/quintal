import type { Greeting } from "@hello/contracts";

export type GreetingExport = { status: "saved"; location: string } | { status: "cancelled" };

export interface PlatformBridge {
  exportGreetings(greetings: readonly Greeting[]): Promise<GreetingExport>;
}

export interface Platform {
  exportGreetings?: PlatformBridge["exportGreetings"];
}

export function serializeGreetings(greetings: readonly Greeting[]) {
  return JSON.stringify(greetings, null, 2) + "\n";
}
