import type { FileChoice } from "./schemas.ts";

function* upFrom(path: string) {
  let at = path;
  while (at !== "") {
    yield at;
    at = at.slice(0, Math.max(0, at.lastIndexOf("/")));
  }
}

export function layoutOf(choices: readonly FileChoice[]) {
  const by = (who: FileChoice["by"]) =>
    new Map(choices.filter((choice) => choice.by === who).map((choice) => [choice.path, choice]));
  const byPerson = by("person");
  const byAgent = by("agent");
  const nearest = (from: ReadonlyMap<string, FileChoice>, path: string) => {
    if (from.size === 0) return undefined;
    for (const at of upFrom(path)) {
      const choice = from.get(at);
      if (choice) return choice;
    }
    return undefined;
  };
  return {
    decidedByPerson: (path: string) => nearest(byPerson, path) !== undefined,
    choiceFor: (path: string) => nearest(byPerson, path) ?? nearest(byAgent, path),
  };
}
