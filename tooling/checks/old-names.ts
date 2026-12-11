import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const oldNamesMessage =
  "Capshug replaces the old app, Meu Medicamento (ItsMedTime in code), and people only ever see the Capshug name (checklist PLT-12), in copy, code and docs alike, so no agent copies an old name back into a screen. Write Capshug instead. An old name stays only inside an identifier the live app or its data still carry, such as the bundle id that keeps Capshug an update of the old App Store listing. If another identifier from the old app must stay, add it to allowedOldIdentifiers in tooling/checks/old-names.ts with its reason.";

const oldName = /meu[\s_.-]*medicamento|its[\s_.-]*med[\s_.-]*time/gi;

/** Exact, case-sensitive identifiers from the old app that Capshug must keep using. */
export const allowedOldIdentifiers: readonly { identifier: string; reason: string }[] = [
  {
    identifier: "com.fabiofiorita.meuMedicamento",
    reason: "The live app's bundle id; Capshug ships as an update of the same listing (PLT-1).",
  },
  {
    identifier: "group.com.fabiofiorita.meumedicamento",
    reason: "The App Group the old app and its widgets already share on people's phones.",
  },
  {
    identifier: ".meuMedicamentoWidgets",
    reason: "The widget extension's bundle id, so the update replaces the old widgets.",
  },
  {
    identifier: "ItsMedTimeNextMedication",
    reason: "The widget kind people already placed; a new kind removes their widgets.",
  },
  {
    identifier: "ItsMedTimeSelectedMedication",
    reason: "The chosen-medicine widget kind people already placed (SYS-2), for the same reason.",
  },
  {
    identifier: "itsmedtime.",
    reason: "The prefix of reminders the old app scheduled, which Capshug clears (REM-17).",
  },
  {
    identifier: "Create initial MeuMedicamento schema",
    reason: "The old app's first database migration, in the old database the import reads.",
  },
];

export function oldNamesIn(path: string, source: string) {
  const kept = allowedOldIdentifiers.reduce(
    (text, { identifier }) => text.replaceAll(identifier, " ".repeat(identifier.length)),
    source,
  );
  return [...kept.matchAll(oldName)].map((found) => {
    const line = kept.slice(0, found.index).split("\n").length;
    return `${path}:${line} ${found[0]}`;
  });
}

export function oldNameProblems(root: string) {
  return execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", "apps/capshug"],
    { cwd: root, encoding: "utf8" },
  )
    .split("\n")
    .filter((path) => path !== "" && existsSync(join(root, path)))
    .flatMap((path) => {
      const source = readFileSync(join(root, path), "utf8");
      return source.includes("\0") ? [] : oldNamesIn(path, source);
    });
}

if (import.meta.main) {
  const problems = oldNameProblems(fileURLToPath(new URL("../../", import.meta.url)));
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) {
    console.error(oldNamesMessage);
    process.exitCode = 1;
  }
}
