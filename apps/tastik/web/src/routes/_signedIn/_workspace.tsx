import { createFileRoute } from "@tanstack/react-router";
import { Workspace } from "../../features/workspace/layout.tsx";

export const Route = createFileRoute("/_signedIn/_workspace")({
  component: Workspace,
});
