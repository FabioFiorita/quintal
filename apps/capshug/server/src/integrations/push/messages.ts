import type { PushData } from "@capshug/contracts";

export type InterruptionLevel = "time-sensitive" | "critical";

export type PushMessage =
  | {
      readonly kind: "alert";
      readonly token: string;
      readonly title: string;
      readonly body: string | null;
      readonly level: InterruptionLevel;
      readonly category: string | null;
      readonly data: PushData;
    }
  | { readonly kind: "silent"; readonly token: string; readonly data: PushData };

export type PushOutcome = "sent" | "rejected" | "failed";

export interface PushSender {
  send(messages: readonly PushMessage[]): Promise<PushOutcome[]>;
}
