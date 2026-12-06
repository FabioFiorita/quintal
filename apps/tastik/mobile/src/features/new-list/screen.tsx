import { useCreateList, useDescribeList, useNewId } from "@tastik/client";
import {
  describeListSchema,
  listKinds,
  newListDefaults,
  type ListColor,
  type ListIcon,
  type ListKind,
} from "@tastik/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import { Button, Choice, FormScreen, Text, TextField, useLanguage } from "../../ui/index.ts";
import { useAiConsent, useAiFeatures } from "../ai/consent.ts";
import { ListMarkFields } from "../lists/mark-fields.tsx";
import { aiProblemMessage, changeProblem, validName } from "../lists/problems.ts";

const ways = ["name", "describe"] as const;
type Way = (typeof ways)[number];

export function NewListScreen() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const { analytics } = useIntegrations();
  const createList = useCreateList();
  const describeList = useDescribeList();
  const newId = useNewId();
  const aiFeatures = useAiFeatures();
  const afterConsent = useAiConsent();
  const [chosenWay, setWay] = useState<Way>("name");
  const way: Way = aiFeatures ? chosenWay : "name";
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [kind, setKind] = useState<ListKind>("simple");
  const [icon, setIcon] = useState<ListIcon>(newListDefaults.icon);
  const [color, setColor] = useState<ListColor>(newListDefaults.color);
  const [problem, setProblem] = useState<string>();
  const pending = createList.isPending || describeList.isPending;

  function open(list: { id: string; kind: ListKind }) {
    analytics.listCreated(list.kind);
    router.replace(`/lists/${list.id}`);
  }

  function create() {
    if (pending) return;
    if (way === "describe") {
      const parsed = describeListSchema.safeParse({ id: newId(), description });
      if (!parsed.success) return;
      setProblem(undefined);
      void afterConsent(() =>
        describeList.mutate(parsed.data, {
          onSuccess: open,
          onError: (error) =>
            setProblem(aiProblemMessage(t, locale, error, "lists.describeFailed")),
        }),
      );
      return;
    }
    const valid = validName(name);
    if (!valid) {
      setProblem(t("lists.invalidName"));
      return;
    }
    setProblem(undefined);
    createList.mutate(
      { id: newId(), name: valid, kind, icon, color },
      {
        onSuccess: open,
        onError: (error) => setProblem(changeProblem(t, error, "app.unexpectedError")),
      },
    );
  }

  return (
    <FormScreen>
      {aiFeatures ? (
        <Choice
          label={t("lists.new")}
          fill
          value={way}
          onChange={(next) => {
            setWay(next);
            setProblem(undefined);
          }}
          options={ways.map((value) => ({
            value,
            label: t(value === "name" ? "lists.nameIt" : "lists.describeIt"),
          }))}
        />
      ) : null}
      {way === "describe" ? (
        <TextField
          label={t("lists.description")}
          value={description}
          onChange={(next) => {
            setDescription(next);
            setProblem(undefined);
          }}
          placeholder={t("lists.descriptionPlaceholder")}
          onSubmit={create}
          error={problem}
          autoFocus
        />
      ) : (
        <>
          <TextField
            label={t("lists.name")}
            value={name}
            onChange={setName}
            placeholder={t("lists.namePlaceholder")}
            onSubmit={create}
            error={problem}
            autoFocus
          />
          <Text variant="label">{t("try.kinds")}</Text>
          <Choice
            label={t("try.kinds")}
            value={kind}
            onChange={setKind}
            options={listKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
          />
          <Text variant="quiet">{t(`lists.kindHint.${kind}`)}</Text>
          <ListMarkFields
            icon={icon}
            color={color}
            onIconChange={setIcon}
            onColorChange={setColor}
          />
        </>
      )}
      <Button label={t("listForm.create")} onPress={create} disabled={pending} />
    </FormScreen>
  );
}
