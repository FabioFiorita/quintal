import { useMedicines, usePeople } from "@capshug/client";
import { limits } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { View } from "react-native";
import {
  ActionScreen,
  Button,
  ErrorState,
  Icon,
  Loading,
  Row,
  Rows,
  Text,
  useLanguage,
} from "../../ui/index.ts";
import { loadProblem } from "../medicines/problems.ts";
import { useTrackingAccess } from "../paywall/gate.ts";
import { PersonAvatar } from "./person-badge.tsx";

function PersonRow({
  label,
  count,
  onPress,
}: {
  label: string;
  count: number;
  onPress?: () => void;
}) {
  const { t } = useLanguage();
  const detail =
    count === 0
      ? t("people.none")
      : count === 1
        ? t("today.laterOne")
        : t("today.laterMany", { number: count });
  return (
    <Row label={`${label}, ${detail}`} onPress={onPress}>
      <PersonAvatar label={label} />
      <View className="min-w-0 flex-1 gap-0.5 py-2 pl-1">
        <Text>{label}</Text>
        <Text variant="quiet">{detail}</Text>
      </View>
      {onPress ? <Icon name="next" size={18} tone="quiet" /> : null}
    </Row>
  );
}

export function PeopleScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const people = usePeople();
  const medicines = useMedicines();
  const { track } = useTrackingAccess();
  if (people.isPending || medicines.isPending) return <Loading label={t("people.title")} />;
  if (!people.data || !medicines.data) {
    return (
      <ErrorState
        title={loadProblem(t, people.error ?? medicines.error)}
        retryLabel={t("app.retry")}
        onRetry={() => {
          if (people.isError) void people.refetch();
          if (medicines.isError) void medicines.refetch();
        }}
      />
    );
  }
  const listed = medicines.data.filter(({ status }) => status !== "archived");
  const others = people.data.filter(({ isSelf }) => !isSelf);
  const countOf = (personId: string) =>
    listed.filter((medicine) => medicine.personId === personId).length;
  const counted = others.reduce((total, { id }) => total + countOf(id), 0);
  return (
    <ActionScreen>
      <Rows>
        <PersonRow label={t("people.me")} count={listed.length - counted} />
        {others.map(({ id, name }) => (
          <PersonRow
            key={id}
            label={name}
            count={countOf(id)}
            onPress={() => router.navigate(`/account/people/${id}`)}
          />
        ))}
      </Rows>
      <Text variant="quiet">{t("people.detail")}</Text>
      {people.data.length < limits.peoplePerAccount ? (
        <Button
          kind="secondary"
          label={t("people.add")}
          onPress={track(() => router.navigate("/account/people/new"))}
        />
      ) : (
        <Text variant="quiet">{t("people.limitReached", { max: limits.peoplePerAccount })}</Text>
      )}
    </ActionScreen>
  );
}
