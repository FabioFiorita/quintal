import type { TopicDetail } from "@porcelain/contracts";
import { useState } from "react";
import { ResetDialog } from "@/features/changes/reset-dialog.tsx";
import type { Review } from "@/features/changes/use-review.ts";
import { ClaimsPill } from "@/features/claims/claims-pill.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { SearchField } from "@/ui/fields.tsx";
import { ListFilterIcon, RotateCcwIcon } from "@/ui/icons.ts";
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuItem,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@/ui/menu.tsx";
import { Meter } from "@/ui/meter.tsx";
import { BriefingLink } from "./briefing-link.tsx";

export function ReviewHeader({
  review,
  detail: { claims, explainers },
}: {
  review: Review;
  detail: TopicDetail;
}) {
  const { t } = useLanguage();
  const { place, pick } = usePlace();
  const { words, progress } = review;
  const hasFiles = progress.total > 0;
  const waits = review.query.isPending;
  if (review.isAway) {
    return (
      <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2.5 empty:hidden wide:px-4">
        <ClaimsPill claims={claims} />
        {explainers.length > 0 ? <BriefingLink /> : null}
      </div>
    );
  }
  return (
    <div className="@container shrink-0">
      <div className="flex items-center gap-2 px-3 pt-2.5 pb-2 wide:px-4">
        <SearchField
          key={review.scope}
          label={t("files.search")}
          defaultValue={place.find}
          onChange={(event) => pick({ ...place, find: event.currentTarget.value || undefined })}
          className="min-w-0 flex-1"
        />
        <Filter review={review} />
        {explainers.length > 0 ? <BriefingLink /> : null}
      </div>
      {hasFiles || waits || claims.length > 0 ? (
        <div className="flex min-h-6 items-center gap-x-3 px-4 pb-2 tabular-nums wide:px-5">
          {hasFiles ? (
            <>
              <p role="status" className="font-semibold whitespace-nowrap">
                {words.progress}
              </p>
              <p
                className={`flex h-4 min-w-0 flex-1 flex-wrap overflow-hidden text-xs text-muted-foreground before:h-4 before:w-px ${claims.length > 0 ? "max-wide:sr-only" : ""}`}
              >
                <span className="whitespace-nowrap">{words.files}</span>
              </p>
            </>
          ) : null}
          <span className="ml-auto flex shrink-0">
            <ClaimsPill claims={claims} />
          </span>
        </div>
      ) : null}
      {hasFiles || waits ? (
        <Meter value={progress.done} most={progress.total} label={words.progress} />
      ) : (
        <div className="border-b" />
      )}
    </div>
  );
}

function Filter({ review }: { review: Review }) {
  const { t } = useLanguage();
  const { pick } = usePlace();
  const [resetting, setResetting] = useState(false);
  const { scope, order, shown } = review;
  const chosen = [
    ...(scope === "working" ? [t("changes.scope.working")] : []),
    ...(order === "folders" ? [t("changes.organize.folders")] : []),
    ...(shown === "left" ? [t("changes.shown.left")] : []),
  ].join(", ");
  return (
    <>
      <Menu>
        <MenuTrigger
          render={<Button aria-label={[t("review.filter"), chosen].filter(Boolean).join(": ")} />}
        >
          <ListFilterIcon
            aria-hidden="true"
            className={chosen ? "text-celadon-ink" : "text-muted-foreground"}
          />
          <span className="max-w-56 truncate max-wide:sr-only">{chosen || t("review.filter")}</span>
        </MenuTrigger>
        <MenuContent align="end" className="w-56">
          <Choice
            label={t("changes.scope")}
            value={scope}
            onChange={(next) => pick({ scope: next, find: undefined })}
            options={[
              ["topic", t("changes.scope.topic")],
              ["working", t("changes.scope.working")],
            ]}
          />
          <Choice
            label={t("changes.organize")}
            value={order}
            onChange={review.setOrder}
            options={[
              ["related", t("changes.organize.related")],
              ["folders", t("changes.organize.folders")],
            ]}
          />
          <Choice
            label={t("changes.shown")}
            value={shown}
            onChange={review.setShown}
            options={[
              ["all", t("changes.shown.all")],
              ["left", t("changes.shown.left")],
            ]}
          />
          {review.marked.length > 0 ? (
            <>
              <MenuSeparator />
              <MenuItem onClick={() => setResetting(true)}>
                <RotateCcwIcon aria-hidden="true" />
                {t("changes.reset")}
              </MenuItem>
            </>
          ) : null}
        </MenuContent>
      </Menu>
      <ResetDialog review={review} open={resetting} onOpen={setResetting} />
    </>
  );
}

function Choice<Value extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: Value;
  options: readonly (readonly [Value, string])[];
  onChange: (value: Value) => void;
}) {
  return (
    <MenuGroup>
      <MenuLabel className="pt-2 pb-1">{label}</MenuLabel>
      <MenuRadioGroup
        value={value}
        onValueChange={(next) => {
          const [chosen] = options.find(([option]) => option === next) ?? [];
          if (chosen) onChange(chosen);
        }}
      >
        {options.map(([option, words]) => (
          <MenuRadioItem key={option} value={option}>
            {words}
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
    </MenuGroup>
  );
}
