import { useCreateList, useNewId } from "@tastik/client";
import { createListSchema, invalidNameCode, listKinds, type ListKind } from "@tastik/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useRef, useState, type FormEvent } from "react";
import { useIntegrations } from "../../integrations/index.tsx";
import { useLanguage } from "../../language.tsx";
import { RadioChoice } from "../../ui/radio-choice.tsx";
import { useShortcut } from "../../ui/shortcuts.ts";
import { Button } from "../../ui/shadcn/button.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/shadcn/card.tsx";
import { Input } from "../../ui/shadcn/input.tsx";
import { saveFailure } from "../saving.ts";

export function CreateListForm() {
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const navigate = useNavigate();
  const creation = useCreateList();
  const newId = useNewId();
  const [name, setName] = useState("");
  const field = useRef<HTMLInputElement>(null);
  useShortcut("n", () => field.current?.focus());
  const [kind, setKind] = useState<ListKind>("simple");
  const [invalid, setInvalid] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creation.isPending) return;
    const parsed = createListSchema.safeParse({ id: newId(), name, kind });
    if (!parsed.success) {
      setInvalid(parsed.error.issues.some((issue) => issue.message === invalidNameCode));
      return;
    }
    setInvalid(false);
    creation.mutate(parsed.data, {
      onSuccess: (list) => {
        analytics.listCreated(list.kind);
        setName("");
        void navigate({ to: "/lists/$listId", params: { listId: list.id } });
      },
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2 id="new-list">{t("lists.new")}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={submit} aria-labelledby="new-list" className="grid gap-4">
          <Input
            ref={field}
            aria-keyshortcuts="N"
            value={name}
            onChange={(event) => {
              setName(event.currentTarget.value);
              setInvalid(false);
            }}
            aria-label={t("lists.name")}
            placeholder={t("lists.namePlaceholder")}
            aria-invalid={invalid || undefined}
            aria-description={invalid ? t("lists.invalidName") : undefined}
            autoComplete="off"
          />
          {invalid ? (
            <p role="alert" className="text-sm text-destructive">
              {t("lists.invalidName")}
            </p>
          ) : null}
          <RadioChoice
            label={t("try.kinds")}
            value={kind}
            options={listKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
            onValueChange={setKind}
          />
          {creation.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {t(saveFailure(creation.error))}
            </p>
          ) : null}
          <div>
            <Button size="lg" type="submit" disabled={creation.isPending}>
              {t("lists.create")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
