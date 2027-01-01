import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import {
  claimSchema,
  commentSchema,
  deliverySchema,
  evidenceSchema,
  explainerSchema,
  madeGroupsSchema,
  projectSamplesSchema,
  changeSamplesSchema,
  projectSchema,
  reviewedRangeSchema,
  reviewMarkSchema,
  topicSchema,
  type Claim,
  type Comment,
  type Delivery,
  type Evidence,
  type Explainer,
  type KeptReviews,
  type MadeGroups,
  type Project,
  type ProjectSamples,
  type ChangeSamples,
  type ReviewedRange,
  type ReviewMark,
  type ReviewPart,
  type Topic,
} from "@porcelain/contracts";
import type { ReviewPartName } from "@porcelain/contracts/rules";
import type { z } from "zod";
import { DaemonError } from "./errors.ts";

const tables = `
  CREATE TABLE projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    record TEXT NOT NULL
  ) STRICT;
  CREATE TABLE topics (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    slug TEXT NOT NULL,
    record TEXT NOT NULL,
    UNIQUE (project_id, slug)
  ) STRICT;
  CREATE TABLE topic_parts (
    topic_id TEXT NOT NULL REFERENCES topics (id) ON DELETE CASCADE,
    part TEXT NOT NULL,
    id TEXT NOT NULL,
    position INTEGER NOT NULL,
    record TEXT NOT NULL,
    PRIMARY KEY (topic_id, part, id)
  ) STRICT;
  CREATE TABLE samples (
    project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    area TEXT NOT NULL,
    record TEXT NOT NULL,
    PRIMARY KEY (project_id, area)
  ) STRICT;`;

export function nextPosition(items: readonly { sortOrder: number }[]) {
  return Math.max(-1, ...items.map(({ sortOrder }) => sortOrder)) + 1;
}

export interface Part<Value> {
  list(topicId: string): Value[];
  find(topicId: string, id: string): Value | undefined;
  save(topicId: string, id: string, position: number, value: Value): void;
  remove(topicId: string, id: string): boolean;
}

type PartName = Pick<ReviewPart, "part" | "id">;

export type Unsent =
  | { of: "project"; projectId: string }
  | { of: "samples"; projectId: string; area: string }
  | { of: "topic"; topicId: string; parts: Map<string, PartName> }
  | { of: "gone"; topicId: string };

const nameOf = (one: Unsent) =>
  one.of === "samples"
    ? `samples ${one.projectId} ${one.area}`
    : `${one.of} ${one.of === "project" ? one.projectId : one.topicId}`;

function createUnsent(onChange: () => void) {
  const waiting = new Map<string, Unsent>();
  function add(one: Unsent) {
    const known = waiting.get(nameOf(one));
    if (one.of !== "topic" || known?.of !== "topic") waiting.set(nameOf(one), one);
    else for (const [name, part] of one.parts) known.parts.set(name, part);
  }
  function change(one: Unsent) {
    add(one);
    onChange();
  }
  return {
    add,
    change,
    touch: (topicId: string, ...parts: PartName[]) =>
      change({
        of: "topic",
        topicId,
        parts: new Map(parts.map((part) => [`${part.part} ${part.id}`, part])),
      }),
    take() {
      const taken = [...waiting.values()];
      waiting.clear();
      return taken;
    },
    clear: () => waiting.clear(),
  };
}

