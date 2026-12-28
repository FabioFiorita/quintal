import { type ReactNode, useState } from "react";
import { ResetDialog } from "@/features/changes/reset-dialog.tsx";
import type { Review } from "@/features/changes/use-review.ts";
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

export function ReviewHeader({ review, lead }: { review: Review; lead: ReactNode }) {
  const { t } = useLanguage();
  const { place, pick } = usePlace();
  const { words, progress, supporting, hides, toggleSupporting } = review;
  return (
    <div className="@container shrink-0">
      <div className="flex items-center gap-2 px-3 pt-2.5 pb-2 wide:px-4">
        {lead}
        <SearchField
          key={review.scope}
          label={t("files.search")}
          defaultValue={place.find}
          onChange={(event) => pick({ ...place, find: event.currentTarget.value || undefined })}
          className="min-w-0 flex-1"
        />
        <Filter review={review} hasSupporting={supporting > 0} />
      </div>
      {progress.total > 0 ? (
        <>
          <div className="flex items-baseline justify-between gap-x-4 px-4 pb-2 tabular-nums wide:px-5">
            <p role="status" className="font-semibold whitespace-nowrap">
              {words.progress}
            </p>
            <p className="flex min-w-0 items-baseline gap-3 text-xs whitespace-nowrap text-muted-foreground">
              <span className="truncate">{words.files}</span>
              {hides ? (
                <button
                  type="button"
                  title={words.supporting}
                  onClick={toggleSupporting}
                  className="rounded-sm underline decoration-edge underline-offset-3 hover:text-foreground @max-lg:hidden"
                >
                  {words.hidden}
                </button>
              ) : null}
            </p>
          </div>
          <Meter value={progress.done} most={progress.total} label={words.progress} />
        </>
      ) : (
        <div className="border-b" />
      )}
    </div>
  );
}

function Filter({ review, hasSupporting }: { review: Review; hasSupporting: boolean }) {
  const { t } = useLanguage();
  const { pick } = usePlace();
  const [resetting, setResetting] = useState(false);
  const { scope, order, shown, hides } = review;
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
          {hasSupporting ? (
            <Choice
              label={t("changes.supporting")}
              value={hides ? "hidden" : "shown"}
              onChange={review.setSupporting}
              options={[
                ["hidden", t("changes.supporting.hide")],
                ["shown", t("changes.supporting.show")],
              ]}
            />
          ) : null}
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
