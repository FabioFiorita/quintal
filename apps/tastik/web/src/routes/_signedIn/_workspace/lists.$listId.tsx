import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { rememberOpenList } from "../../../features/lists/last-list.ts";
import { ListScreen } from "../../../features/list/screen.tsx";
import { warmList } from "../../-warm.ts";

export const Route = createFileRoute("/_signedIn/_workspace/lists/$listId")({
  validateSearch: z.object({
    item: z.string().optional().catch(undefined),
    started: z.boolean().optional().catch(undefined),
  }),
  onEnter: ({ context, params }) => rememberOpenList(context, params.listId),
  onStay: ({ context, params }) => rememberOpenList(context, params.listId),
  loader: ({ context, params }) => warmList(context, params.listId),
  component: ListScreen,
  staticData: { screen: "list" },
});
