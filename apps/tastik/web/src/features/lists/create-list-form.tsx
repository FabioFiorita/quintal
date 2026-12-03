import { useCreateList, useNewId } from "@tastik/client";
import { createListSchema, invalidNameCode, listKinds, type ListKind } from "@tastik/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useIntegrations } from "../../integrations/index.tsx";
import { useLanguage } from "../../language.tsx";
import { Button } from "../../ui/button.tsx";
import { SegmentedControl } from "../../ui/segmented-control.tsx";
import { TextInput } from "../../ui/text-input.tsx";
import { saveFailure } from "../saving.ts";

export function CreateListForm() {
  const { t } = useLanguage();
  const { analytics } = useIntegrations();
  const navigate = useNavigate();
  const creation = useCreateList();
  const newId = useNewId();
  const [name, setName] = useState("");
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
    <form
      noValidate
      onSubmit={submit}
      aria-labelledby="new-list"
      className="grid gap-3 rounded-card bg-card p-5 ring-1 ring-hairline"
    >
      <h2 id="new-list" className="text-[20px] font-bold tracking-[-0.01em]">
        {t("lists.new")}
      </h2>
      <TextInput
        value={name}
        onChange={(value) => {
          setName(value);
          setInvalid(false);
        }}
        label={t("lists.name")}
        placeholder={t("lists.namePlaceholder")}
        invalid={invalid}
        description={invalid ? t("lists.invalidName") : undefined}
      />
      {invalid ? (
        <p role="alert" className="text-[15px] text-accent">
          {t("lists.invalidName")}
        </p>
      ) : null}
      <SegmentedControl
        label={t("try.kinds")}
        value={kind}
        options={listKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
        onValueChange={setKind}
      />
      {creation.isError ? (
        <p role="alert" className="text-[15px] text-accent">
          {t(saveFailure(creation.error))}
        </p>
      ) : null}
      <div>
        <Button tone="solid" type="submit" disabled={creation.isPending}>
          {t("lists.create")}
        </Button>
      </div>
    </form>
  );
}
