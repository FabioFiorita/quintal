import { useState } from "react";

export function useSignOuts(accountReady: boolean) {
  const [seen, setSeen] = useState({ accountReady, signOuts: 0 });
  if (seen.accountReady !== accountReady) {
    setSeen({ accountReady, signOuts: seen.signOuts + (accountReady ? 0 : 1) });
  }
  return seen.signOuts;
}
