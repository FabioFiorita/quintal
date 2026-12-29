import { chmodSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { linkedComputerSchema } from "@porcelain/contracts";
import { z } from "zod";
import { isAbsent } from "../../git/paths.ts";

const linkSchema = linkedComputerSchema.extend({ origin: z.url() });

export type Link = z.infer<typeof linkSchema>;

export function linkFile(file: string) {
  return {
    read(): Link | undefined {
      try {
        const written = readFileSync(file, "utf8");
        chmodSync(file, 0o600);
        return linkSchema.safeParse(JSON.parse(written)).data;
      } catch (error) {
        if (isAbsent(error) || error instanceof SyntaxError) return undefined;
        throw error;
      }
    },
    write(link: Link) {
      const next = `${file}.next`;
      writeFileSync(next, `${JSON.stringify(link)}\n`, { mode: 0o600 });
      renameSync(next, file);
    },
    remove: () => rmSync(file, { force: true }),
  };
}
