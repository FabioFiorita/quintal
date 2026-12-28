import {
  daemonErrorSchema,
  projectsSchema,
  topicsSchema,
  type Project,
  type Topic,
} from "@porcelain/contracts";
import type { z } from "zod";
import { addressOf, openDataDir, SetupError, tokenIn } from "../config.ts";

export type DaemonClient = ReturnType<typeof connect>;

export function connect() {
  const dataDir = openDataDir(process.env.PORCELAIN_DATA_DIR);
  const url = addressOf(dataDir);
  const token = tokenIn(dataDir);

  async function call<Schema extends z.ZodType>(
    schema: Schema,
    method: string,
    path: string,
    body?: unknown,
  ): Promise<z.output<Schema>> {
    const answered = await fetch(new URL(`/api${path}`, url), {
      method,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: body === undefined ? null : JSON.stringify(body),
    }).catch(() => {
      throw new SetupError(`No daemon answers at ${url}. Run "porcelain daemon start".`);
    });
    if (answered.ok) {
      return schema.parse(answered.status === 204 ? undefined : await answered.json());
    }
    const { data } = daemonErrorSchema.safeParse(await answered.json().catch(() => undefined));
    throw new SetupError(
      data ? [data.error, data.detail].filter(Boolean).join(": ") : `HTTP ${answered.status}`,
    );
  }

  return {
    url,
    token,
    call,
    async project(named: string): Promise<Project> {
      const { projects } = await call(projectsSchema, "GET", "/projects");
      const found = projects.find(({ id, name }) => id === named || name === named);
      if (!found) throw new SetupError(`There is no project ${named}.`);
      return found;
    },
    async topic(named: string): Promise<Topic> {
      const { topics } = await call(topicsSchema, "GET", "/topics");
      const found = topics.filter(({ id, slug }) => id === named || slug === named);
      if (found.length > 1) {
        const ids = found.map(({ id }) => id).join(", ");
        throw new SetupError(`Several projects have a topic ${named}. Use its id: ${ids}`);
      }
      if (!found[0]) throw new SetupError(`There is no topic ${named}.`);
      return found[0];
    },
  };
}
