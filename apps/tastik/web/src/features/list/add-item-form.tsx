import { useNewId, useQuickAdd } from "@tastik/client";
import { createItemSchema, itemKinds, type ItemKind, type ListKind } from "@tastik/contracts";
import { Input } from "@quintal/ui/shadcn/input";
import { Button, IconButton } from "@quintal/ui/web";
import { useForm, useSelector } from "@tanstack/react-form";
import { useRef, type KeyboardEvent } from "react";
import { useLanguage } from "../../language.tsx";
import { PlusIcon } from "../../ui/icons.ts";
import { MenuSelect } from "../../ui/menu-select.tsx";
import { useShortcut } from "../../ui/shortcuts.ts";
import { useDictationField } from "../dictation/field.tsx";
import { saveFailure } from "../saving.ts";
import { SmartAddButton, useSmartAdding } from "./smart-adding.tsx";
import { useAdditionUndo } from "./undo.tsx";

interface NewItem {
  readonly name: string;
  readonly kind: ItemKind;
}

const blank: NewItem = { name: "", kind: "simple" };

export function AddItemForm({
  listId,
  listKind,
  tagId,
  onDetails,
}: {
  listId: string;
  listKind: ListKind;
  tagId: string | undefined;
  onDetails: (name: string, onOpened: () => void) => void;
}) {
  const { t } = useLanguage();
  const undo = useAdditionUndo(listId);
  const creation = useQuickAdd(listId, (item) => (item ? undo.added([item]) : undo.dismiss()));
  const smartAdd = useSmartAdding(listId, tagId, undo.added);
  const newId = useNewId();
  const field = useRef<HTMLInputElement>(null);
  useShortcut("n", () => field.current?.focus());
  const form = useForm({
    defaultValues: blank,
    onSubmit: ({ value }) => (smartAdd.on ? addSmartly(value.name) : add(value)),
  });
  const name = useSelector(form.store, (state) => state.values.name);
  const setName = (next: string) => form.setFieldValue("name", next);
  const dictation = useDictationField({
    text: name,
    onText: setName,
    onStart: () => {
      smartAdd.forget();
      field.current?.focus();
    },
    disabled: smartAdd.isPending,
  });

  function add({ name, kind }: NewItem) {
    const parsed = createItemSchema.safeParse({
      id: newId(),
      name,
      tagId,
      ...(listKind === "multi" ? { kind } : {}),
    });
    if (!parsed.success) return;
    dictation.cancel();
    dictation.dismiss();
    setName("");
    creation.mutate({ listId, item: parsed.data });
  }

  function addSmartly(note: string) {
    if (smartAdd.send(note, () => setName(""))) dictation.cancel();
  }

  function write(text: string) {
    setName(text);
    dictation.dismiss();
    smartAdd.forgetProblem();
  }

  function pressKey(event: KeyboardEvent) {
    if (event.key === "Enter" && event.shiftKey) {
      event.preventDefault();
      dictation.cancel();
      onDetails(name.trim(), () => setName(""));
    }
    if (event.key === "Escape" && dictation.listening) {
      event.preventDefault();
      dictation.undo();
    }
  }

  const problem = smartAdd.problem ?? dictation.problem;
  const optionalButtons = [dictation.mic, smartAdd.offered].filter(Boolean).length;
  const room = optionalButtons === 2 ? "pr-26" : optionalButtons === 1 ? "pr-18" : "pr-10";

  return (
    <>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!smartAdd.isPending) void form.handleSubmit();
        }}
        className="grid gap-2 px-4 pt-3 pb-2"
      >
        <div className="flex flex-wrap items-center gap-2">
          {listKind === "multi" ? (
            <form.Field name="kind">
              {(choice) => (
                <MenuSelect
                  label={t("list.itemKind")}
                  value={choice.state.value}
                  options={itemKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
                  onValueChange={choice.handleChange}
                />
              )}
            </form.Field>
          ) : null}
          <div className="relative min-w-56 flex-1">
            <Input
              ref={field}
              aria-keyshortcuts="N Shift+Enter"
              className={`h-10 rounded-md border-transparent bg-muted/60 pl-3 shadow-none focus-visible:border-ring focus-visible:bg-background dark:bg-muted/40 ${room}`}
              name="name"
              value={name}
              readOnly={smartAdd.isPending}
              onChange={(event) => write(event.currentTarget.value)}
              onKeyDown={pressKey}
              placeholder={dictation.placeholder(
                t(smartAdd.on ? "smartAdd.placeholder" : "try.addPlaceholder"),
              )}
              aria-label={t("try.newItem")}
              title={t("list.addHint")}
              autoComplete="off"
            />
            <div className="absolute top-1/2 right-1 flex -translate-y-1/2 items-center">
              {dictation.mic}
              <SmartAddButton
                smartAdd={smartAdd}
                disabled={smartAdd.isPending}
                onToggled={() => field.current?.focus()}
              />
              <IconButton
                type="submit"
                className={
                  name.trim() === ""
                    ? "text-muted-foreground hover:text-foreground"
                    : "text-foreground"
                }
                loading={smartAdd.isPending}
                label={t("try.add")}
                tooltip={t("list.addShortcut")}
              >
                <PlusIcon aria-hidden="true" />
              </IconButton>
            </div>
          </div>
        </div>
        {problem ? (
          <p role="alert" className="text-sm text-destructive">
            {problem}
          </p>
        ) : null}
        {smartAdd.notice && !problem ? (
          <p role="status" className="text-sm text-muted-foreground">
            {smartAdd.notice}
          </p>
        ) : null}
      </form>
      <FailedAddition creation={creation} />
      {smartAdd.question}
    </>
  );
}

function FailedAddition({ creation }: { creation: ReturnType<typeof useQuickAdd> }) {
  const { t } = useLanguage();
  const { failed } = creation;
  if (!failed) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 px-4 pb-2 text-sm">
      <div className="min-w-0 flex-1 basis-48">
        <p className="truncate">{failed.variables.item.name}</p>
        <p role="alert" className="text-destructive">
          {t(saveFailure(failed.error))}
        </p>
      </div>
      <Button size="sm" onClick={creation.retry}>
        {t("app.retry")}
      </Button>
      <Button size="sm" variant="ghost" onClick={creation.dismiss}>
        {t("app.close")}
      </Button>
    </div>
  );
}
