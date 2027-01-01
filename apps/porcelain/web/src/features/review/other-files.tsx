import { otherFiles, useTree } from "@porcelain/client";
import { folderOf, nameOf } from "@porcelain/contracts";
import type { Review } from "@/features/changes/use-review.ts";
import { Loaded } from "@/features/loaded.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { FileIcon } from "@/ui/icons.ts";
import { Quiet } from "@/ui/notice.tsx";
import { Row } from "@/ui/row.tsx";

export function OtherFiles({ find, groups }: { find: string } & Pick<Review, "groups">) {
  const { t } = useLanguage();
  const { topicId, place, show } = usePlace();
  return (
    <Loaded query={useTree(topicId)}>
      {(paths) => {
        const others = otherFiles(paths, find, groups);
        if (others.length === 0) {
          return groups.length > 0 ? null : <Quiet title={t("files.notFound")} />;
        }
        return (
          <section aria-label={t("files.others")}>
            <h2 className="px-3 pt-2 pb-1 font-sans text-xs font-medium text-muted-foreground">
              {t("files.others")}
            </h2>
            <ul>
              {others.map((path) => (
                <li key={path}>
                  <Row
                    selected={path === place.path}
                    title={path}
                    onClick={() => show({ path })}
                    className="h-9 items-center gap-2.5 py-0"
                  >
                    <FileIcon
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                    <span className="truncate">{nameOf(path)}</span>
                    <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                      {folderOf(path)}
                    </span>
                  </Row>
                </li>
              ))}
            </ul>
          </section>
        );
      }}
    </Loaded>
  );
}
