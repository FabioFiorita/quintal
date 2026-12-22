import {
  useCreatePerson,
  useDeletePerson,
  useNewId,
  usePeople,
  useUpdatePerson,
} from "@capshug/client";
import { limits, type Person } from "@capshug/contracts";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  ActionScreen,
  Button,
  ErrorState,
  LinkRow,
  Loading,
  MainAction,
  Rows,
  Sheet,
  SheetOption,
  Text,
  TextField,
  useLanguage,
} from "../../ui/index.ts";
import { loadProblem, problemMessage } from "../medicines/problems.ts";
import { useTrackingAccess } from "../paywall/gate.ts";
import { useChosenPerson } from "./chosen.tsx";
import { cityOf, timeZoneChoices } from "./time-zones.ts";

function useNameField(started: string) {
  const { t } = useLanguage();
  const [name, setName] = useState(started);
  const [problem, setProblem] = useState<string>();

  function read() {
    const typed = name.trim().replace(/\s+/g, " ");
    const found =
      typed === ""
        ? t("people.nameMissing")
        : typed.length > limits.personNameLength
          ? t("medicineForm.tooLong", { max: limits.personNameLength })
          : undefined;
    setProblem(found);
    return found === undefined ? typed : null;
  }

  const field = (
    <TextField
      label={t("people.name")}
      value={name}
      onChange={(value) => {
        setName(value);
        setProblem(undefined);
      }}
      error={problem}
    />
  );
  return { read, field };
}

export function NewPersonScreen() {
  const { t } = useLanguage();
  const { haptics } = useIntegrations();
  const router = useRouter();
  const newId = useNewId();
  const create = useCreatePerson();
  const { choose } = useChosenPerson();
  const { track } = useTrackingAccess();
  const [id] = useState(newId);
  const { read, field } = useNameField("");
  const [problem, setProblem] = useState<string>();

  function save() {
    setProblem(undefined);
    const name = read();
    if (name === null) return;
    create.mutate(
      { id, name },
      {
        onSuccess: () => {
          haptics.tap("success");
          choose(id);
          router.back();
        },
        onError: (error) => setProblem(problemMessage(t, error)),
      },
    );
  }

  return (
    <ActionScreen>
      {field}
      <Text variant="quiet">{t("people.consent")}</Text>
      <MainAction
        label={t("people.save")}
        loading={create.isPending}
        problem={problem}
        onPress={track(save)}
      />
    </ActionScreen>
  );
}

export function PersonScreen({ personId }: { personId: string }) {
  const { t } = useLanguage();
  const people = usePeople();
  const [opened, setOpened] = useState<Person>();
  const person = people.data?.find(({ id, isSelf }) => id === personId && !isSelf);
  if (opened === undefined && person !== undefined) setOpened(person);
  if (opened !== undefined) return <PersonForm person={opened} />;
  if (people.isPending) return <Loading label={t("people.title")} />;
  return (
    <ErrorState
      title={people.error ? loadProblem(t, people.error) : t("people.gone")}
      retryLabel={t("app.retry")}
      onRetry={() => void people.refetch()}
    />
  );
}

function PersonForm({ person }: { person: Person }) {
  const { t, locale } = useLanguage();
  const { haptics } = useIntegrations();
  const router = useRouter();
  const update = useUpdatePerson();
  const remove = useDeletePerson();
  const { track } = useTrackingAccess();
  const { read, field } = useNameField(person.name);
  const [timeZone, setTimeZone] = useState(person.timeZone);
  const [choosing, setChoosing] = useState(false);
  const [problem, setProblem] = useState<string>();
  const phone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  const failed = (error: unknown) => setProblem(problemMessage(t, error));

  function save() {
    setProblem(undefined);
    const name = read();
    if (name === null) return;
    const changes = {
      ...(name === person.name ? {} : { name }),
      ...(timeZone === person.timeZone ? {} : { timeZone }),
    };
    if (Object.keys(changes).length === 0) {
      router.back();
      return;
    }
    update.mutate(
      { personId: person.id, changes },
      {
        onSuccess: () => {
          haptics.tap("success");
          router.back();
        },
        onError: failed,
      },
    );
  }

  function confirmDelete() {
    setProblem(undefined);
    Alert.alert(
      t("medicines.deleteConfirm", { name: person.name }),
      t("people.deleteDetail", { name: person.name }),
      [
        { text: t("medicines.cancel"), style: "cancel" },
        {
          text: t("medicines.delete"),
          style: "destructive",
          onPress: () =>
            remove.mutate(person.id, {
              onSuccess: () => {
                haptics.tap("tick");
                router.back();
              },
              onError: failed,
            }),
        },
      ],
    );
  }

  return (
    <ActionScreen>
      <Stack.Screen options={{ title: person.name }} />
      {field}
      <Rows>
        <LinkRow
          label={t("people.timeZone")}
          value={cityOf(timeZone, locale)}
          onPress={() => setChoosing(true)}
        />
      </Rows>
      <Text variant="quiet">{t("people.timeZoneDetail")}</Text>
      <MainAction
        label={t("people.save")}
        disabled={remove.isPending}
        loading={update.isPending}
        problem={problem}
        onPress={track(save)}
      />
      <Button
        kind="danger"
        label={t("people.delete")}
        disabled={update.isPending}
        loading={remove.isPending}
        onPress={track(confirmDelete)}
      />
      <Sheet
        open={choosing}
        title={t("people.timeZone")}
        closeLabel={t("medicines.close")}
        onClose={() => setChoosing(false)}
      >
        {timeZoneChoices([person.timeZone, phone], locale).map((choice) => (
          <SheetOption
            key={choice.timeZone}
            label={choice.city}
            selected={choice.timeZone === timeZone}
            onPress={() => {
              haptics.tap("select");
              setTimeZone(choice.timeZone);
              setChoosing(false);
            }}
          />
        ))}
      </Sheet>
    </ActionScreen>
  );
}
