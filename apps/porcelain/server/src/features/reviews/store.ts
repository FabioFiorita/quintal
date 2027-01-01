import {
  claimSchema,
  commentSchema,
  evidenceSchema,
  explainerSchema,
  listedSchema,
  projectSamplesSchema,
  projectSchema,
  topicDetailOf,
  topicSchema,
  type ChangeSide,
  type Explainer,
  type KeepTopic,
  type Project,
  type ProjectSamples,
} from "@porcelain/contracts";
import { session } from "@quintal/auth/server";
import { and, asc, desc, eq, gt, inArray, isNotNull, ne, or, sql, sum } from "drizzle-orm";
import { drizzle, type AnyD1Database } from "drizzle-orm/d1";
import type { z } from "zod";
import { emptyFolder, readFrom, type Bucket } from "../../bucket.ts";
import { CloudError } from "../../errors.ts";
import { computers } from "../computers/tables.ts";
import { projects, samples, topicFiles, topicParts, topics } from "./tables.ts";

const mebibyte = 1024 * 1024;
const largestFile = 95 * mebibyte;
const filesPerAccount = 2048 * mebibyte;

export interface Owner {
  accountId: string;
  machineId: string;
}

export type ReviewService = ReturnType<typeof reviewService>;

const read = <Schema extends z.ZodType>(schema: Schema, { record }: { record: string }) =>
  schema.parse(JSON.parse(record));

const keptAsListed = ({ record, listed }: { record: string; listed: string }) => ({
  ...read(topicSchema, { record }),
  ...read(listedSchema, { record: listed }),
});

