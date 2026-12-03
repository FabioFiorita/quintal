import {
  TastikApiError,
  listTotal,
  visibleItems,
  useItemChangeFailure,
  useList,
  useListChangeFailure,
} from "@tastik/client";
import { getRouteApi, Link } from "@tanstack/react-router";
import { numbers } from "@tastik/i18n";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { loadFailure, saveFailure } from "../saving.ts";
import { Alert, AlertAction, AlertDescription } from "../../ui/shadcn/alert.tsx";
import { Button, buttonVariants } from "../../ui/shadcn/button.tsx";
import { Card, CardContent } from "../../ui/shadcn/card.tsx";
import { AppPage } from "../../app-page.tsx";
import { RollingNumber } from "../../ui/rolling-number.tsx";
import { AddItemForm } from "./add-item-form.tsx";
import { ItemEditor, type Editing } from "./item-editor.tsx";
import { ItemRow } from "./item-row.tsx";
import { KanbanBoard } from "./kanban-board.tsx";
import { ListActions } from "./list-actions.tsx";
import { ListTitle } from "./list-title.tsx";
import { ListView } from "./list-view.tsx";
import { SelectableRow, SelectionBar } from "./selection.tsx";

const route = getRouteApi("/_signedIn/lists/$listId");

export function ListScreen() {
  const { t, locale } = useLanguage();
  const { listId } = route.useParams();
  const list = useList(listId);
  const itemFailure = useItemChangeFailure(listId);
  const listFailure = useListChangeFailure(listId);
  const number = numbers(locale);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [selection, setSelection] = useState<string[] | null>(null);
  const back = (
    <Link to="/" className={buttonVariants({ variant: "ghost", className: "-ml-3 w-fit" })}>
      ← {t("list.back")}
    </Link>
  );

  const detail = list.data;
  const gone = list.error instanceof TastikApiError && list.error.body.error === "list_not_found";

  if (gone) {
    return (
      <AppPage title={t("error.notFound")}>
        <Link to="/" className={buttonVariants({ size: "lg", className: "w-fit" })}>
          {t("app.backToLists")}
        </Link>
      </AppPage>
    );
  }

  if (detail === undefined) {
    return (
      <AppPage title={back}>
        {list.isPending ? (
          <Alert role="status">
            <AlertDescription>{t("list.loading")}</AlertDescription>
          </Alert>
        ) : (
          <Alert variant="destructive">
            <AlertDescription>{t(loadFailure(list.error, "list.loadFailure"))}</AlertDescription>
            <AlertAction>
              <Button size="sm" type="button" onClick={() => void list.refetch()}>
                {t("app.retry")}
              </Button>
            </AlertAction>
          </Alert>
        )}
      </AppPage>
    );
  }

  const total = listTotal(detail.items);
  const shown = visibleItems(detail.items, detail.preferences);
  const showTotal = detail.showTotal && detail.items.some((item) => item.kind === "calculator");
  const pool = detail.kind === "kanban" ? detail.items : shown;
  const selected =
    selection === null ? null : selection.filter((id) => pool.some((item) => item.id === id));

  return (
    <AppPage
      wide={detail.kind === "kanban"}
      title={
        <div className="grid gap-1">
          {back}
          <ListTitle list={detail} />
          {listFailure ? (
            <p role="alert" className="text-sm text-destructive">
              {t(saveFailure(listFailure))}
            </p>
          ) : null}
        </div>
      }
    >
      <Card>
        <CardContent>
          <section aria-label={detail.name} className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {t(`try.kind.${detail.kind}`)} ·{" "}
              {t("try.progress", {
                done: number(detail.doneCount),
                total: number(detail.itemCount),
              })}
            </p>
            {detail.items.length === 0 ? null : selected === null ? (
              <div className="flex items-center gap-2">
                {detail.kind === "kanban" ? null : <ListView list={detail} />}
                <ListActions list={detail} onSelect={() => setSelection([])} />
              </div>
            ) : (
              <SelectionBar
                list={detail}
                pool={pool}
                selected={selected}
                onSelectedChange={setSelection}
                onFinish={() => setSelection(null)}
              />
            )}
            {detail.items.length === 0 ? (
              <p className="py-4 text-muted-foreground">{t("list.empty")}</p>
            ) : selected !== null && pool.length > 0 ? (
              <ul className="grid content-start">
                {pool.map((item) => (
                  <SelectableRow
                    key={item.id}
                    item={item}
                    selected={selected.includes(item.id)}
                    onToggle={() =>
                      setSelection(
                        selected.includes(item.id)
                          ? selected.filter((id) => id !== item.id)
                          : [...selected, item.id],
                      )
                    }
                  />
                ))}
              </ul>
            ) : detail.kind === "kanban" ? (
              <KanbanBoard
                listId={detail.id}
                items={detail.items}
                onEdit={(itemId) => setEditing({ itemId })}
              />
            ) : shown.length === 0 ? (
              <p className="py-4 text-muted-foreground">{t("list.allHidden")}</p>
            ) : (
              <ul className="grid content-start">
                {shown.map((item) => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    hideCheckbox={detail.hideCheckboxes}
                    onEdit={() => setEditing({ itemId: item.id })}
                  />
                ))}
              </ul>
            )}
            {showTotal ? (
              <p className="flex items-baseline justify-between border-t pt-3 font-heading text-xl font-semibold">
                <span>{t("try.total")}</span>
                <RollingNumber value={total} text={number(total)} className="text-primary" />
              </p>
            ) : null}
            <AddItemForm
              listId={detail.id}
              listKind={detail.kind}
              onDetails={() => setEditing({})}
            />
            <ItemEditor list={detail} editing={editing} onClose={() => setEditing(null)} />
            {itemFailure ? (
              <p role="alert" className="text-sm text-destructive">
                {t(saveFailure(itemFailure))}
              </p>
            ) : null}
          </section>
        </CardContent>
      </Card>
    </AppPage>
  );
}
