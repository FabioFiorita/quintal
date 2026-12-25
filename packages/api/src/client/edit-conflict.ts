import { useState } from "react";

export function useEditConflict(causedBy: (error: unknown) => boolean) {
  const [reloads, setReloads] = useState(0);
  return {
    causedBy,
    changedElsewhere: reloads > 0,
    formKey: (live: number) => (reloads === 0 ? "as-opened" : `reload-${reloads}-${live}`),
    reload: () => setReloads((count) => count + 1),
  };
}

export type EditConflict = ReturnType<typeof useEditConflict>;
