import { CapshugOfflineError, useIsOffline, usePeople } from "@capshug/client";
import { View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { Choice, Text, useLanguage } from "../../ui/index.ts";
import { useChosenPerson } from "./chosen.tsx";
import { useNamedMedicines, usePersonShown, type ShownPerson } from "./people.ts";

const everyone = "everyone";

export function PersonTabs({
  people,
  person,
  onChange,
}: {
  people: readonly ShownPerson[];
  person: ShownPerson | undefined;
  onChange: (personId: string) => void;
}) {
  const { t } = useLanguage();
  const { haptics } = useIntegrations();
  if (people.length === 0) return null;
  return (
    <Choice
      scroll
      label={t("people.title")}
      options={people.map(({ id, label }) => ({ value: id, label }))}
      value={person?.id ?? ""}
      onChange={(next) => {
        haptics.tap("select");
        onChange(next);
      }}
    />
  );
}

export function TodayTabs({
  people,
  person,
  due,
  onChange,
}: {
  people: readonly ShownPerson[];
  person: ShownPerson | undefined;
  due: ReadonlySet<string>;
  onChange: (personId: string | null) => void;
}) {
  const { t } = useLanguage();
  const { haptics } = useIntegrations();
  if (people.length === 0) return null;
  return (
    <Choice
      scroll
      label={t("people.title")}
      options={[
        { value: everyone, label: t("people.everyone") },
        ...people.map(({ id, label }) => ({
          value: id,
          label,
          mark:
            person && person.id !== id && due.has(id)
              ? {
                  label: t("people.dueNow"),
                  picture: <View className="size-2 rounded-full bg-accent" />,
                }
              : undefined,
        })),
      ]}
      value={person?.id ?? everyone}
      onChange={(next) => {
        haptics.tap("select");
        onChange(next === everyone ? null : next);
      }}
    />
  );
}

export function PersonChoice({
  people,
  value,
  onChange,
}: {
  people: readonly ShownPerson[];
  value: string;
  onChange: (personId: string) => void;
}) {
  const { t } = useLanguage();
  const { haptics } = useIntegrations();
  if (people.length === 0) return null;
  return (
    <View className="gap-2">
      <Text variant="label">{t("people.forWhom")}</Text>
      <Choice
        label={t("people.forWhom")}
        options={people.map(({ id, label }) => ({ value: id, label }))}
        value={value}
        onChange={(next) => {
          haptics.tap("select");
          onChange(next);
        }}
      />
    </View>
  );
}

export function useForWhom() {
  const { data, people } = useNamedMedicines();
  const known = usePeople();
  const offline = useIsOffline();
  return {
    people,
    person: usePersonShown(people, data),
    answered: async () => {
      if (known.data) return true;
      if (offline) throw new CapshugOfflineError();
      const { data: loaded } = await known.refetch({ throwOnError: true });
      return loaded !== undefined && loaded.length < 2;
    },
  };
}

export function ForWhom() {
  const { people, person } = useForWhom();
  const { choose } = useChosenPerson();
  return <PersonChoice people={people} value={person?.id ?? ""} onChange={choose} />;
}
