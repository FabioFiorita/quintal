import type { AiPermission } from "@quintal/ai/client";
import { Badge } from "@quintal/ui/shadcn/badge";
import { Checkbox } from "@quintal/ui/shadcn/checkbox";
import { Button, useWhenReady } from "@quintal/ui/web";
import {
  useOrganizing,
  type Organized,
  type OrganizedRow,
  alreadyOrganized,
  organizeProblem,
} from "@tastik/client";
import type { Item, ListDetail } from "@tastik/contracts";
import { organizeCounts } from "@tastik/i18n";
import { FailureNote } from "../failure-note.tsx";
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
import { aiFailure } from "../saving.ts";

const expectedAnswer = { item: 3000, list: 8000 };
const scrolling = "max-h-[50dvh] divide-y overflow-y-auto overscroll-contain rounded-lg border";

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
  const { items, rows, readingError, limitReached, nothingToChange } = organizing;
  const { requests, unread } = organizing;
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
        title={
          organizeProblem(t, locale, readingError, requests) ??
          aiFailure(t, locale, readingError, "organize.failed")
        }
        action={limitReached ? close : retry}
      />
    );
  }
  if (nothingToChange) {
    return (
      <Outcome
        heading={heading}
        {...alreadyOrganized(t, list, items.length, itemId)}
        action={close}
      />
    );
  }
  if (!rows) return <Reading heading={heading} items={items} oneItem={oneItem} />;
  if (rows.length === 0) {
    return <Outcome heading={heading} title={counted("unread", unread)} action={retry} />;
  }

  return (
    <Preview
      heading={heading}
      oneItem={oneItem}
      organizing={organizing}
      rows={rows}
      onClose={onClose}
      onOrganized={onOrganized}
    />
  );
}

function Preview({
  heading,
  oneItem,
  organizing,
  rows,
  onClose,
  onOrganized,
}: Pick<Opened, "onClose" | "onOrganized"> & {
  heading: string;
  oneItem: boolean;
  organizing: ReturnType<typeof useOrganizing>;
  rows: readonly OrganizedRow[];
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
        rows.map((row) => <ItemPreview key={row.id} row={row} />)
      ) : (
        <ul className={scrolling}>
          {rows.map((row) => (
            <ChangeRow key={row.id} row={row} disabled={accepting} />
          ))}
        </ul>
      )}
      <FailureNote failure={organizing.acceptingError} />
      <DialogFooter>
        <Button type="button" variant="outline" disabled={accepting} onClick={onClose}>
          {t(oneItem ? "organize.keep" : "app.cancel")}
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
      <ul className={scrolling}>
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

function Details({ row: { notes, host, tag } }: { row: OrganizedRow }) {
  return (
    <>
      {notes ? (
        <span className="line-clamp-4 whitespace-pre-line text-muted-foreground">{notes}</span>
      ) : null}
      {host ? <span className="truncate text-muted-foreground">{host}</span> : null}
      {tag ? (
        <Badge variant="secondary" className="max-w-full">
          <span className="truncate">{tag}</span>
        </Badge>
      ) : null}
    </>
  );
}

function ItemPreview({ row }: { row: OrganizedRow }) {
  const { t } = useLanguage();
  return (
    <div className="grid gap-4 wrap-anywhere">
      <section className="grid gap-1.5">
        <h3 className="text-muted-foreground">{t("organize.before")}</h3>
        <p>{row.before}</p>
      </section>
      <section className="grid gap-1.5">
        <h3 className="text-muted-foreground">{t("organize.after")}</h3>
        <div className="grid gap-1 rounded-lg border px-4 py-3">
          <span className="font-medium">{row.name}</span>
          <Details row={row} />
        </div>
      </section>
    </div>
  );
}

function ChangeRow({ row, disabled }: { row: OrganizedRow; disabled: boolean }) {
  const { t } = useLanguage();
  return (
    <li>
      <label className="flex cursor-pointer items-start gap-3 px-4 py-3 transition-colors hover:bg-muted/50">
        <Checkbox
          className="mt-0.5 size-5"
          checked={row.kept}
          disabled={disabled}
          onCheckedChange={row.toggle}
          aria-label={t("bulk.selectItem", { name: row.name })}
        />
        <span className={`grid min-w-0 flex-1 gap-1 wrap-anywhere ${row.kept ? "" : "opacity-50"}`}>
          {row.renamed ? <span className="text-muted-foreground">{row.before}</span> : null}
          <span className="font-medium">{row.name}</span>
          <Details row={row} />
        </span>
      </label>
    </li>
  );
}
