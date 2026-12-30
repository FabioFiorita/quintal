export function memoryStorage(saved: Readonly<Record<string, string>> = {}) {
  const values = new Map(Object.entries(saved));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

export interface StartingPoint<Setup> {
  readonly group: string;
  readonly label: string;
  readonly look: string;
  readonly open?: (setup: Setup) => Promise<string | void>;
}

export type StartingPoints<Setup> = Readonly<Record<string, StartingPoint<Setup>>>;

export function startingPointMap(points: StartingPoints<never>) {
  return Object.fromEntries(
    Object.entries(points).map(([name, { group, label, look }]) => [
      name,
      `${group}: ${label}. ${look}`,
    ]),
  );
}
