import { useMedicines, usePeople } from "@capshug/client";
import type { Medicine, People } from "@capshug/contracts";
import type { Translate } from "@capshug/i18n";
import { useHeaderOverlap, useLanguage, useWhenReady } from "../../ui/index.ts";
import { useChosenPerson } from "./chosen.tsx";

export interface ShownPerson {
  readonly id: string;
  readonly label: string;
  readonly isSelf: boolean;
  readonly timeZone: string;
}

type OwnedMedicine = Pick<Medicine, "personId" | "status">;

function shownPeople(t: Translate, people: People | undefined): readonly ShownPerson[] {
  if (people === undefined || people.length < 2) return [];
  return people.map(({ id, name, isSelf, timeZone }) => ({
    id,
    label: isSelf ? t("people.me") : name,
    isSelf,
    timeZone,
  }));
}

export function useShownPeople() {
  const { t } = useLanguage();
  return shownPeople(t, usePeople().data);
}

export function useOtherPerson(personId: string) {
  return useShownPeople().find(({ id, isSelf }) => id === personId && !isSelf);
}

function lacksName(medicines: readonly Medicine[] | undefined, people: People | undefined) {
  const owners = new Set(medicines?.map(({ personId }) => personId));
  const several = owners.size > 1 || (people !== undefined && people.length > 1);
  return several && [...owners].some((id) => !people?.some((person) => person.id === id));
}

export function useNamedMedicines() {
  const { t } = useLanguage();
  const medicines = useMedicines();
  const people = usePeople();
  const unnamed = lacksName(medicines.data, people.data);
  useWhenReady(
    unnamed && people.isSuccess ? `${medicines.dataUpdatedAt}` : undefined,
    () => void people.refetch(),
  );
  const asking = people.fetchStatus !== "idle" || medicines.fetchStatus !== "idle";
  const naming = unnamed && !people.isError && asking;
  return {
    naming,
    unnamed,
    data: unnamed ? undefined : medicines.data,
    people: shownPeople(t, people.data),
    isPending: medicines.isPending || naming,
    isError: medicines.isError || people.isError || (unnamed && !naming),
    error: medicines.error ?? people.error,
    refetch: () => {
      if (medicines.isError || unnamed) void medicines.refetch();
      if (people.isError || unnamed) void people.refetch();
    },
  };
}

function firstToShow(people: readonly ShownPerson[], medicines: readonly OwnedMedicine[] = []) {
  const has = ({ id }: ShownPerson) =>
    medicines.some(({ personId, status }) => personId === id && status !== "archived");
  return people.find(has) ?? people[0];
}

export function usePersonShown(
  people: readonly ShownPerson[],
  medicines: readonly OwnedMedicine[] | undefined,
) {
  const { chosen } = useChosenPerson();
  return people.find(({ id }) => id === chosen.person) ?? firstToShow(people, medicines);
}

export function useTopOnChange(
  person: ShownPerson | undefined,
  scrollTo: (offset: number) => void,
) {
  const hiddenTop = useHeaderOverlap();
  useWhenReady(person?.id, () => scrollTo(-hiddenTop));
}

export function usePersonToday(people: readonly ShownPerson[], date: string) {
  const { chosen } = useChosenPerson();
  return chosen.today?.date === date
    ? people.find(({ id }) => id === chosen.today?.personId)
    : undefined;
}

export function belongsTo<Item extends { readonly personId: string }>(
  items: readonly Item[],
  person: ShownPerson | undefined,
) {
  return person ? items.filter(({ personId }) => personId === person.id) : items;
}
