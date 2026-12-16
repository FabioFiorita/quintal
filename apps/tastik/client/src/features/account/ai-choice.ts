import { aiChoiceOnDevice, type AiChoiceOnDevice, type AiChoiceStorage } from "@quintal/ai/client";

function accountAiChoice(storage: AiChoiceStorage, accountId: string) {
  return aiChoiceOnDevice({
    getItem: (key) =>
      !accountId
        ? JSON.stringify({ enabled: false })
        : storage.getItem(`${key}:openai-tags:${accountId}`),
    setItem: (key, value) =>
      accountId ? storage.setItem(`${key}:openai-tags:${accountId}`, value) : undefined,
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
