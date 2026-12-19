import { aiChoiceOnDevice, type AiChoiceOnDevice, type AiChoiceStorage } from "@quintal/ai/client";

function accountAiChoice(storage: AiChoiceStorage, accountId: string) {
  const choiceForClaude = (key: string) => `${key}:claude:${accountId}`;
  const earlierChoiceForOpenAi = (key: string) => `${key}:openai-tags:${accountId}`;
  return aiChoiceOnDevice({
    getItem: async (key) =>
      accountId
        ? ((await storage.getItem(choiceForClaude(key))) ??
          (await storage.getItem(earlierChoiceForOpenAi(key))))
        : JSON.stringify({ enabled: false }),
    setItem: (key, value) => (accountId ? storage.setItem(choiceForClaude(key), value) : undefined),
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