export function reviewService(binding: AnyD1Database, bucket: Bucket) {
  const db = drizzle(binding);
  const folderOf = (accountId: string, topicId: string) => `${accountId}/${topicId}/`;

  const ownProject = ({ accountId, machineId }: Owner, projectId: string) =>
    and(
      eq(projects.id, projectId),
      eq(projects.accountId, accountId),
      eq(projects.machineId, machineId),
    );

  async function requireProject(owner: Owner, projectId: string) {
    const [found] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(ownProject(owner, projectId));
    if (!found) throw new CloudError("not_found");
  }

  async function requireTopic({ accountId, machineId }: Owner, topicId: string) {
    const [found] = await db
      .select({ projectId: topics.projectId })
      .from(topics)
      .innerJoin(projects, eq(projects.id, topics.projectId))
      .where(
        and(
          eq(topics.id, topicId),
          eq(topics.accountId, accountId),
          eq(projects.machineId, machineId),
        ),
      );
    if (!found) throw new CloudError("not_found");
  }

  async function partsOf(topicId: string) {
    return db
      .select()
      .from(topicParts)
      .where(eq(topicParts.topicId, topicId))
      .orderBy(asc(topicParts.position), asc(sql`${topicParts}.rowid`));
  }

  async function onePart(topicId: string, part: "evidence" | "explainer", id: string) {
    const [found] = await db
      .select({ record: topicParts.record })
      .from(topicParts)
      .where(
        and(eq(topicParts.topicId, topicId), eq(topicParts.part, part), eq(topicParts.id, id)),
      );
    if (!found) throw new CloudError("not_found");
    return found;
  }

  async function remove(accountId: string, topicId: string) {
    await emptyFolder(bucket, folderOf(accountId, topicId));
    await db.delete(topics).where(and(eq(topics.id, topicId), eq(topics.accountId, accountId)));
  }

  async function removeProject(accountId: string, projectId: string) {
    const own = await db
      .select({ id: topics.id })
      .from(topics)
      .where(and(eq(topics.projectId, projectId), eq(topics.accountId, accountId)));
    await Promise.all(own.map(({ id }) => emptyFolder(bucket, folderOf(accountId, id))));
    await db
      .delete(projects)
      .where(and(eq(projects.id, projectId), eq(projects.accountId, accountId)));
  }

  return {
    async load({ accountId, machineId }: Owner) {
      const ownRows = and(eq(projects.accountId, accountId), eq(projects.machineId, machineId));
      const [projectRows, sampleRows, topicRows] = await db.batch([
        db.select({ record: projects.record }).from(projects).where(ownRows),
        db
          .select({ projectId: samples.projectId, record: samples.record })
          .from(samples)
          .innerJoin(projects, eq(projects.id, samples.projectId))
          .where(ownRows)
          .orderBy(desc(samples.lookedAt)),
        db
          .select({ record: topics.record })
          .from(topics)
          .innerJoin(projects, eq(projects.id, topics.projectId))
          .where(ownRows)
          .orderBy(desc(topics.createdAt)),
      ]);
      return {
        projects: projectRows.map((row) => read(projectSchema, row)),
        samples: sampleRows.map((row) => ({
          ...read(projectSamplesSchema, row),
          projectId: row.projectId,
        })),
        topics: topicRows.map((row) => read(topicSchema, row)),
      };
    },
    async parts(owner: Owner, topicId: string) {
      await requireTopic(owner, topicId);
      return (await partsOf(topicId)).map(({ part, id, position, record }) => ({
        part,
        id,
        position,
        record: JSON.parse(record) as Record<string, unknown>,
      }));
    },
    async keepProject(owner: Owner, project: Project, changedAt: string) {
      const kept = { record: JSON.stringify(project), changedAt };
      await db
        .insert(projects)
        .values({ ...owner, id: project.id, ...kept })
        .onConflictDoUpdate({
          target: projects.id,
          set: kept,
          setWhere: ownProject(owner, project.id),
        });
      await requireProject(owner, project.id);
    },
    async keepSamples(owner: Owner, projectId: string, look: ProjectSamples, changedAt: string) {
      await requireProject(owner, projectId);
      const kept = { lookedAt: look.lookedAt, record: JSON.stringify(look) };
      await db.batch([
        db
          .insert(samples)
          .values({ projectId, area: look.area, ...kept })
          .onConflictDoUpdate({ target: [samples.projectId, samples.area], set: kept }),
        db.update(projects).set({ changedAt }).where(eq(projects.id, projectId)),
      ]);
    },
    async keepTopic(owner: Owner, { topic, listed, saved, removed }: KeepTopic) {
      const { id, projectId, version, headSha, createdAt } = topic;
      await requireProject(owner, projectId);
      const { accountId } = owner;
      const kept = {
        version,
        headSha,
        record: JSON.stringify(topic),
        listed: JSON.stringify(listed),
      };
      const named = sql`(select value->>'part', value->>'id' from json_each(${JSON.stringify(removed)}))`;
      const [known] = await db
        .select({ projectId: topics.projectId, record: topics.record, listed: topics.listed })
        .from(topics)
        .where(eq(topics.id, id));
      if (known && known.projectId !== projectId) throw new CloudError("not_found");
      await db.batch([
        db
          .insert(topics)
          .values({ id, accountId, projectId, createdAt, ...kept })
          .onConflictDoUpdate({ target: topics.id, set: kept }),
        db
          .delete(topicParts)
          .where(
            and(
              eq(topicParts.topicId, id),
              sql`(${topicParts.part}, ${topicParts.id}) in ${named}`,
            ),
          ),
        db
          .insert(topicParts)
          .select(
            sql`select ${id}, value->>'part', value->>'id', value->>'position', value->>'record'
              from json_each(${JSON.stringify(saved)}) where true`,
          )
          .onConflictDoUpdate({
            target: [topicParts.topicId, topicParts.part, topicParts.id],
            set: { position: sql`excluded.position`, record: sql`excluded.record` },
          }),
      ]);
      return known && keptAsListed(known);
    },
    async removeOwnProject(owner: Owner, projectId: string) {
      await requireProject(owner, projectId);
      await removeProject(owner.accountId, projectId);
    },
    async removeOwn(owner: Owner, topicId: string) {
      await requireTopic(owner, topicId);
      await remove(owner.accountId, topicId);
    },
    async keepFile(
      owner: Owner,
      topicId: string,
      {
        name,
        type,
        size,
        body,
      }: { name: string; type: string; size: number; body: ReadableStream },
    ) {
      await requireTopic(owner, topicId);
      if (size > largestFile) throw new CloudError("file_too_large");
      const [held] = await db
        .select({ size: sum(topicFiles.size).mapWith(Number) })
        .from(topicFiles)
        .innerJoin(topics, eq(topics.id, topicFiles.topicId))
        .where(
          and(
            eq(topics.accountId, owner.accountId),
            or(ne(topicFiles.topicId, topicId), ne(topicFiles.name, name)),
          ),
        );
      if ((held?.size ?? 0) + size > filesPerAccount) throw new CloudError("storage_full");
      const key = folderOf(owner.accountId, topicId) + name;
      await bucket.put(key, body, { httpMetadata: { contentType: type } });
      await db
        .insert(topicFiles)
        .values({ topicId, name, size })
        .onConflictDoUpdate({ target: [topicFiles.topicId, topicFiles.name], set: { size } });
    },
    async removeFiles(owner: Owner, topicId: string, names: string[]) {
      await requireTopic(owner, topicId);
      const kept = folderOf(owner.accountId, topicId);
      const folders = names.filter((name) => name.endsWith("/"));
      const files = names.filter((name) => !name.endsWith("/"));
      for (const folder of folders) await emptyFolder(bucket, kept + folder);
      if (files.length > 0) await bucket.delete(files.map((name) => kept + name));
      const inFolders = folders.map(
        (folder) => sql`substr(${topicFiles.name}, 1, ${folder.length}) = ${folder}`,
      );
      const listed = sql`(select value from json_each(${JSON.stringify(files)}))`;
      await db
        .delete(topicFiles)
        .where(
          and(eq(topicFiles.topicId, topicId), or(inArray(topicFiles.name, listed), ...inFolders)),
        );
    },

    async projects(accountId: string) {
      const rows = await db
        .select({ record: projects.record })
        .from(projects)
        .where(eq(projects.accountId, accountId));
      return rows
        .map((row) => read(projectSchema, row))
        .sort((one, other) => one.name.localeCompare(other.name));
    },
    async topics(accountId: string) {
      const rows = await db
        .select({ record: topics.record, listed: topics.listed })
        .from(topics)
        .where(eq(topics.accountId, accountId))
        .orderBy(desc(topics.createdAt));
      return rows.map(keptAsListed);
    },
    async news(accountId: string) {
      const [projectRows, topicRows] = await db.batch([
        db
          .select({ projectId: projects.id, changedAt: projects.changedAt })
          .from(projects)
          .where(eq(projects.accountId, accountId)),
        db
          .select({ topicId: topics.id, version: topics.version, headSha: topics.headSha })
          .from(topics)
          .where(eq(topics.accountId, accountId)),
      ]);
      return { projects: projectRows, topics: topicRows };
    },
    async topic(accountId: string, topicId: string) {
      const [found] = await db
        .select({ record: topics.record, listed: topics.listed, project: projects.record })
        .from(topics)
        .innerJoin(projects, eq(projects.id, topics.projectId))
        .where(and(eq(topics.id, topicId), eq(topics.accountId, accountId)));
      if (!found) throw new CloudError("not_found");
      const rows = await partsOf(topicId);
      const all = <Schema extends z.ZodType>(name: string, schema: Schema) =>
        rows.filter(({ part }) => part === name).map((row) => read(schema, row));
      return topicDetailOf({
        topic: read(topicSchema, found),
        project: read(projectSchema, { record: found.project }),
        merged: read(listedSchema, { record: found.listed }).merged,
        explainers: all("explainer", explainerSchema),
        claims: all("claim", claimSchema),
        evidence: all("evidence", evidenceSchema),
        comments: all("comment", commentSchema),
      });
    },
    async computerWith(
      accountId: string,
      { topicId, projectId }: Partial<Record<"topicId" | "projectId", string>>,
    ) {
      const [found] = await db
        .select({ id: computers.id, host: computers.host })
        .from(projects)
        .leftJoin(topics, eq(topics.projectId, projects.id))
        .leftJoin(
          computers,
          and(
            eq(computers.accountId, projects.accountId),
            eq(computers.machineId, projects.machineId),
            isNotNull(computers.secretHash),
          ),
        )
        .where(
          and(
            eq(projects.accountId, accountId),
            topicId === undefined ? eq(projects.id, projectId ?? "") : eq(topics.id, topicId),
          ),
        )
        .limit(1);
      if (!found) throw new CloudError("not_found");
      const { id, host } = found;
      return id === null || host === null ? undefined : { id, host };
    },
    remove,
    removeProject,
    async shownTo(sessionId: string, topicId: string, now: string) {
      const [found] = await db
        .select({ accountId: topics.accountId })
        .from(topics)
        .innerJoin(session, eq(session.userId, topics.accountId))
        .where(
          and(
            eq(topics.id, topicId),
            eq(session.id, sessionId),
            gt(session.expiresAt, new Date(now)),
          ),
        );
      if (!found) throw new CloudError("not_found");
      return found.accountId;
    },
    async mediaName(topicId: string, evidenceId: string, side: ChangeSide, poster: boolean) {
      const evidence = read(evidenceSchema, await onePart(topicId, "evidence", evidenceId));
      const name = poster ? evidence[side]?.posterPath : evidence[side]?.path;
      if (name === undefined) throw new CloudError("not_found");
      return name;
    },
    explainer: async (topicId: string, kind: Explainer["kind"]) =>
      read(explainerSchema, await onePart(topicId, "explainer", kind)),
    async file(accountId: string, topicId: string, name: string, asked: Headers) {
      const found = await readFrom(bucket, folderOf(accountId, topicId) + name, asked);
      if (!found) throw new CloudError("not_found");
      return found;
    },
    removeAll: (accountId: string) => emptyFolder(bucket, `${accountId}/`),
  };
}
