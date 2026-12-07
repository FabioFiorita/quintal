import { InfoRow, LinkRow, Rows } from "@quintal/ui/mobile";
import type { ImportOffer } from "../client/offer.ts";

export interface ImportRowWords {
  readonly section: string;
  readonly offer: string;
  readonly offerDetail: string;
  readonly waiting: string;
  readonly waitingDetail: string;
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
  return (
    <Rows title={words.section}>
      {row === "offer" ? (
        <LinkRow label={words.offer} detail={words.offerDetail} onPress={onOpen} />
      ) : row === "waiting" ? (
        <InfoRow label={words.waiting} detail={words.waitingDetail} />
      ) : (
        <InfoRow label={words.imported} value={importedOn} />
      )}
    </Rows>
  );
}
