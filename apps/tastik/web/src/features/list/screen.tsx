import {
  attachmentBadge,
  TastikApiError,
  listTotal,
  taggedWith,
  tagSections,
  visibleItems,
  useIsOffline,
  useItemChangeFailure,
  useList,
  useSession,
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
import { MenuSelect } from "../../ui/menu-select.tsx";
import { RollingNumber } from "../../ui/rolling-number.tsx";
import { AddItemForm } from "./add-item-form.tsx";
import { ItemEditor, type Editing } from "./item-editor.tsx";
import { ItemRow } from "./item-row.tsx";
import { KanbanBoard } from "./kanban-board.tsx";
import { ListActions } from "./list-actions.tsx";
import { ListTitle } from "./list-title.tsx";
import { ListView } from "./list-view.tsx";
import { ManualRows } from "./manual-rows.tsx";
import { addedByName } from "../sharing/added-by.tsx";
import { SelectableRow, SelectionBar } from "./selection.tsx";

const route = getRouteApi("/_signedIn/lists/$listId");
const allItems = "all";

export function ListScreen() {
  const { t, locale } = useLanguage();
  const offline = useIsOffline();
  const { listId } = route.useParams();
  const { item: foundItem } = route.useSearch();
  const navigate = route.useNavigate();
  const list = useList(listId);
  const me = useSession().data?.account.id;
  const itemFailure = useItemChangeFailure(listId);
  const listFailure = useListChangeFailure(listId);
  const number = numbers(locale);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [selection, setSelection] = useState<string[] | null>(null);
  const [filterId, setFilterId] = useState<string>();
  const back = (
    <Link to="/" className={buttonVariants({ variant: "ghost", className: "-ml-3 w-fit" })}>
      <span aria-hidden="true">←</span> {t("list.back")}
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
            <AlertDescription>{t(offline ? "offline.notSaved" : "list.loading")}</AlertDescription>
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
  const showTotal = detail.showTotal && detail.items.some((item) => item.kind === "calculator");
  const filter = detail.tags.some((tag) => tag.id === filterId) ? filterId : undefined;
  const pool = taggedWith(
    detail.kind === "kanban" ? detail.items : visibleItems(detail.items, detail.preferences),
    filter,
  );
  const sections = tagSections(pool, detail.tags);
  const grouped = sections.some((section) => section.tag !== null);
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
            {detail.itemCount === 0 ? null : (
              <div className="flex min-h-8 items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground" aria-live="polite">
                  {t("try.progress", {
                    done: number(detail.doneCount),
                    total: number(detail.itemCount),
                  })}
                </p>
                {detail.items.length === 0 || selected !== null ? null : (
                  <ListActions list={detail} onSelect={() => setSelection([])} />
                )}
              </div>
            )}
            {selected !== null ? (
              <SelectionBar
                list={detail}
                pool={pool}
                selected={selected}
                onSelectedChange={setSelection}
                onFinish={() => setSelection(null)}
              />
            ) : detail.items.length === 0 ||
              (detail.kind === "kanban" && detail.tags.length === 0) ? null : (
              <div className="flex flex-wrap items-center gap-2">
                {detail.kind === "kanban" ? null : <ListView list={detail} />}
                {detail.tags.length === 0 ? null : (
                  <MenuSelect
                    label={t("tags.filter")}
                    value={filter ?? allItems}
                    options={[
                      { value: allItems, label: t("tags.all") },
                      ...detail.tags.map((tag) => ({ value: tag.id, label: tag.name })),
                    ]}
                    onValueChange={(value) => setFilterId(value === allItems ? undefined : value)}
                  />
                )}
              </div>
            )}
            {pool.length === 0 ? (
              <p className="py-4 text-muted-foreground">
                {t(
                  detail.items.length === 0
                    ? "list.empty"
                    : filter === undefined
                      ? "list.allHidden"
                      : "tags.noMatches",
                )}
              </p>
            ) : selected !== null ? (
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
                items={pool}
                attachments={detail.attachments}
                onEdit={(itemId) => setEditing({ itemId })}
              />
            ) : (
              <div className="grid gap-4">
                {sections.map((section) => (
                  <section
                    key={section.tag?.id ?? "untagged"}
                    aria-label={grouped ? (section.tag?.name ?? t("tags.none")) : undefined}
                    className="grid gap-1"
                  >
                    {grouped ? (
                      <h2 className="text-sm font-medium text-muted-foreground">
                        {section.tag?.name ?? t("tags.none")}
                      </h2>
                    ) : null}
                    {detail.preferences.itemSort.by === "manual" ? (
                      <ManualRows
                        list={detail}
                        me={me}
                        items={section.items}
                        onEdit={(itemId) => setEditing({ itemId })}
                      />
                    ) : (
                      <ul className="grid content-start">
                        {section.items.map((item) => (
                          <ItemRow
                            key={item.id}
                            item={item}
                            attachments={attachmentBadge(detail.attachments, item.id)}
                            addedBy={addedByName(detail, item, me)}
                            hideCheckbox={detail.hideCheckboxes}
                            onEdit={() => setEditing({ itemId: item.id })}
                          />
                        ))}
                      </ul>
                    )}
                  </section>
                ))}
              </div>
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
              tagId={filter}
              onDetails={() => setEditing({ tagId: filter })}
            />
            <ItemEditor
              list={detail}
              me={me}
              editing={editing ?? (foundItem === undefined ? null : { itemId: foundItem })}
              onClose={() => {
                setEditing(null);
                if (foundItem !== undefined) void navigate({ search: {}, replace: true });
              }}
            />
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
