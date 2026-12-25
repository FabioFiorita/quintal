import type { AiPermission } from "@quintal/ai/client";
import { dayAndMonth } from "@quintal/i18n/days";
import { Badge } from "@quintal/ui/shadcn/badge";
import { Checkbox } from "@quintal/ui/shadcn/checkbox";
import { Button, useWhenReady } from "@quintal/ui/web";
import {
  refusal,
  refusedWith,
  TastikOfflineError,
  useOrganizing,
  type Organized,
  type OrganizedChange,
} from "@tastik/client";
import { isDone, type Item, type ListDetail, type Tag } from "@tastik/contracts";
import { numbers, organizeCounts, type Locale, type Translate } from "@tastik/i18n";
import { useLanguage } from "../../language.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog.tsx";
import { WaitingBar } from "../../ui/waiting-bar.tsx";
import { aiFailure, saveFailure } from "../saving.ts";

const expectedAnswer = { item: 3000, list: 8000 };
const rows = "max-h-[50dvh] divide-y overflow-y-auto overscroll-contain rounded-lg border";

interface Opened {
  readonly list: ListDetail;
  readonly itemId: string | undefined;
  readonly permission: AiPermission | undefined;
  readonly onClose: () => void;
  readonly onOrganized: (organized: Omit<Organized, "at">) => void;
}

export function OrganizeDialog({ open, ...opened }: Opened & { open: boolean }) {
  const { t } = useLanguage();
  const organizing = useOrganizing(opened.list, opened.itemId);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next || organizing.accepting ? undefined : opened.onClose())}
    >
      <DialogContent className="sm:max-w-lg" closeLabel={t("app.close")}>
        <Organizing {...opened} organizing={organizing} />
      </DialogContent>
    </Dialog>
  );
}

function Organizing({
  list,
  itemId,
  permission,
  onClose,
  onOrganized,
  organizing,
}: Opened & { organizing: ReturnType<typeof useOrganizing> }) {
  const { t, locale } = useLanguage();
  const counted = organizeCounts(t, locale);
  const { items, changes, readingError, requests, unread } = organizing;
  const oneItem = itemId !== undefined;
  const read = () => permission && organizing.read(permission);
  useWhenReady(items.length > 0 ? list.id : undefined, read);

  const heading = t(oneItem ? "capture.organize" : "organize.items");
  const close = (
    <Button type="button" onClick={onClose}>
      {t("app.close")}
    </Button>
  );
  const retry = (
    <Button type="button" onClick={read}>
      {t("app.retry")}
    </Button>
  );

  if (readingError) {
    return (
      <Outcome
        heading={heading}
        title={readingProblem(t, locale, readingError, requests)}
        action={reachedLimit(readingError) ? close : retry}
      />
    );
  }
  if (items.length === 0 || (changes?.length === 0 && unread === 0)) {
    return (
      <Outcome
        heading={heading}
        title={t(oneItem ? "organize.itemFine" : "organize.allFine")}
        details={[
          ...(items.length === 0 ? [t("organize.noRequest")] : []),
          ...(!oneItem && list.items.some(isDone) ? [t("organize.completedStay")] : []),
        ]}
        action={close}
      />
    );
  }
  if (!changes) return <Reading heading={heading} items={items} oneItem={oneItem} />;
  if (changes.length === 0) {
    return <Outcome heading={heading} title={counted("unread", unread)} action={retry} />;
  }

  return (
    <Preview
      heading={heading}
      list={list}
      oneItem={oneItem}
      organizing={organizing}
      changes={changes}
      onClose={onClose}
      onOrganized={onOrganized}
    />
  );
}

