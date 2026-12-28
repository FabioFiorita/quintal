import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { WelcomePage } from "@/features/welcome/welcome-page.tsx";

export const Route = createFileRoute("/welcome")({
  validateSearch: z.object({
    step: z.enum(["repository", "question"]).default("repository").catch("repository"),
    project: z.string().optional().catch(undefined),
  }),
  component: WelcomePage,
});
