import { porcelain } from "@porcelain/client";
import { currentSession as sessionOf } from "@quintal/web";
import type { PorcelainRouterContext } from "@/app.tsx";

export const currentSession = ({
  client,
  queries,
}: Pick<PorcelainRouterContext, "client" | "queries">) =>
  sessionOf(queries, porcelain.sessionQueryOptions(client));
