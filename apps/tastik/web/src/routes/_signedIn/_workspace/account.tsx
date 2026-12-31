import { addingSearch } from "@quintal/web";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AccountScreen } from "../../../features/account/screen.tsx";
import { accountSections } from "../../../features/workspace/dialogs.ts";

export const Route = createFileRoute("/_signedIn/_workspace/account")({
  validateSearch: z.object({
    section: z.enum(accountSections).optional().catch(undefined),
    ...addingSearch,
  }),
  component: AccountScreen,
  staticData: { screen: "account" },
});
