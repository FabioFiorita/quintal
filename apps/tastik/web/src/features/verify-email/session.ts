import { currentSession as sessionOf } from "@quintal/web";
import { sessionQueryOptions } from "@tastik/client";
import type { TastikServices } from "../../app.tsx";

export const currentSession = ({
  client,
  queryClient,
}: Pick<TastikServices, "client" | "queryClient">) =>
  sessionOf(queryClient, sessionQueryOptions(client));
