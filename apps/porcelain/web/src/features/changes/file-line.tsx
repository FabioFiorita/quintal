import { fileWords } from "@porcelain/client";
import { type ChangedFile, nameOf } from "@porcelain/contracts";
import { LineCounts } from "@/features/proof/banner.tsx";
import { useLanguage } from "@/language.tsx";
import { CheckMark } from "@/ui/check-mark.tsx";
import { Row } from "@/ui/row.tsx";
import type { Review } from "./use-review.ts";

export function FileLine({
  file,
  folder,
  waits,
  selected,
  onReach,
  onOpen,
  onMark,
}: {
  file: ChangedFile;
  folder: string;
  waits: string;
  selected: boolean;
  onReach: (file: ChangedFile) => void;
  onOpen: (file: ChangedFile) => void;
  onMark: Review["mark"];
}) {
  const language = useLanguage();
  const { t } = language;
  const { path, reviewed } = file;
  const { status, from } = fileWords(language, file);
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
        title={[path, from].filter(Boolean).join("\n")}
        onPointerEnter={() => onReach(file)}
        onClick={() => onOpen(file)}
        className="h-full items-center gap-2.5 py-0 pl-10"
      >
        <span className={reviewed ? "truncate text-muted-foreground" : "truncate"}>
          {nameOf(path)}
        </span>
        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{folder}</span>
        {waits ? (
          <span className="shrink-0 text-xs font-medium text-amber-ink">{waits}</span>
        ) : null}
        {status ? <span className="shrink-0 text-xs text-muted-foreground">{status}</span> : null}
        <LineCounts {...file} />
      </Row>
    </div>
  );
}
