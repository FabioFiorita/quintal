import { z } from "@hono/zod-openapi";
import { daemonErrorSchema, keySchema, type DaemonErrorCode } from "@porcelain/contracts";
import { errorAnswers, validatedRoutes } from "@quintal/api/server";
import type { DaemonEnv } from "./context.ts";

export const daemonRoutes = () => validatedRoutes<DaemonEnv, DaemonErrorCode>();

export const answer = <Schema extends z.ZodType>(description: string, schema: Schema) => ({
  200: { description, content: { "application/json": { schema } } },
});

export const errors = errorAnswers(daemonErrorSchema, {
  400: "The input is invalid, or names a repository or file that isn't there",
  401: "Not connected: the token, session or media ticket is missing or wrong",
  403: "The path leaves the worktree or enters .git, or the project is local only",
  404: "The project, topic, claim, file or commit doesn't exist",
  409: "Git refused, the file changed meanwhile, or the worktree is missing or on another branch",
  413: "The file is too big to read here",
  503: "Porcelain's cloud didn't answer; try again",
});

export const projectParams = z.object({ projectId: z.uuid() });
export const topicParams = z.object({ topicId: z.uuid() });
export const claimParams = topicParams.extend({ claimId: keySchema });
export const commentParams = topicParams.extend({ commentId: keySchema });
export const evidenceParams = topicParams.extend({ evidenceId: keySchema });
