import { randomUUID } from "node:crypto";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import {
  claimSchema,
  commentSchema,
  conversationSchema,
  deliverySchema,
  evidenceSchema,
  explainerSchema,
  madeGroupsSchema,
  projectSchema,
  questionSchema,
  reviewedRangeSchema,
  reviewMarkSchema,
  topicSchema,
  type Claim,
  type Comment,
  type Conversation,
  type Delivery,
  type Evidence,
  type Explainer,
  type LiveEvent,
  type MadeGroups,
  type Project,
  type Question,
  type ReviewedRange,
  type ReviewMark,
  type Topic,
} from "@porcelain/contracts";
import type { z } from "zod";
import { DaemonError } from "./errors.ts";

const migrations = [
  `CREATE TABLE machine (id TEXT NOT NULL) STRICT;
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
   ) STRICT;`,
  `CREATE TABLE file_layouts (
     project_id TEXT PRIMARY KEY REFERENCES projects (id) ON DELETE CASCADE,
     record TEXT NOT NULL
   ) STRICT;`,
  `CREATE TABLE conversations (
     id TEXT PRIMARY KEY,
     project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
     record TEXT NOT NULL
   ) STRICT;
   CREATE TABLE questions (
     id TEXT PRIMARY KEY,
     conversation_id TEXT NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
     record TEXT NOT NULL
   ) STRICT;`,
];

function migrate(db: DatabaseSync) {
  const { user_version: done } = db.prepare("PRAGMA user_version").get() as {
    user_version: number;
  };
  for (const [index, script] of migrations.entries()) {
    if (index < done) continue;
    db.exec(`BEGIN; ${script} PRAGMA user_version = ${index + 1}; COMMIT;`);
  }
}

export interface Part<Value> {
  list(topicId: string): Value[];
  find(topicId: string, id: string): Value | undefined;
  save(topicId: string, id: string, position: number, value: Value): void;
  remove(topicId: string, id: string): boolean;
}

export function openStore(
  path: string,
  { now, publish }: { now: () => string; publish: (event: LiveEvent) => void },
) {
  const db = new DatabaseSync(path, { enableForeignKeyConstraints: true });
  db.exec("PRAGMA journal_mode = WAL");
  migrate(db);
  db.prepare("INSERT INTO machine (id) SELECT ? WHERE NOT EXISTS (SELECT 1 FROM machine)").run(
    randomUUID(),
  );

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
  const writePart = db.prepare(
    `INSERT INTO topic_parts (topic_id, part, id, position, record) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (topic_id, part, id)
     DO UPDATE SET position = excluded.position, record = excluded.record`,
  );
  const removePart = db.prepare(
    "DELETE FROM topic_parts WHERE topic_id = ? AND part = ? AND id = ?",
  );

  const latestConversation = records(
    conversationSchema,
    "SELECT record FROM conversations WHERE project_id = ? ORDER BY rowid DESC LIMIT 1",
  );
  const writeConversation = db.prepare(
    "INSERT INTO conversations (id, project_id, record) VALUES (?, ?, ?)",
  );
  const questionsIn = records(
    questionSchema,
    "SELECT record FROM questions WHERE conversation_id = ? ORDER BY rowid",
  );
  const writeQuestion = db.prepare(
    `INSERT INTO questions (id, conversation_id, record) VALUES (?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET record = excluded.record`,
  );

  function part<Value>(name: string, schema: z.ZodType<Value>): Part<Value> {
    const where = `FROM topic_parts WHERE topic_id = ? AND part = '${name}'`;
    const list = records(schema, `SELECT record ${where} ORDER BY position, rowid`);
    const find = records(schema, `SELECT record ${where} AND id = ?`);
    return {
      list: (topicId) => list(topicId),
      find: (topicId, id) => find(topicId, id)[0],
      save(topicId, id, position, value) {
        writePart.run(topicId, name, id, position, JSON.stringify(schema.parse(value)));
      },
      remove: (topicId, id) => removePart.run(topicId, name, id).changes > 0,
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
    return checked;
  }

  function announce({ id, version, headSha }: Topic) {
    publish({ type: "topic.updated", topicId: id, version, headSha });
  }

  return {
    machineId: String(db.prepare("SELECT id FROM machine").get()?.id),
    projects: () => allProjects(),
    project,
    saveProject(value: Project) {
      if (nameTaken.get(value.name, value.id)) {
        const detail = `Another repository is called ${value.name}. Name this one with --project.`;
        throw new DaemonError("already_exists", detail);
      }
      writeProject.run(value.id, value.name, JSON.stringify(projectSchema.parse(value)));
      publish({ type: "project.updated", projectId: value.id });
      return value;
    },
    topics: () => allTopics(),
    topic,
    topicWithSlug: (projectId: string, slug: string): Topic | undefined =>
      topicBySlug(projectId, slug)[0],
    addTopic(value: Topic) {
      const added = saveTopic(value);
      announce(added);
      return added;
    },
    changeTopic(id: string, change: (topic: Topic) => Partial<Topic> | void) {
      const changed = transaction(() => {
        const before = topic(id);
        const changes = change(before);
        return saveTopic({
          ...before,
          ...changes,
          version: before.version + 1,
          updatedAt: now(),
        });
      });
      announce(changed);
      return changed;
    },
    explainers: part<Explainer>("explainer", explainerSchema),
    claims: part<Claim>("claim", claimSchema),
    comments: part<Comment>("comment", commentSchema),
    evidence: part<Evidence>("evidence", evidenceSchema),
    deliveries: part<Delivery>("delivery", deliverySchema),
    madeGroups: part<MadeGroups>("groups", madeGroupsSchema),
    conversationIn: (projectId: string): Conversation | undefined =>
      latestConversation(projectId)[0],
    startConversation(value: Conversation) {
      const record = JSON.stringify(conversationSchema.parse(value));
      writeConversation.run(value.id, value.projectId, record);
      publish({ type: "conversation.updated", projectId: value.projectId });
      return value;
    },
    questions: (conversationId: string) => questionsIn(conversationId),
    saveQuestion(projectId: string, value: Question) {
      const record = JSON.stringify(questionSchema.parse(value));
      writeQuestion.run(value.id, value.conversationId, record);
      publish({ type: "conversation.updated", projectId });
    },
    ranges: part<ReviewedRange>("range", reviewedRangeSchema),
    reviewed: part<ReviewMark>("reviewed", reviewMarkSchema),
    close: () => db.close(),
  };
}

export type Store = ReturnType<typeof openStore>;
