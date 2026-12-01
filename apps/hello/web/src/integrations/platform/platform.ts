import type { PlatformBridge } from "@hello/contracts/greetings/export";

export {
  serializeGreetings,
  type GreetingExport,
  type PlatformBridge,
} from "@hello/contracts/greetings/export";

export interface Platform {
  exportGreetings?: PlatformBridge["exportGreetings"];
}
