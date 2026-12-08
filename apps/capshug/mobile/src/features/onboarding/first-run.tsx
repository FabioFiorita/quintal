import { useNewId } from "@capshug/client";
import type { CatalogMedicine, CreateMedicine } from "@capshug/contracts";
import { createContext, use, useState, type ReactNode } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage, useToday } from "../../ui/index.ts";
import {
  createInput,
  newMedicineDraft,
  newMedicineDraftOf,
  newSchedule,
  repetitionOf,
  withCatalogMatch,
  withRepetition,
  type NewMedicineDraft,
  type Problems,
  type Repetition,
  type ScheduleDraft,
} from "../medicine-form/draft.ts";

export type FormStep = "medicine" | "how_often" | "times" | "stock";

const ownedBy: Record<FormStep, (field: string) => boolean> = {
  medicine: (field) => field === "name",
  how_often: (field) => /^schedules\.0\.(every|unit|weekdays)$/.test(field),
  times: (field) => field.startsWith("schedules.0.times") || field === "schedules.0.everyHours",
  stock: (field) => field === "stock",
};

export function problemsOf(problems: Problems, step: FormStep): Problems {
  return Object.fromEntries(Object.entries(problems).filter(([field]) => ownedBy[step](field)));
}

export function isoWeekday(date: string) {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

function catalogMatchOf(kept: CreateMedicine | null): CatalogMedicine | null {
  if (!kept?.catalogCode) return null;
  return {
    name: kept.name,
    activeIngredient: kept.activeIngredient ?? null,
    catalogCode: kept.catalogCode,
  };
}

export interface FirstRun {
  readonly draft: NewMedicineDraft;
  readonly schedule: ScheduleDraft;
  readonly repetition: Repetition;
  readonly chosen: CatalogMedicine | null;
  readonly problems: Problems;
  readonly medicine: CreateMedicine | null;
  readonly taken: boolean;
  readonly today: string;
  readonly newId: () => string;
  readonly change: (draft: NewMedicineDraft) => void;
  readonly changeSchedule: (changes: Partial<ScheduleDraft>) => void;
  readonly repeat: (repetition: Repetition) => void;
  readonly pick: (medicine: CatalogMedicine) => void;
  readonly take: () => void;
  readonly done: (step: FormStep | "take") => boolean;
}

const FirstRunContext = createContext<FirstRun | null>(null);

export function useFirstRun(): FirstRun {
  const firstRun = use(FirstRunContext);
  if (!firstRun) throw new Error("Wrap the first run in FirstRunProvider.");
  return firstRun;
}

export function FirstRunProvider({
  kept,
  children,
}: {
  kept: CreateMedicine | null;
  children: ReactNode;
}) {
  const { locale } = useLanguage();
  const { firstMedicine } = useIntegrations();
  const newId = useNewId();
  const today = useToday();
  const [medicineId] = useState(() => kept?.id ?? newId());
  const [draft, setDraft] = useState(() =>
    kept ? newMedicineDraftOf(kept, locale) : newMedicineDraft(newId(), newId(), today),
  );
  const [picked, setPicked] = useState(() => catalogMatchOf(kept));
  const [taken, setTaken] = useState(false);
  const chosen = picked?.name === draft.name ? picked : null;
  const checked = createInput(draft, medicineId, today);
  const schedule = draft.schedules[0] ?? newSchedule(newId(), newId(), today);

  function keep(next: NewMedicineDraft, match: CatalogMedicine | null) {
    setDraft(next);
    const input = createInput(next, medicineId, today);
    const saving = input.ok
      ? firstMedicine.save(withCatalogMatch(input.input, match?.name === next.name ? match : null))
      : firstMedicine.forget();
    saving.catch(() => undefined);
  }

  function changeSchedule(changes: Partial<ScheduleDraft>) {
    keep(
      { ...draft, schedules: [{ ...schedule, ...changes }, ...draft.schedules.slice(1)] },
      chosen,
    );
  }

  const problems = checked.ok ? {} : checked.problems;
  const value: FirstRun = {
    draft,
    schedule,
    repetition: repetitionOf(schedule) ?? "every_day",
    chosen,
    problems,
    medicine: checked.ok ? withCatalogMatch(checked.input, chosen) : null,
    taken,
    today,
    newId,
    change: (next) => keep(next, chosen),
    changeSchedule,
    repeat: (repetition) => changeSchedule(withRepetition(schedule, repetition, isoWeekday(today))),
    pick: (medicine) => {
      setPicked(medicine);
      keep({ ...draft, name: medicine.name }, medicine);
    },
    take: () => setTaken(true),
    done: (step) =>
      step === "take" ? taken : Object.keys(problemsOf(problems, step)).length === 0,
  };
  return <FirstRunContext value={value}>{children}</FirstRunContext>;
}
