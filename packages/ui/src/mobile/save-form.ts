import type { EditConflict } from "@quintal/api/client";
import { useState } from "react";

interface Saving<Input, Saved> {
  readonly mutate: (
    input: Input,
    answers: { onSuccess: (saved: Saved) => void; onError: (error: unknown) => void },
  ) => void;
}

export function useSaveForm({
  problemText,
  conflict,
}: {
  problemText: (error: unknown) => string | undefined;
  conflict?: EditConflict;
}) {
  const [problem, setProblem] = useState<string>();
  const [failedSaves, setFailedSaves] = useState(0);
  return {
    problem,
    failedSaves,
    invalid() {
      setProblem(undefined);
      setFailedSaves((count) => count + 1);
    },
    save<Input, Saved>(
      saving: Saving<Input, Saved>,
      input: Input,
      onSuccess: (saved: Saved) => void,
    ) {
      setProblem(undefined);
      saving.mutate(input, {
        onSuccess,
        onError(error) {
          if (conflict?.causedBy(error)) conflict.reload();
          else setProblem(problemText(error));
        },
      });
    },
  };
}
