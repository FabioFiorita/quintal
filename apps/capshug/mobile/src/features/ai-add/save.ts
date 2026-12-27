import { useCreateMedicine } from "@capshug/client";
import type { CreateMedicine, Medicine } from "@capshug/contracts";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";
import { inputFor } from "../medicine-form/draft.ts";
import { problemMessage } from "../medicines/problems.ts";
import { useForWhom } from "../people/person-choice.tsx";
import { useAskForReminders } from "../reminders/permission.ts";
import { useAddMedicineFlow } from "./flow.tsx";

interface Chosen {
  readonly key: string;
  readonly input: CreateMedicine;
}

async function saveInOrder(
  chosen: readonly Chosen[],
  answered: () => Promise<boolean>,
  create: (input: CreateMedicine) => Promise<Medicine>,
) {
  const saved: { key: string; medicine: Medicine }[] = [];
  try {
    if (!(await answered())) return { saved, error: undefined };
  } catch (error) {
    return { saved, error };
  }
  for (const { key, input } of chosen) {
    try {
      saved.push({ key, medicine: await create(input) });
    } catch (error) {
      return { saved, error };
    }
  }
  return { saved, error: undefined };
}

export function useSaveMedicines() {
  const { t } = useLanguage();
  const { haptics } = useIntegrations();
  const createMedicine = useCreateMedicine();
  const { person, answered } = useForWhom();
  const askForReminders = useAskForReminders();
  const { noteAdded } = useAddMedicineFlow();
  const [saving, setSaving] = useState<readonly string[]>();
  const [problem, setProblem] = useState<string>();

  async function save(chosen: readonly Chosen[]) {
    setProblem(undefined);
    setSaving(chosen.map(({ key }) => key));
    const { saved, error } = await saveInOrder(chosen, answered, (input) =>
      createMedicine.mutateAsync(inputFor(input, person)),
    );
    setSaving(undefined);
    if (error !== undefined) setProblem(problemMessage(t, error));
    if (saved.length > 0) haptics.tap("success");
    const medicines = saved.map(({ medicine }) => medicine);
    noteAdded(medicines);
    void askForReminders(medicines);
    return saved;
  }

  return { saving, problem, save, clearProblem: () => setProblem(undefined) };
}