export function openStore({
  machineId,
  now,
  onChange = () => {},
}: {
  machineId: string;
  now: () => string;
  onChange?: () => void;
}) {
  const db = new DatabaseSync(":memory:", { enableForeignKeyConstraints: true });
  db.exec(tables);
  const unsent = createUnsent(onChange);

  function records<Schema extends z.ZodType>(schema: Schema, sql: string) {
    const statement = db.prepare(sql);
    return (...values: SQLInputValue[]): z.output<Schema>[] =>
      statement.all(...values).map(({ record }) => schema.parse(JSON.parse(String(record))));
  }

  function transaction<Result>(work: () => Result): Result {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = work();
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  const allProjects = records(projectSchema, "SELECT record FROM projects ORDER BY name");
  const projectById = records(projectSchema, "SELECT record FROM projects WHERE id = ?");
  const nameTaken = db.prepare("SELECT 1 FROM projects WHERE name = ? AND id <> ?");
  const writeProject = db.prepare(
    `INSERT INTO projects (id, name, record) VALUES (?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET name = excluded.name, record = excluded.record`,
  );
  const allTopics = records(topicSchema, "SELECT record FROM topics ORDER BY rowid DESC");
  const topicById = records(topicSchema, "SELECT record FROM topics WHERE id = ?");
  const topicBySlug = records(
    topicSchema,
    "SELECT record FROM topics WHERE project_id = ? AND slug = ?",
  );
  const writeTopic = db.prepare(
    `INSERT INTO topics (id, project_id, slug, record) VALUES (?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET record = excluded.record`,
  );
  const samplesIn = records(
    projectSamplesSchema,
    "SELECT record FROM samples WHERE project_id = ? ORDER BY rowid DESC",
  );
  const writeSamples = db.prepare(
    "INSERT OR REPLACE INTO samples (project_id, area, record) VALUES (?, ?, ?)",
  );
  const writePart = db.prepare(
    `INSERT INTO topic_parts (topic_id, part, id, position, record) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (topic_id, part, id)
     DO UPDATE SET position = excluded.position, record = excluded.record
     WHERE position <> excluded.position OR record <> excluded.record`,
  );
  const removePart = db.prepare(
    "DELETE FROM topic_parts WHERE topic_id = ? AND part = ? AND id = ?",
  );

  const readPart = db.prepare(
    "SELECT position, record FROM topic_parts WHERE topic_id = ? AND part = ? AND id = ?",
  );
  const deleteProject = db.prepare("DELETE FROM projects WHERE id = ?");
  const deleteTopic = db.prepare("DELETE FROM topics WHERE id = ?");

  function part<Value>(name: ReviewPartName, schema: z.ZodType<Value>): Part<Value> {
    function changed(topicId: string, id: string) {
      unsent.touch(topicId, { part: name, id });
      if (changing !== topicId) saveVersion(topic(topicId));
    }
    const where = `FROM topic_parts WHERE topic_id = ? AND part = '${name}'`;
    const list = records(schema, `SELECT record ${where} ORDER BY position, rowid`);
    const find = records(schema, `SELECT record ${where} AND id = ?`);
    return {
      list: (topicId) => list(topicId),
      find: (topicId, id) => find(topicId, id)[0],
      save(topicId, id, position, value) {
        const record = JSON.stringify(schema.parse(value));
        const { changes } = writePart.run(topicId, name, id, position, record);
        if (changes > 0) changed(topicId, id);
      },
      remove(topicId, id) {
        const { changes } = removePart.run(topicId, name, id);
        if (changes > 0) changed(topicId, id);
        return changes > 0;
      },
    };
  }

  function project(id: string): Project {
    const [found] = projectById(id);
    if (!found) throw new DaemonError("not_found");
    return found;
  }

  function topic(id: string): Topic {
    const [found] = topicById(id);
    if (!found) throw new DaemonError("not_found");
    return found;
  }

  function saveTopic(value: Topic) {
    const checked = topicSchema.parse(value);
    writeTopic.run(checked.id, checked.projectId, checked.slug, JSON.stringify(checked));
    unsent.touch(checked.id);
    return checked;
  }

  const saveVersion = (value: Topic) => saveTopic({ ...value, version: value.version + 1 });

  let changing: string | undefined;

  const saveProject = (value: Project) =>
    writeProject.run(value.id, value.name, JSON.stringify(projectSchema.parse(value)));

  const saveSamples = (projectId: string, look: ProjectSamples) =>
    writeSamples.run(projectId, look.area, JSON.stringify(projectSamplesSchema.parse(look)));

  const clear = () => {
    db.exec("DELETE FROM projects");
    unsent.clear();
  };

  return {
    machineId,
    load({ projects, samples, topics }: KeptReviews, partsOf: ReadonlyMap<string, ReviewPart[]>) {
      transaction(() => {
        clear();
        for (const one of projects) saveProject(one);
        for (const { projectId, ...look } of samples.toReversed()) saveSamples(projectId, look);
        for (const one of topics.toReversed()) {
          saveTopic(one);
          for (const { part: name, id, position, record } of partsOf.get(one.id) ?? []) {
            writePart.run(one.id, name, id, position, JSON.stringify(record));
          }
        }
      });
      unsent.clear();
    },
    clear,
    unsent: () => unsent.take(),
    putBack: (all: readonly Unsent[]) => {
      for (const one of all) unsent.add(one);
    },
    partNamed({ part: name, id }: PartName, topicId: string): ReviewPart | undefined {
      const found = readPart.get(topicId, name, id);
      if (!found) return undefined;
      const record = JSON.parse(String(found.record)) as ReviewPart["record"];
      return { part: name, id, position: Number(found.position), record };
    },
    projects: () => allProjects(),
    project,
    saveProject(value: Project) {
      if (nameTaken.get(value.name, value.id)) {
        const detail = `Another repository is called ${value.name}. Name this one with --project.`;
        throw new DaemonError("already_exists", detail);
      }
      saveProject(value);
      unsent.change({ of: "project", projectId: value.id });
      return value;
    },
    hasProject: (id: string) => projectById(id).length > 0,
    removeProject(id: string) {
      if (deleteProject.run(id).changes === 0) throw new DaemonError("not_found");
      unsent.change({ of: "project", projectId: id });
    },
    touchProject: (projectId: string) => unsent.change({ of: "project", projectId }),
    samples: (projectId: string) => samplesIn(projectId),
    saveSamples(projectId: string, value: ProjectSamples) {
      saveSamples(projectId, value);
      unsent.change({ of: "samples", projectId, area: value.area });
    },
    topics: () => allTopics(),
    topic,
    topicWithSlug: (projectId: string, slug: string): Topic | undefined =>
      topicBySlug(projectId, slug)[0],
    hasTopic: (id: string) => topicById(id).length > 0,
    addTopic: (value: Topic) => saveTopic(value),
    removeTopic(id: string) {
      if (deleteTopic.run(id).changes === 0) throw new DaemonError("not_found");
      unsent.change({ of: "gone", topicId: id });
    },
    changeTopic(id: string, change: (topic: Topic) => Partial<Topic> | void) {
      return transaction(() => {
        const before = topic(id);
        changing = id;
        try {
          return saveVersion({ ...before, updatedAt: now(), ...change(before) });
        } finally {
          changing = undefined;
        }
      });
    },
    explainers: part<Explainer>("explainer", explainerSchema),
    claims: part<Claim>("claim", claimSchema),
    comments: part<Comment>("comment", commentSchema),
    evidence: part<Evidence>("evidence", evidenceSchema),
    deliveries: part<Delivery>("delivery", deliverySchema),
    madeGroups: part<MadeGroups>("groups", madeGroupsSchema),
    changeSamples: part<ChangeSamples>("samples", changeSamplesSchema),
    ranges: part<ReviewedRange>("range", reviewedRangeSchema),
    reviewed: part<ReviewMark>("reviewed", reviewMarkSchema),
  };
}

export type Store = ReturnType<typeof openStore>;
