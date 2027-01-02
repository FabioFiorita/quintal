import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import {
  claimSchema,
  commentSchema,
  deliverySchema,
  evidenceSchema,
  explainerSchema,
  madeGroupsSchema,
  placesSchema,
  projectSchema,
  readingSchema,
  reviewedRangeSchema,
  reviewMarkSchema,
  topicSchema,
  type News,
  type Places,
  type Project,
  type Reading,
  type Topic,
} from "@porcelain/contracts";
import { and, asc, desc, eq, ne, or, sql, type SQL } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-sqlite";
import { migrate } from "drizzle-orm/node-sqlite/migrator";
import type { z } from "zod";
import { DaemonError } from "./errors.ts";
import { places, projects, readings, topicParts, topics, type PartRecords } from "./tables.ts";

const migrationsFolder = fileURLToPath(new URL("migrations", import.meta.url));

export function nextPosition(items: readonly { sortOrder: number }[]) {
  return Math.max(-1, ...items.map(({ sortOrder }) => sortOrder)) + 1;
}

export function openStore({
  file,
  machineId,
  now,
  onChange = () => {},
}: {
  file: string;
  machineId: string;
  now: () => string;
  onChange?: () => void;
}) {
  const client = new DatabaseSync(file, { enableForeignKeyConstraints: true });
  client.exec("PRAGMA journal_mode = WAL");
  const db = drizzle({ client });
  migrate(db, { migrationsFolder });
  let changing: string | undefined;

  function project(id: string): Project {
    const found = db.select().from(projects).where(eq(projects.id, id)).get();
    if (!found) throw new DaemonError("not_found");
    return projectSchema.parse(found.record);
  }

  function findTopic(where: SQL | undefined) {
    const found = db.select().from(topics).where(where).get();
    return found && topicSchema.parse(found.record);
  }

  function topic(id: string): Topic {
    const found = findTopic(eq(topics.id, id));
    if (!found) throw new DaemonError("not_found");
    return found;
  }

  function saveTopic(value: Topic) {
    const record = topicSchema.parse(value);
    const { id, projectId, slug, createdAt } = record;
    db.insert(topics)
      .values({ id, projectId, slug, createdAt, record })
      .onConflictDoUpdate({ target: topics.id, set: { record } })
      .run();
    onChange();
    return record;
  }

  const saveVersion = (value: Topic) => saveTopic({ ...value, version: value.version + 1 });

  function touchProject(id: string) {
    db.update(projects).set({ changedAt: now() }).where(eq(projects.id, id)).run();
    onChange();
  }

  function part<Name extends keyof PartRecords>(name: Name, schema: z.ZodType<PartRecords[Name]>) {
    const all = (topicId: string) =>
      and(eq(topicParts.topicId, topicId), eq(topicParts.part, name));
    const one = (topicId: string, id: string) => and(all(topicId), eq(topicParts.id, id));

    function changed(topicId: string) {
      if (changing !== topicId) saveVersion(topic(topicId));
    }

    return {
      list: (topicId: string) =>
        db
          .select({ record: topicParts.record })
          .from(topicParts)
          .where(all(topicId))
          .orderBy(asc(topicParts.position), asc(sql`rowid`))
          .all()
          .map(({ record }) => schema.parse(record)),
      find(topicId: string, id: string) {
        const found = db
          .select({ record: topicParts.record })
          .from(topicParts)
          .where(one(topicId, id))
          .get();
        return found && schema.parse(found.record);
      },
      save(topicId: string, id: string, position: number, value: PartRecords[Name]) {
        const kept = { position, record: schema.parse(value) };
        const { changes } = db
          .insert(topicParts)
          .values({ topicId, part: name, id, ...kept })
          .onConflictDoUpdate({
            target: [topicParts.topicId, topicParts.part, topicParts.id],
            set: kept,
            setWhere: or(
              ne(topicParts.position, sql`excluded.position`),
              ne(topicParts.record, sql`excluded.record`),
            ),
          })
          .run();
        if (changes > 0) changed(topicId);
      },
      remove(topicId: string, id: string) {
        const { changes } = db.delete(topicParts).where(one(topicId, id)).run();
        if (changes > 0) changed(topicId);
        return changes > 0;
      },
    };
  }

  return {
    machineId,
    news: (): News => ({
      projects: db
        .select({ projectId: projects.id, changedAt: projects.changedAt })
        .from(projects)
        .all(),
      topics: db
        .select({ record: topics.record })
        .from(topics)
        .all()
        .map(({ record: { id, version, headSha } }) => ({ topicId: id, version, headSha })),
    }),
    projects: () =>
      db
        .select({ record: projects.record })
        .from(projects)
        .orderBy(asc(projects.name))
        .all()
        .map(({ record }) => projectSchema.parse(record)),
    project,
    saveProject(value: Project) {
      const { id, name } = value;
      const sameName = and(eq(projects.name, name), ne(projects.id, id));
      if (db.select().from(projects).where(sameName).get()) {
        const detail = `Another repository is called ${name}. Name this one with --project.`;
        throw new DaemonError("already_exists", detail);
      }
      const kept = { name, changedAt: now(), record: projectSchema.parse(value) };
      db.insert(projects)
        .values({ id, ...kept })
        .onConflictDoUpdate({ target: projects.id, set: kept })
        .run();
      onChange();
      return value;
    },
    removeProject(id: string) {
      const { changes } = db.delete(projects).where(eq(projects.id, id)).run();
      if (changes === 0) throw new DaemonError("not_found");
      onChange();
    },
    touchProject,
    readings: (projectId: string) =>
      db
        .select({ record: readings.record })
        .from(readings)
        .where(eq(readings.projectId, projectId))
        .orderBy(desc(readings.readAt))
        .all()
        .map(({ record }) => readingSchema.parse(record)),
    saveReading(projectId: string, value: Reading) {
      const record = readingSchema.parse(value);
      const { area, readAt } = record;
      db.insert(readings)
        .values({ projectId, area, readAt, record })
        .onConflictDoUpdate({
          target: [readings.projectId, readings.area],
          set: { readAt, record },
        })
        .run();
    },
    places(projectId: string) {
      const found = db.select().from(places).where(eq(places.projectId, projectId)).get();
      return found ? placesSchema.parse(found.record) : null;
    },
    savePlaces(projectId: string, value: Places) {
      const record = placesSchema.parse(value);
      db.insert(places)
        .values({ projectId, record })
        .onConflictDoUpdate({ target: places.projectId, set: { record } })
        .run();
    },
    topics: () =>
      db
        .select({ record: topics.record })
        .from(topics)
        .orderBy(desc(topics.createdAt))
        .all()
        .map(({ record }) => topicSchema.parse(record)),
    topic,
    topicWithSlug: (projectId: string, slug: string) =>
      findTopic(and(eq(topics.projectId, projectId), eq(topics.slug, slug))),
    addTopic: (value: Topic) => saveTopic(value),
    removeTopic(id: string) {
      const { changes } = db.delete(topics).where(eq(topics.id, id)).run();
      if (changes === 0) throw new DaemonError("not_found");
      onChange();
    },
    changeTopic: (id: string, change: (topic: Topic) => Partial<Topic> | void) =>
      db.transaction(() => {
        const before = topic(id);
        changing = id;
        try {
          return saveVersion({ ...before, updatedAt: now(), ...change(before) });
        } finally {
          changing = undefined;
        }
      }),
    explainers: part("explainer", explainerSchema),
    claims: part("claim", claimSchema),
    comments: part("comment", commentSchema),
    evidence: part("evidence", evidenceSchema),
    deliveries: part("delivery", deliverySchema),
    madeGroups: part("groups", madeGroupsSchema),
    ranges: part("range", reviewedRangeSchema),
    reviewed: part("reviewed", reviewMarkSchema),
    close: () => client.close(),
  };
}

export type Store = ReturnType<typeof openStore>;
