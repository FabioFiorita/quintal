import { createContext, use, useState, type ReactNode } from "react";

interface ChosenPeople {
  readonly person: string | null;
  readonly today: { readonly personId: string; readonly date: string } | null;
}

interface ChosenPersonState {
  readonly chosen: ChosenPeople;
  readonly choose: (personId: string) => void;
  readonly chooseToday: (personId: string | null, date: string) => void;
  readonly showEveryoneToday: () => void;
}

const ChosenPersonContext = createContext<ChosenPersonState | null>(null);

export function ChosenPersonProvider({ children }: { children: ReactNode }) {
  const [chosen, setChosen] = useState<ChosenPeople>({ person: null, today: null });
  return (
    <ChosenPersonContext
      value={{
        chosen,
        choose: (person) => setChosen((current) => ({ ...current, person })),
        chooseToday: (personId, date) =>
          setChosen((current) =>
            personId === null
              ? { ...current, today: null }
              : { person: personId, today: { personId, date } },
          ),
        showEveryoneToday: () => setChosen((current) => ({ ...current, today: null })),
      }}
    >
      {children}
    </ChosenPersonContext>
  );
}

export function useChosenPerson() {
  const state = use(ChosenPersonContext);
  if (state === null) throw new Error("Screens that name people render in ChosenPersonProvider.");
  return state;
}
