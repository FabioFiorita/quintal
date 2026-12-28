import type { Organizer } from "@porcelain/client";
import type { SuggestedChoice } from "@porcelain/contracts";
import { useState } from "react";
import { useCounts } from "@/features/counts.ts";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { CheckMark } from "@/ui/check-mark.tsx";
import { EyeOffIcon, PinIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";
import { PathName } from "@/ui/path-name.tsx";

const places = [
  { place: "pinned", title: "files.pin", Icon: PinIcon },
  { place: "hidden", title: "files.hide", Icon: EyeOffIcon },
] as const;

export function Suggestion({ organizer }: { organizer: Organizer }) {
  const { t } = useLanguage();
  const { suggestion, working, failed, error, organize } = organizer;
  if (working) {
    return (
      <p role="status" className="px-2 text-muted-foreground">
        {t("files.organize.working")}
      </p>
    );
  }
  return (
    <>
      {failed ? (
        <Notice
          action={
            <Button compact onClick={organize}>
              {t("app.retry")}
            </Button>
          }
        >
          {error ? <Failure error={error} /> : t("files.organize.failed")}
        </Notice>
      ) : null}
      {suggestion ? <Items items={suggestion.items} organizer={organizer} /> : null}
    </>
  );
}

function Items({ items, organizer }: { items: readonly SuggestedChoice[]; organizer: Organizer }) {
  const { t } = useLanguage();
  const counts = useCounts();
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const used = items.flatMap(({ path }) => (left.has(path) ? [] : [path]));
  const use = (path: string, wanted: boolean) => {
    const next = new Set(left);
    if (wanted) next.delete(path);
    else next.add(path);
    setLeft(next);
  };
  return (
    <section
      aria-label={t("files.suggestion.title")}
      className="flex flex-col gap-4 rounded-xl border bg-raised p-4 shadow-key"
    >
      <div>
        <h2 className="text-base font-semibold">{t("files.suggestion.title")}</h2>
        <p className="mt-0.5 text-pretty text-muted-foreground">
          {items.length > 0
            ? t("files.suggestion.body", { name: organizer.maker ?? "" })
            : t("files.suggestion.none")}
        </p>
      </div>
      {places.map(({ place, title, Icon }) => {
        const here = items.filter((item) => item.place === place);
        if (here.length === 0) return null;
        return (
          <div key={place} role="group" aria-label={t(title)}>
            <h3 className="flex items-center gap-1.5 pb-1 font-sans text-xs font-medium text-muted-foreground">
              <Icon aria-hidden="true" className="size-3.5" />
              {t(title)}
            </h3>
            <ul>
              {here.map(({ path, reason, files }) => (
                <li key={path} className="flex gap-2.5 py-1.5">
                  <CheckMark
                    label={path}
                    checked={!left.has(path)}
                    onChange={(wanted) => use(path, wanted)}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-baseline justify-between gap-3 font-medium">
                      <PathName path={path} />
                      <span className="shrink-0 text-xs font-normal text-muted-foreground tabular-nums">
                        {counts.files(files)}
                      </span>
                    </p>
                    <p className="text-pretty text-muted-foreground">{reason}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      <div className="flex gap-2">
        {items.length > 0 ? (
          <Button
            variant="default"
            disabled={used.length === 0}
            loading={organizer.answering}
            onClick={() => organizer.accept(used)}
          >
            {t("files.suggestion.use")}
          </Button>
        ) : null}
        <Button variant={items.length > 0 ? "ghost" : "outline"} onClick={organizer.dismiss}>
          {t("files.suggestion.dismiss")}
        </Button>
      </div>
    </section>
  );
}