function Preview({
  heading,
  list,
  oneItem,
  organizing,
  changes,
  onClose,
  onOrganized,
}: Omit<Opened, "itemId" | "permission"> & {
  heading: string;
  oneItem: boolean;
  organizing: ReturnType<typeof useOrganizing>;
  changes: readonly OrganizedChange[];
}) {
  const { t, locale } = useLanguage();
  const counted = organizeCounts(t, locale);
  const { accepted, accepting, unread } = organizing;
  return (
    <>
      <DialogHeader>
        <DialogTitle>{heading}</DialogTitle>
        {oneItem ? null : <DialogDescription>{t("organize.untickToLeave")}</DialogDescription>}
        {unread === 0 ? null : (
          <p className="text-sm text-muted-foreground">{counted("unread", unread)}</p>
        )}
      </DialogHeader>
      {oneItem ? (
        changes.map((change) => (
          <ItemPreview key={change.edit.id} change={change} tags={list.tags} />
        ))
      ) : (
        <ul className={rows}>
          {changes.map((change) => (
            <ChangeRow
              key={change.edit.id}
              change={change}
              tags={list.tags}
              checked={!organizing.isLeft(change.edit.id)}
              disabled={accepting}
              onToggle={() => organizing.toggle(change.edit.id)}
            />
          ))}
        </ul>
      )}
      {organizing.acceptingError ? (
        <p role="alert" className="text-sm text-destructive">
          {t(saveFailure(organizing.acceptingError))}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={accepting} onClick={onClose}>
          {t(oneItem ? "organize.keep" : "list.cancel")}
        </Button>
        <Button
          type="button"
          disabled={accepted === 0}
          loading={accepting}
          onClick={() =>
            organizing.accept((organized) => {
              onClose();
              onOrganized(organized);
            })
          }
        >
          {oneItem ? t("organize.apply") : counted("apply", accepted)}
        </Button>
      </DialogFooter>
    </>
  );
}

function reachedLimit(error: unknown) {
  return refusedWith(error, "ai_limit_reached");
}

function readingProblem(t: Translate, locale: Locale, error: unknown, requests: number) {
  const body = refusal(error);
  if (requests > 1 && body?.error === "ai_limit_reached") {
    return t("organize.notEnough", {
      requests: numbers(locale)(requests),
      date: dayAndMonth(locale, body.resetsAt),
    });
  }
  if (!body && !(error instanceof TastikOfflineError)) return t("organize.failed");
  return aiFailure(t, locale, error, "organize.failed");
}

function Outcome({
  heading,
  title,
  details,
  action,
}: {
  heading: string;
  title: string;
  details?: readonly string[];
  action: React.ReactNode;
}) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>{heading}</DialogTitle>
      </DialogHeader>
      <div role="status" className="grid gap-1.5">
        <p className="text-base font-medium text-balance">{title}</p>
        {details?.map((detail) => (
          <p key={detail} className="text-sm text-muted-foreground">
            {detail}
          </p>
        ))}
      </div>
      <DialogFooter>{action}</DialogFooter>
    </>
  );
}

function Reading({
  heading,
  items,
  oneItem,
}: {
  heading: string;
  items: readonly Item[];
  oneItem: boolean;
}) {
  const { t, locale } = useLanguage();
  const step = t(oneItem ? "organize.reading" : "organize.readingAll");
  const expected = oneItem ? expectedAnswer.item : expectedAnswer.list;
  return (
    <>
      <DialogHeader>
        <DialogTitle>{heading}</DialogTitle>
        {oneItem ? null : (
          <DialogDescription>
            {organizeCounts(t, locale)("toOrganize", items.length)}
          </DialogDescription>
        )}
      </DialogHeader>
      <ul className={rows}>
        {items.map((item) => (
          <li key={item.id} className="px-4 py-2.5 wrap-anywhere text-muted-foreground">
            {item.name}
          </li>
        ))}
      </ul>
      <div role="status" className="grid gap-2.5">
        <WaitingBar label={step} expected={expected} />
        <p className="text-center text-sm text-muted-foreground">{step}</p>
      </div>
    </>
  );
}

function Details({ change, tags }: { change: OrganizedChange; tags: readonly Tag[] }) {
  const { notes, url, tagId } = change.edit;
  const tag = tags.find(({ id }) => id === tagId);
  return (
    <>
      {notes ? (
        <span className="line-clamp-4 whitespace-pre-line text-muted-foreground">{notes}</span>
      ) : null}
      {url ? (
        <span className="truncate text-muted-foreground">{URL.parse(url)?.host ?? url}</span>
      ) : null}
      {tag ? (
        <Badge variant="secondary" className="max-w-full">
          <span className="truncate">{tag.name}</span>
        </Badge>
      ) : null}
    </>
  );
}

function ItemPreview({ change, tags }: { change: OrganizedChange; tags: readonly Tag[] }) {
  const { t } = useLanguage();
  const { before, edit } = change;
  return (
    <div className="grid gap-4 wrap-anywhere">
      <section className="grid gap-1.5">
        <h3 className="text-muted-foreground">{t("organize.before")}</h3>
        <p>{before.name}</p>
      </section>
      <section className="grid gap-1.5">
        <h3 className="text-muted-foreground">{t("organize.after")}</h3>
        <div className="grid gap-1 rounded-lg border px-4 py-3">
          <span className="font-medium">{edit.name ?? before.name}</span>
          <Details change={change} tags={tags} />
        </div>
      </section>
    </div>
  );
}

function ChangeRow({
  change,
  tags,
  checked,
  disabled,
  onToggle,
}: {
  change: OrganizedChange;
  tags: readonly Tag[];
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const { t } = useLanguage();
  const { before, edit } = change;
  const name = edit.name ?? before.name;
  return (
    <li>
      <label className="flex cursor-pointer items-start gap-3 px-4 py-3 transition-colors hover:bg-muted/50">
        <Checkbox
          className="mt-0.5 size-5"
          checked={checked}
          disabled={disabled}
          onCheckedChange={onToggle}
          aria-label={t("bulk.selectItem", { name })}
        />
        <span className={`grid min-w-0 flex-1 gap-1 wrap-anywhere ${checked ? "" : "opacity-50"}`}>
          {edit.name === undefined ? null : (
            <span className="text-muted-foreground">{before.name}</span>
          )}
          <span className="font-medium">{name}</span>
          <Details change={change} tags={tags} />
        </span>
      </label>
    </li>
  );
}
