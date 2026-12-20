import type { ConsentContext } from "@tastik/server/domain";
import { compareText, type LocalTables } from "../../lists/adapters/local-world.ts";

export function localConsentStore(
  tables: LocalTables,
  { now, newId }: { now: () => string; newId: () => string },
): ConsentContext["store"] {
  return {
    client: async (clientId) => tables.oauthClients.get(clientId),
    async insertCode(_codeHash, { accountId, clientId, scope }) {
      const clientName = tables.oauthClients.get(clientId)?.name ?? null;
      tables.assistants = [
        ...tables.assistants.filter(
          (assistant) => assistant.accountId !== accountId || assistant.clientId !== clientId,
        ),
        {
          id: newId(),
          accountId,
          clientId,
          clientName,
          scope,
          connectedAt: now(),
          lastUsedAt: null,
        },
      ];
    },
    connected: async (accountId) =>
      tables.assistants
        .filter((assistant) => assistant.accountId === accountId)
        .reverse()
        .sort((a, b) => compareText(b.connectedAt, a.connectedAt))
        .map(({ accountId: _accountId, clientId: _clientId, ...assistant }) => assistant),
    async disconnect(accountId, assistantId) {
      const kept = tables.assistants.filter(
        (assistant) => assistant.accountId !== accountId || assistant.id !== assistantId,
      );
      const removed = kept.length < tables.assistants.length;
      tables.assistants = kept;
      return removed;
    },
  };
}
