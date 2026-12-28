import { type ChangedFile, nameOf } from "@porcelain/contracts";
import { LineCounts } from "@/features/proof/banner.tsx";
import { useLanguage } from "@/language.tsx";
import { CheckMark } from "@/ui/check-mark.tsx";
import { Row } from "@/ui/row.tsx";
import type { useReview } from "./use-review.ts";

export function FileLine({
  file,
  folder,
  selected,
  supporting,
  onOpen,
  onMark,
}: {
  file: ChangedFile;
  folder: string;
  selected: boolean;
  supporting?: boolean;
  onOpen: (file: ChangedFile) => void;
  onMark: ReturnType<typeof useReview>["mark"];
}) {
  const { t } = useLanguage();
  const { path, status, reviewed } = file;
  return (
    <div className="relative flex h-full items-center">
      <CheckMark
        label={t("changes.reviewed.file", { path })}
        checked={reviewed}
        onChange={(next) => onMark([file], next)}
        className="absolute left-3"
      />
      <Row
        selected={selected}
        onClick={() => onOpen(file)}
        className="h-full items-center gap-2.5 py-0 pl-10"
      >
        <span className={reviewed ? "shrink-0 text-muted-foreground" : "shrink-0"}>
          {nameOf(path)}
        </span>
        <span className="flex-1 truncate text-xs text-muted-foreground">{folder}</span>
        {supporting ? (
          <span className="shrink-0 rounded-sm bg-pick px-1.5 text-xs text-muted-foreground">
            {t("changes.supporting")}
          </span>
        ) : null}
        {status === "modified" ? null : (
          <span className="shrink-0 text-xs text-muted-foreground">{t(`changes.${status}`)}</span>
        )}
        <LineCounts {...file} />
      </Row>
    </div>
  );
}
