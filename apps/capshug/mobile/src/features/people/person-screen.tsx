import {
  useCreatePerson,
  useDeletePerson,
  useNewId,
  usePeople,
  useUpdatePerson,
} from "@capshug/client";
import { type Person, personNameProblem } from "@capshug/contracts";
import { spaced } from "@quintal/api/contracts/rules";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  ActionScreen,
  Button,
  LinkRow,
  NotLoaded,
  MainAction,
  Rows,
  Sheet,
  SheetOption,
  Text,
  TextField,
  useLanguage,
  useSaveForm,
  useAskFirst,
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
    const found = personNameProblem(name);
    if (found === null) return spaced(name);
    setProblem(
      found.kind === "tooLong"
        ? t("medicineForm.tooLong", { max: found.max })
        : t("people.nameMissing"),
    );
    return null;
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
  const form = useSaveForm({ problemText: (error) => problemMessage(t, error) });

  function save() {
    const name = read();
    if (name === null) return form.invalid();
    form.save(create, { id, name }, () => {
      haptics.tap("success");
      choose(id);
      router.back();
    });
  }

  return (
    <ActionScreen>
      {field}
      <Text variant="quiet">{t("people.consent")}</Text>
      <MainAction
        label={t("people.save")}
        loading={create.isPending}
        problem={form.problem}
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
  return (
    <NotLoaded
      loads={[people]}
      label={t("people.title")}
      notSaved={t("medicines.notSaved")}
      problem={(error) => (error ? loadProblem(t, error) : t("people.gone"))}
    />
  );
}

function PersonForm({ person }: { person: Person }) {
  const { t, locale } = useLanguage();
  const askFirst = useAskFirst();
  const { haptics } = useIntegrations();
  const router = useRouter();
  const update = useUpdatePerson();
  const remove = useDeletePerson();
  const { track } = useTrackingAccess();
  const { read, field } = useNameField(person.name);
  const [timeZone, setTimeZone] = useState(person.timeZone);
  const [choosing, setChoosing] = useState(false);
  const form = useSaveForm({ problemText: (error) => problemMessage(t, error) });
  const phone = new Intl.DateTimeFormat().resolvedOptions().timeZone;

  function save() {
    const name = read();
    if (name === null) return form.invalid();
    const changes = {
      ...(name === person.name ? {} : { name }),
      ...(timeZone === person.timeZone ? {} : { timeZone }),
    };
    if (Object.keys(changes).length === 0) {
      router.back();
      return;
    }
    form.save(update, { personId: person.id, changes }, () => {
      haptics.tap("success");
      router.back();
    });
  }

  function confirmDelete() {
    askFirst(
      t("medicines.deleteConfirm", { name: person.name }),
      t("people.deleteDetail", { name: person.name }),
      {
        label: t("medicines.delete"),
        danger: true,
        onPress: () =>
          form.save(remove, person.id, () => {
            haptics.tap("tick");
            router.back();
          }),
      },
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
        problem={form.problem}
        onPress={track(save)}
      />
      <Button
        kind="danger"
        label={t("people.delete")}
        disabled={update.isPending}
        loading={remove.isPending}
        onPress={track(confirmDelete)}
      />
      <Sheet open={choosing} title={t("people.timeZone")} onClose={() => setChoosing(false)}>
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
