import { useCreateList, useDescribeList, useNewId } from "@tastik/client";
import {
  createListSchema,
  describeListSchema,
  invalidNameCode,
  listKinds,
  type ListKind,
} from "@tastik/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useRef, useState, type FormEvent } from "react";
import { useIntegrations } from "../../integrations/index.tsx";
import { useLanguage } from "../../language.tsx";
import { BusyLabel } from "../../ui/busy-label.tsx";
import { RadioChoice } from "../../ui/radio-choice.tsx";
import { useShortcut } from "../../ui/shortcuts.ts";
import { Button } from "@quintal/ui/shadcn/button";
import { Card, CardContent, CardHeader, CardTitle } from "@quintal/ui/shadcn/card";
import { Input } from "@quintal/ui/shadcn/input";
import { ToggleGroup, ToggleGroupItem } from "@quintal/ui/shadcn/toggle-group";
import { aiFailure, saveFailure } from "../saving.ts";

const ways = ["name", "describe"] as const;
type Way = (typeof ways)[number];

export function CreateListForm() {
  const { t, locale } = useLanguage();
  const { analytics } = useIntegrations();
  const navigate = useNavigate();
  const creation = useCreateList();
  const description = useDescribeList();
  const newId = useNewId();
  const [way, setWay] = useState<Way>("name");
  const [name, setName] = useState("");
  const [described, setDescribed] = useState("");
  const field = useRef<HTMLInputElement>(null);
  useShortcut("n", () => field.current?.focus());
  const [kind, setKind] = useState<ListKind>("simple");
  const [invalid, setInvalid] = useState(false);
  const pending = creation.isPending || description.isPending;

  function open(list: { id: string; kind: ListKind }) {
    analytics.listCreated(list.kind);
    void navigate({ to: "/lists/$listId", params: { listId: list.id } });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (way === "describe") {
      const parsed = describeListSchema.safeParse({ id: newId(), description: described });
      if (!parsed.success) return;
      description.mutate(parsed.data, {
        onSuccess: (list) => {
          setDescribed("");
          open(list);
        },
      });
      return;
    }
    const parsed = createListSchema.safeParse({ id: newId(), name, kind });
    if (!parsed.success) {
      setInvalid(parsed.error.issues.some((issue) => issue.message === invalidNameCode));
      return;
    }
    setInvalid(false);
    creation.mutate(parsed.data, {
      onSuccess: (list) => {
        setName("");
        open(list);
      },
    });
  }

  const problem =
    way === "describe"
      ? description.isError
        ? aiFailure(t, locale, description.error, "lists.describeFailed")
        : undefined
      : creation.isError
        ? t(saveFailure(creation.error))
        : undefined;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2 id="new-list">{t("lists.new")}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={submit} aria-labelledby="new-list" className="grid gap-4">
          <ToggleGroup
            aria-label={t("lists.new")}
            value={[way]}
            deselectable={false}
            variant="outline"
            className="w-full sm:w-fit"
            onValueChange={(next) => {
              const chosen = ways.find((option) => option === next[0]);
              if (chosen) setWay(chosen);
            }}
          >
            {ways.map((option) => (
              <ToggleGroupItem key={option} value={option} className="flex-1 sm:flex-none">
                {t(option === "name" ? "lists.nameIt" : "lists.describeIt")}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {way === "describe" ? (
            <Input
              ref={field}
              aria-keyshortcuts="N"
              value={described}
              readOnly={description.isPending}
              onChange={(event) => {
                setDescribed(event.currentTarget.value);
                if (description.isError) description.reset();
              }}
              aria-label={t("lists.description")}
              placeholder={t("lists.descriptionPlaceholder")}
              autoComplete="off"
            />
          ) : (
            <>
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
            </>
          )}
          {problem === undefined ? null : (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          )}
          <div>
            <Button size="lg" type="submit" disabled={pending} aria-busy={pending || undefined}>
              <BusyLabel busy={description.isPending}>{t("lists.create")}</BusyLabel>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
