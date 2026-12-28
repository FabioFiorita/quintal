import type { ReactNode } from "react";
import type { Review } from "@/features/changes/use-review.ts";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { ArrowRightIcon } from "@/ui/icons.ts";
import { EvidenceTiles } from "./evidence-tiles.tsx";

export function EvidenceList({ review, lead }: { review: Review; lead: ReactNode }) {
  const { t } = useLanguage();
  const { pick } = usePlace();
  const homes = review.homes.filter(({ evidence }) => evidence.length > 0);
  return (
    <div className="flex h-full flex-col">
      {lead ? <div className="flex h-13 shrink-0 items-center border-b px-3">{lead}</div> : null}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex max-w-4xl flex-col gap-5 px-3 pt-3 pb-6 wide:px-4">
          {homes.map(({ key, title, path, evidence }) => {
            const name = path ? title || t("changes.group.other") : t("whole.title");
            return (
              <section key={key} aria-label={name}>
                <div className="flex min-h-7 items-center gap-3 pb-1.5 pl-1.5">
                  <h2 className="flex-1 text-sm font-semibold text-pretty wrap-anywhere">{name}</h2>
                  {path ? (
                    <Button
                      compact
                      variant="ghost"
                      onClick={() => pick({ list: "changes", path })}
                      className="text-muted-foreground"
                    >
                      {t("evidence.toChange")}
                      <ArrowRightIcon aria-hidden="true" />
                    </Button>
                  ) : null}
                </div>
                <EvidenceTiles evidence={evidence} />
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
