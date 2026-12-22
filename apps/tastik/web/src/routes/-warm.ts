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
  queryClient
    .query({ ...listQueryOptions(client, listId), staleTime: "static" })
    .catch(loadedByTheScreen);
}

export function warmLaunch({ client, queryClient }: Services) {
  queryClient
    .query({ ...preferencesQueryOptions(client), staleTime: "static" })
    .then(({ lastListId }) => {
      if (lastListId === null) return;
      queryClient
        .query({ ...listsQueryOptions(client), staleTime: "static" })
        .catch(loadedByTheScreen);
      queryClient
        .query({ ...receivedInvitationsQueryOptions(client), staleTime: "static" })
        .catch(loadedByTheScreen);
    })
    .catch(loadedByTheScreen);
}
