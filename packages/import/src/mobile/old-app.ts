import type { UseMutationOptions, UseQueryOptions } from "@tanstack/react-query";
import type { FoundOldData, ReadyOldData } from "../client/offer.ts";
import type { OldAppData } from "../device/old-app-data.ts";

export interface ImportReceipt {
  readonly importedAt: string;
}

export interface ImportCount {
  readonly label: string;
  readonly value: number;
}

export interface OldApp<
  Payload,
  Summary,
  Receipt extends ImportReceipt,
  Key extends readonly unknown[],
> {
  readonly find: (data: OldAppData) => Promise<FoundOldData<Payload, Summary>>;
  readonly receipt: UseQueryOptions<Receipt | null, Error, Receipt | null, Key>;
  readonly send: UseMutationOptions<
    Receipt & { readonly alreadyImported: boolean },
    Error,
    Payload
  >;
  readonly counts: (summary: Summary) => readonly ImportCount[];
  readonly received: (receipt: Receipt) => Summary;
  readonly note?: (summary: Summary) => string | undefined;
  readonly beforeSending?: ChangesInWords;
  readonly later?: LaterWords;
}

export interface ChangesInWords {
  readonly adjusted: (count: number) => string;
  readonly leftBehind: (count: number) => string;
}

export interface LaterWords {
  readonly title: string;
  readonly body: string;
  readonly row: string;
  readonly rowDetail: string;
  readonly welcomeLead: string;
  readonly accountLead: string;
  readonly olderLater: string;
}

export interface AfterSending<Payload, Summary, Receipt extends ImportReceipt> {
  readonly onSent?: (receipt: Receipt, sent: ReadyOldData<Payload, Summary>) => Promise<void>;
  readonly onContinue?: (payload: Payload) => void;
}
