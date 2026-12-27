import { newListFrom, useCreateList, useListChat, useNewId } from "@tastik/client";
import type { ListKind } from "@tastik/contracts";
import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  ActionScreen,
  Choice,
  MainAction,
  useDiscardChanges,
  useLanguage,
  useSaveForm,
} from "../../ui/index.ts";
import { useAiFeatures } from "../ai/consent.ts";
import { ListFields, useListFields } from "../lists/list-fields.tsx";
import { changeProblem } from "../lists/problems.ts";
import { ListChat, useListMessage } from "./list-chat.tsx";

const ways = ["describe", "name"] as const;
type Way = (typeof ways)[number];
type OnCreated = (list: { id: string; kind: ListKind }) => void;

export function NewListScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const { analytics } = useIntegrations();
  const fields = useListFields();
  const aiFeatures = useAiFeatures() && fields.canCustomize;
  const [way, setWay] = useState<Way>("describe");
  const createList = useCreateList();
  const chat = useListChat();
  const message = useListMessage();
  const typed = [fields.draft.name, message.text].some((text) => text.trim() !== "");
  const allowLeaving = useDiscardChanges(
    (typed || chat.bubbles.length > 0) && !createList.isPending && !chat.creating,
  );

  const onCreated =
    (created_via: "manual" | "describe"): OnCreated =>
    (list) => {
      allowLeaving();
      analytics.record("list_created", { kind: list.kind, created_via });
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
    <ListChat
      chat={chat}
      message={message}
      wayChoice={wayChoice}
      onNameIt={() => setWay("name")}
      onCreated={onCreated("describe")}
    />
  ) : (
    <NameList
      createList={createList}
      fields={fields}
      wayChoice={wayChoice}
      onCreated={onCreated("manual")}
    />
  );
}

function NameList({
  createList,
  fields,
  wayChoice,
  onCreated,
}: {
  createList: ReturnType<typeof useCreateList>;
  fields: ReturnType<typeof useListFields>;
  wayChoice: ReactNode;
  onCreated: OnCreated;
}) {
  const { t } = useLanguage();
  const newId = useNewId();
  const form = useSaveForm({
    problemText: (error) => changeProblem(t, error, "app.unexpectedError"),
  });

  function create() {
    if (createList.isPending) return;
    const list = fields.checked(newListFrom(fields.draft));
    if (!list) return form.invalid();
    form.save(createList, { id: newId(), ...list }, onCreated);
  }

  return (
    <ActionScreen failedSaves={form.failedSaves}>
      {wayChoice}
      <ListFields
        fields={fields}
        nameProblem={form.problem}
        namePlaceholder={t("lists.namePlaceholder")}
        kindNote={t(`lists.kindHint.${fields.draft.kind}`)}
      />
      <MainAction label={t("listForm.create")} onPress={create} loading={createList.isPending} />
    </ActionScreen>
  );
}
