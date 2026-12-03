import { useLists } from "@tastik/client";
import { numbers } from "@tastik/i18n";
import { Link } from "@tanstack/react-router";
import { ChevronRightIcon } from "../../ui/icons.ts";
import { useLanguage } from "../../language.tsx";
import { loadFailure } from "../saving.ts";
import { Alert, AlertAction, AlertDescription } from "../../ui/shadcn/alert.tsx";
import { Button } from "../../ui/shadcn/button.tsx";
import { Empty, EmptyDescription } from "../../ui/shadcn/empty.tsx";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "../../ui/shadcn/item.tsx";
import { AppPage } from "../../app-page.tsx";
import { CreateListForm } from "./create-list-form.tsx";

export function ListsScreen() {
  const { t, locale } = useLanguage();
  const lists = useLists();
  const number = numbers(locale);

  return (
    <AppPage title={t("lists.title")}>
      <section aria-labelledby="your-lists" className="grid gap-2">
        <h2 id="your-lists" hidden>
          {t("lists.title")}
        </h2>
        {lists.isPending ? (
          <Alert role="status">
            <AlertDescription>{t("lists.loading")}</AlertDescription>
          </Alert>
        ) : lists.data === undefined ? (
          <Alert variant="destructive">
            <AlertDescription>{t(loadFailure(lists.error, "lists.loadFailure"))}</AlertDescription>
            <AlertAction>
              <Button size="sm" type="button" onClick={() => void lists.refetch()}>
                {t("app.retry")}
              </Button>
            </AlertAction>
          </Alert>
        ) : lists.data.length === 0 ? (
          <Empty role="status" className="border">
            <EmptyDescription>{t("lists.empty")}</EmptyDescription>
          </Empty>
        ) : (
          <ul className="grid gap-2">
            {lists.data.map((list) => (
              <li key={list.id} className="animate-arrive">
                <Item
                  variant="outline"
                  render={<Link to="/lists/$listId" params={{ listId: list.id }} />}
                >
                  <ItemContent>
                    <ItemTitle className="text-base">{list.name}</ItemTitle>
                    <ItemDescription>
                      {t(`try.kind.${list.kind}`)} ·{" "}
                      {t("try.progress", {
                        done: number(list.doneCount),
                        total: number(list.itemCount),
                      })}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <ChevronRightIcon aria-hidden="true" className="size-4" />
                  </ItemActions>
                </Item>
              </li>
            ))}
          </ul>
        )}
      </section>
      <CreateListForm />
    </AppPage>
  );
}
