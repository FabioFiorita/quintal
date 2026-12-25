import { InfoRow, LinkRow } from "@quintal/ui/mobile";
import type { ImportOffer } from "../client/offer.ts";
import { useImportLanguage } from "./language.ts";
import type { LaterWords } from "./old-app.ts";

export function ImportRow({
  row,
  later,
  importedOn,
  onOpen,
}: {
  row: ImportOffer["row"];
  later: LaterWords | undefined;
  importedOn: string | undefined;
  onOpen: () => void;
}) {
  const { t } = useImportLanguage();
  if (row === null) return null;
  if (row === "offer") {
    return <LinkRow label={t("import.row")} detail={t("import.rowDetail")} onPress={onOpen} />;
  }
  if (row === "waiting") {
    return later ? <InfoRow label={later.row} detail={later.rowDetail} /> : null;
  }
  return <InfoRow label={t("import.rowImported")} value={importedOn} />;
}
