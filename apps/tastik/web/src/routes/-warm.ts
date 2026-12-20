import {
  listQueryOptions,
  listsQueryOptions,
  preferencesQueryOptions,
  receivedInvitationsQueryOptions,
} from "@tastik/client";
import type { TastikServices } from "../app.tsx";

type Services = Pick<TastikServices, "client" | "queryClient">;

const loadedByTheScreen = () => undefined;

export function warmList({ client, queryClient }: Services, listId: string) {
  queryClient.ensureQueryData(listQueryOptions(client, listId)).catch(loadedByTheScreen);
}

export function warmLastList({ client, queryClient }: Services) {
  queryClient
    .ensureQueryData(preferencesQueryOptions(client))
    .then(({ lastListId }) => {
      if (lastListId === null) return;
      warmList({ client, queryClient }, lastListId);
      queryClient.ensureQueryData(listsQueryOptions(client)).catch(loadedByTheScreen);
      queryClient.ensureQueryData(receivedInvitationsQueryOptions(client)).catch(loadedByTheScreen);
    })
    .catch(loadedByTheScreen);
}
