import { useCreateList, useDescribeList, useNewId } from "@tastik/client";
import { describeListSchema, type ListKind } from "@tastik/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  ActionScreen,
  Choice,
  MainAction,
  SentenceBeingRead,
  TextField,
  useLanguage,
  WaitingPanel,
} from "../../ui/index.ts";
import { useAiConsent, useAiFeatures } from "../ai/consent.ts";
import { useDictationField } from "../dictation/field.tsx";
import { ListFields, useListFields } from "../lists/list-fields.tsx";
import { aiProblemMessage, changeProblem } from "../lists/problems.ts";

const ways = ["describe", "name"] as const;
type Way = (typeof ways)[number];
const expectedDescription = 5000;

export function NewListScreen() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const { analytics } = useIntegrations();
  const createList = useCreateList();
  const describeList = useDescribeList();
  const newId = useNewId();
  const fields = useListFields();
  const aiFeatures = useAiFeatures() && !fields.free;
  const afterConsent = useAiConsent();
  const [chosenWay, setWay] = useState<Way>("describe");
  const way: Way = aiFeatures ? chosenWay : "name";
  const [description, setDescription] = useState("");
  const [problem, setProblem] = useState<string>();
  const pending = createList.isPending || describeList.isPending;
  const dictation = useDictationField({
    text: description,
    onText: setDescription,
    onStart: () => setProblem(undefined),
    disabled: pending,
  });

  function open(list: { id: string; kind: ListKind }) {
    analytics.listCreated(list.kind);
    router.dismissTo(`/lists/${list.id}`);
  }

  function create() {
    if (pending) return;
    if (way === "describe") {
      const parsed = describeListSchema.safeParse({ id: newId(), description });
      if (!parsed.success) return;
      dictation.cancel();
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
        onSuccess: open,
        onError: (error) => setProblem(changeProblem(t, error, "app.unexpectedError")),
      },
    );
  }

  if (describeList.isPending || describeList.isSuccess) {
    return (
      <ActionScreen>
        <WaitingPanel
          title={t("describing.title")}
          steps={[t("describing.items"), t("describing.look"), t("describing.saving")]}
          expected={expectedDescription}
          done={describeList.isSuccess}
        >
          <SentenceBeingRead text={describeList.variables.description} />
        </WaitingPanel>
      </ActionScreen>
    );
  }

  return (
    <ActionScreen>
      {aiFeatures ? (
        <Choice
          label={t("lists.new")}
          fill
          value={way}
          onChange={(next) => {
            dictation.cancel();
            dictation.dismiss();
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
            dictation.dismiss();
          }}
          placeholder={dictation.placeholder(t("lists.descriptionPlaceholder"))}
          lines="wrap"
          error={problem ?? dictation.problem}
          trailing={dictation.mic}
        />
      ) : (
        <ListFields
          fields={fields}
          nameProblem={problem}
          namePlaceholder={t("lists.namePlaceholder")}
          kindNote={t(`lists.kindHint.${fields.kind}`)}
        />
      )}
      <MainAction label={t("listForm.create")} onPress={create} loading={pending} />
    </ActionScreen>
  );
}
