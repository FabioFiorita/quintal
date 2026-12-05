import { searchable, useSearch } from "@tastik/client";
import type { SearchResult } from "@tastik/contracts";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { ListBadge } from "../../ui/list-badge.tsx";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../ui/dialog.tsx";
import { Input } from "@quintal/ui/shadcn/input";

function keyOf(result: SearchResult) {
  if (result.match === "item") return `item-${result.item.id}`;
  if (result.match === "tag") return `tag-${result.tag.id}`;
  return `list-${result.list.id}`;
}

export function SearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useLanguage();
  const [text, setText] = useState("");
  const search = useSearch(text);
  const ready = searchable(text);
  const found = search.data;
  const setOpen = onOpenChange;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setText("");
      }}
    >
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto overscroll-contain"
        closeLabel={t("app.close")}
      >
        <DialogHeader>
          <DialogTitle>{t("search.title")}</DialogTitle>
        </DialogHeader>
        <Input
          type="search"
          value={text}
          onChange={(event) => setText(event.currentTarget.value)}
          aria-label={t("search.label")}
          placeholder={t("search.label")}
          autoComplete="off"
        />
        <div aria-live="polite" className="grid gap-2">
          {!ready ? (
            <p className="text-sm text-muted-foreground">{t("search.short")}</p>
          ) : search.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {t("search.failure")}
            </p>
          ) : found === undefined ? (
            <p className="text-sm text-muted-foreground">{t("search.searching")}</p>
          ) : found.results.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("search.none", { text: text.trim() })}
            </p>
          ) : (
            <>
              <ul className="grid">
                {found.results.map((result) => (
                  <li key={keyOf(result)} className="border-b last:border-b-0">
                    <Link
                      to="/lists/$listId"
                      params={{ listId: result.list.id }}
                      search={result.match === "item" ? { item: result.item.id } : {}}
                      onClick={() => setOpen(false)}
                      className="flex min-h-12 items-center gap-3 rounded-sm px-2 py-2 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <ListBadge glyph={result.list.icon} tone={result.list.color} />
                      <span className="grid min-w-0">
                        <span className="truncate">
                          {result.match === "item"
                            ? result.item.name
                            : result.match === "tag"
                              ? result.tag.name
                              : result.list.name}
                        </span>
                        <span className="truncate text-sm text-muted-foreground">
                          {result.match === "item"
                            ? result.list.name
                            : result.match === "tag"
                              ? t("search.tagIn", { list: result.list.name })
                              : t("search.list")}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              {found.more ? (
                <p className="text-sm text-muted-foreground">{t("search.more")}</p>
              ) : null}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
