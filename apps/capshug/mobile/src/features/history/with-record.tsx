import { useHistory } from "@capshug/client";
import type { History, Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { ErrorState, NotLoaded, useFreshAnswer, useLanguage } from "../../ui/index.ts";
import { useNamedMedicines } from "../people/people.ts";
import { loadProblem } from "./problems.ts";

export interface OpenRecord<Recorded> {
  readonly record: Recorded;
  readonly medicine: Medicine;
  readonly timeZone: string | null;
  readonly close: () => void;
}

export function WithRecord<Recorded extends { readonly medicineId: string }>({
  date,
  find,
  title,
  gone,
  children,
}: {
  date: string;
  find: (history: History) => Recorded | undefined;
  title: string;
  gone: string;
  children: (open: OpenRecord<Recorded>) => ReactNode;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const history = useFreshAnswer(useHistory(date));
  const medicines = useNamedMedicines();
  const [closing, setClosing] = useState(false);
  const found = history.data && find(history.data);
  const [opened, setOpened] = useState(found);
  if (found && found !== opened) setOpened(found);
  if (closing || !history.data || !medicines.data) {
    return (
      <NotLoaded
        loads={[history, medicines]}
        waiting={closing}
        label={title}
        notSaved={t("history.notSaved")}
        problem={(error) => loadProblem(t, error)}
      />
    );
  }
  const record = found ?? opened;
  const medicine = medicines.data.find(({ id }) => id === record?.medicineId);
  if (!record || !medicine) {
    return (
      <ErrorState title={gone} action={{ label: t("app.close"), onPress: () => router.back() }} />
    );
  }
  const close = () => {
    setClosing(true);
    router.back();
  };
  return children({ record, medicine, timeZone: history.data.timeZone, close });
}
