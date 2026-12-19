import { aiChoiceOnDevice, type AiChoiceOnDevice, type AiChoiceStorage } from "@quintal/ai/client";

function accountAiChoice(storage: AiChoiceStorage, accountId: string) {
  const accountKey = (key: string) => `${key}:${accountId}`;
  return aiChoiceOnDevice({
    getItem: (key) =>
      accountId ? storage.getItem(accountKey(key)) : JSON.stringify({ enabled: false }),
    setItem: (key, value) => (accountId ? storage.setItem(accountKey(key), value) : undefined),
  });
}

export function aiChoices(storage: AiChoiceStorage) {
  let current: { accountId: string; choice: AiChoiceOnDevice } | undefined;
  return (accountId: string) => {
    if (current?.accountId !== accountId) {
      current = { accountId, choice: accountAiChoice(storage, accountId) };
    }
    return current.choice;
  };
}
