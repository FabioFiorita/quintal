import { z } from "zod";
import { run, RunError } from "../../run.ts";

const pullRequestSchema = z.object({
  number: z.int(),
  title: z.string(),
  url: z.url(),
  isDraft: z.boolean(),
  headRefName: z.string(),
  baseRefName: z.string(),
  createdAt: z.iso.datetime(),
});

export type PullRequest = z.infer<typeof pullRequestSchema>;

export type ListPullRequests = (
  root: string,
  state: "open" | "closed",
) => Promise<PullRequest[] | undefined>;

export const listOnGitHub: ListPullRequests = async (root, state) => {
  const fields = Object.keys(pullRequestSchema.shape).join(",");
  const mine = ["--author", "@me", "--state", state, "--limit", "200", "--json", fields];
  try {
    const { stdout } = await run("gh", ["pr", "list", ...mine], { cwd: root, timeout: 30_000 });
    return z.array(pullRequestSchema).parse(JSON.parse(stdout.toString("utf8")));
  } catch (error) {
    if (error instanceof RunError) return undefined;
    throw error;
  }
};
