import { InfoRow, LinkRow } from "@quintal/ui/mobile";
import type { ImportOffer } from "../client/offer.ts";

export interface ImportRowWords {
  readonly offer: string;
  readonly offerDetail: string;
  readonly waiting?: string;
  readonly waitingDetail?: string;
  readonly imported: string;
}

export function ImportRow({
  row,
  words,
  importedOn,
  onOpen,
}: {
  row: ImportOffer["row"];
  words: ImportRowWords;
  importedOn: string | undefined;
  onOpen: () => void;
}) {
  if (row === null) return null;
  if (row === "offer") {
    return <LinkRow label={words.offer} detail={words.offerDetail} onPress={onOpen} />;
  }
  if (row === "waiting") {
    return words.waiting ? <InfoRow label={words.waiting} detail={words.waitingDetail} /> : null;
  }
  return <InfoRow label={words.imported} value={importedOn} />;
}
