import { useCreateList, useNewId } from "@tastik/client";
import type { ListKind } from "@tastik/contracts";
import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import { ActionScreen, Choice, MainAction, useLanguage } from "../../ui/index.ts";
import { useDiscardChanges } from "../../ui/discard-changes.ts";
import { useAiFeatures } from "../ai/consent.ts";
import { ListFields, useListFields } from "../lists/list-fields.tsx";
import { changeProblem } from "../lists/problems.ts";
import { ListChat } from "./list-chat.tsx";

const ways = ["describe", "name"] as const;
type Way = (typeof ways)[number];
type OnCreated = (list: { id: string; kind: ListKind }) => void;

function NameList({
  fields,
  wayChoice,
  onCreated,
}: {
  fields: ReturnType<typeof useListFields>;
  wayChoice: ReactNode;
  onCreated: OnCreated;
}) {
  const { t } = useLanguage();
  const createList = useCreateList();
  const newId = useNewId();
  const [problem, setProblem] = useState<string>();
  const allowLeaving = useDiscardChanges(!createList.isPending && fields.name.trim() !== "");

  function create() {
    if (createList.isPending) return;
    const valid = fields.validateName();
    if (!valid) return;
    setProblem(undefined);
    createList.mutate(
      {
        id: newId(),
        name: valid,
        kind: fields.kind,
        icon: fields.icon,
        color: fields.color,
        ...fields.newListSettings,
      },
      {
        onSuccess: (list) => {
          allowLeaving();
          onCreated(list);
        },
        onError: (error) => setProblem(changeProblem(t, error, "app.unexpectedError")),
      },
    );
  }

  return (
    <ActionScreen>
      {wayChoice}
      <ListFields
        fields={fields}
        nameProblem={problem}
        namePlaceholder={t("lists.namePlaceholder")}
        kindNote={t(`lists.kindHint.${fields.kind}`)}
      />
      <MainAction label={t("listForm.create")} onPress={create} loading={createList.isPending} />
    </ActionScreen>
  );
}

export function NewListScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const { analytics } = useIntegrations();
  const fields = useListFields();
  const aiFeatures = useAiFeatures() && !fields.free;
  const [way, setWay] = useState<Way>("describe");

  const onCreated: OnCreated = (list) => {
    analytics.listCreated(list.kind);
    router.dismissTo(`/lists/${list.id}`);
  };

  const wayChoice = aiFeatures ? (
    <Choice
      label={t("lists.new")}
      fill
      value={way}
      onChange={setWay}
      options={ways.map((value) => ({
        value,
        label: t(value === "name" ? "lists.nameIt" : "lists.describeIt"),
      }))}
    />
  ) : null;

  return aiFeatures && way === "describe" ? (
    <ListChat wayChoice={wayChoice} onNameIt={() => setWay("name")} onCreated={onCreated} />
  ) : (
    <NameList fields={fields} wayChoice={wayChoice} onCreated={onCreated} />
  );
}
