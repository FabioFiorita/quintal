import type { Citation, LineRange } from "@porcelain/contracts";
import { DaemonError } from "../../errors.ts";
import { linesOf } from "../../git/changes.ts";
import { readText } from "../../git/files.ts";
import type { Workspace } from "../../git/workspace.ts";

const excerptLimit = 4000;
const spaced = (text: string) => text.replace(/\s+/g, " ").trim();

export interface CheckedCitations<Cited extends Citation = Citation> {
  found: Cited[];
  problems: string[];
}

async function linesCited(workspace: Workspace, { path, startLine, endLine }: LineRange) {
  try {
    const lines = linesOf((await readText(workspace, path)).content);
    if (endLine < startLine || endLine > lines.length) {
      return {
        problem: `${path} has ${lines.length} lines, so ${startLine}-${endLine} isn't there.`,
      };
    }
    return { text: lines.slice(startLine - 1, endLine).join("\n") };
  } catch (error) {
    if (!(error instanceof DaemonError)) throw error;
    return { problem: `${path} can't be read (${error.code}).` };
  }
}

export async function checkCitations<Cited extends Citation>(
  workspace: Workspace,
  citations: readonly Cited[],
): Promise<CheckedCitations<Cited>> {
  const found: Cited[] = [];
  const problems: string[] = [];
  for (const citation of citations) {
    const { text, problem } = await linesCited(workspace, citation);
    if (text === undefined) {
      problems.push(problem);
    } else if (!spaced(text).includes(spaced(citation.excerpt))) {
      const { path, startLine, endLine } = citation;
      problems.push(`${path}:${startLine}-${endLine} no longer says what the claim quotes.`);
    } else {
      found.push({ ...citation, excerpt: citation.excerpt || text.slice(0, excerptLimit) });
    }
  }
  return { found, problems };
}
