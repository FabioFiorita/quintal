import { fileWords } from "@porcelain/client";
import { type ChangedFile, nameOf } from "@porcelain/contracts";
import { LineCounts } from "@/features/proof/banner.tsx";
import { useLanguage } from "@/language.tsx";
import { CheckMark } from "@/ui/check-mark.tsx";
import { useIntent } from "@/ui/hooks/use-intent.ts";
import { Row } from "@/ui/row.tsx";
import type { Review } from "./use-review.ts";

export function FileLine({
  file,
  folder,
  selected,
  onReach,
  onOpen,
  onMark,
}: {
  file: ChangedFile;
  folder: string;
  selected: boolean;
  onReach: (file: ChangedFile) => void;
  onOpen: (file: ChangedFile) => void;
  onMark: Review["mark"];
}) {
  const language = useLanguage();
  const { t } = language;
  const { path, reviewed, moved } = file;
  const { status, from } = fileWords(language, file);
  const intent = useIntent(() => onReach(file));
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
        {...intent}
        onClick={() => onOpen(file)}
        className="h-full items-center gap-2.5 py-0 pl-10"
      >
        <span className={reviewed ? "shrink-0 text-muted-foreground" : "shrink-0"}>
          {nameOf(path)}
        </span>
        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{folder}</span>
        {status ? (
          <span
            className={`shrink-0 text-xs ${moved ? "text-celadon-ink" : "text-muted-foreground"}`}
          >
            {status}
          </span>
        ) : null}
        {moved === "same" ? null : <LineCounts {...file} />}
      </Row>
    </div>
  );
}
