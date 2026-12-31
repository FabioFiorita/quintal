import { addingSearch } from "@quintal/web";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AccountPage } from "@/features/account/account-page.tsx";
import { accountSections } from "@/features/account/sections.ts";

export const Route = createFileRoute("/_signedIn/_shell/account")({
  validateSearch: z.object({
    section: z.enum(accountSections).optional().catch(undefined),
    ...addingSearch,
  }),
  component: AccountPage,
  staticData: { screen: "account" },
});
