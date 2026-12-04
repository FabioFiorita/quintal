import { useState } from "react";

export function useEditConflict() {
  const [reloads, setReloads] = useState(0);
  return {
    changedElsewhere: reloads > 0,
    formKey: (live: number) => (reloads === 0 ? "as-opened" : `reload-${reloads}-${live}`),
    reload: () => setReloads((count) => count + 1),
    reset: () => setReloads(0),
  };
}
