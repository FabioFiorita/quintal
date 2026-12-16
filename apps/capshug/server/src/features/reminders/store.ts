import {
  and,
  asc,
  eq,
  exists,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { drizzle } from "drizzle-orm/d1";
import { user } from "@quintal/auth/server";
import { boundParametersPerQuery, chunks } from "../doses/store.ts";
import { legacyImports } from "../imports/tables.ts";
import { doses } from "../doses/tables.ts";
import { medicines, pauses, people, schedules, stockMovements } from "../medicines/tables.ts";
import type { ReminderStore } from "./domain.ts";
import { deliveryId } from "./notices.pure.ts";
import { alarmCoverage, deliveries, devices } from "./tables.ts";

const deviceColumns = {
  id: devices.id,
  accountId: devices.accountId,
  pushToken: devices.pushToken,
  platform: devices.platform,
  language: devices.language,
  criticalAlertsEnabled: devices.criticalAlertsEnabled,
  reminderVerbs: devices.reminderVerbs,
  disabledAt: devices.disabledAt,
  createdAt: devices.createdAt,
  updatedAt: devices.updatedAt,
};

async function runBatch(db: ReturnType<typeof drizzle>, statements: BatchItem<"sqlite">[]) {
  const [first, ...rest] = statements;
  if (first) await db.batch([first, ...rest]);
}

export function reminderStore(binding: D1Database): ReminderStore {
  const db = drizzle(binding);

  return {
    async devices(accountId) {
      return db
        .select(deviceColumns)
        .from(devices)
        .where(eq(devices.accountId, accountId))
        .orderBy(asc(devices.sequence));
    },
    async saveDevice(device) {
      const { id, accountId, pushToken } = device;
      await db.batch([
        db.delete(devices).where(and(eq(devices.pushToken, pushToken), ne(devices.id, id))),
        db.delete(alarmCoverage).where(
          and(
            eq(alarmCoverage.deviceId, id),
            exists(
              db
                .select({ id: devices.id })
                .from(devices)
                .where(and(eq(devices.id, id), ne(devices.accountId, accountId))),
            ),
          ),
        ),
        db
          .insert(devices)
          .values(device)
          .onConflictDoUpdate({
            target: devices.id,
            set: {
              accountId,
              pushToken,
              platform: device.platform,
              language: device.language,
              criticalAlertsEnabled: device.criticalAlertsEnabled,
              reminderVerbs: device.reminderVerbs,
              disabledAt: null,
              updatedAt: device.updatedAt,
            },
          }),
      ]);
    },
    async removeDevice(accountId, deviceId) {
      await db
        .delete(devices)
        .where(and(eq(devices.id, deviceId), eq(devices.accountId, accountId)));
    },
    async removeSignedOutDevices({ accountId, signedOut, stillSignedIn, unlistedSignedOut }) {
      const left = signedOut.length > 0 ? inArray(devices.id, signedOut) : undefined;
      const unclaimed = unlistedSignedOut
        ? stillSignedIn.length > 0
          ? notInArray(devices.id, stillSignedIn)
          : isNotNull(devices.id)
        : undefined;
      const which = or(left, unclaimed);
      if (!which) return;
      await db.delete(devices).where(and(eq(devices.accountId, accountId), which));
    },
    async coverAlarms(accountId, deviceId, doseIds) {
      const [device] = await db
        .select({ id: devices.id })
        .from(devices)
        .where(and(eq(devices.id, deviceId), eq(devices.accountId, accountId)));
      if (!device) return false;
      await runBatch(db, [
        db.delete(alarmCoverage).where(eq(alarmCoverage.deviceId, deviceId)),
        ...chunks(doseIds, boundParametersPerQuery - 2).map((ids) =>
          db
            .insert(alarmCoverage)
            .select(
              db
                .select({ deviceId: sql`${deviceId}`.as("device_id"), doseId: doses.id })
                .from(doses)
                .innerJoin(medicines, eq(medicines.id, doses.medicineId))
                .innerJoin(people, eq(people.id, medicines.personId))
                .where(and(inArray(doses.id, ids), eq(people.accountId, accountId))),
            )
            .onConflictDoNothing(),
        ),
      ]);
      return true;
    },
    async dueNotices(now, limit) {
      const pauseInForce = exists(
        db
          .select({ id: pauses.id })
          .from(pauses)
          .where(
            and(
              eq(pauses.medicineId, medicines.id),
              lte(pauses.startsAt, now),
              or(isNull(pauses.endsAt), gt(pauses.endsAt, now)),
            ),
          ),
      );
      const stockTotal = sql`(select coalesce(sum(${stockMovements.quantity}), 0) from ${stockMovements} where ${stockMovements.medicineId} = ${medicines.id})`;
      const open = inArray(doses.status, ["pending", "missed"]);
      const accountTimes = db
        .select({ at: doses.nextNotifyAt, accountId: people.accountId })
        .from(doses)
        .innerJoin(medicines, eq(medicines.id, doses.medicineId))
        .innerJoin(people, eq(people.id, medicines.personId))
        .where(and(lte(doses.nextNotifyAt, now), open))
        .orderBy(asc(doses.nextNotifyAt), asc(people.accountId))
        .limit(limit);
      const rows = await db
        .select({
          doseId: doses.id,
          version: doses.version,
          accountId: people.accountId,
          medicineId: medicines.id,
          name: medicines.name,
          form: medicines.form,
          unit: medicines.unit,
          amount: doses.amount,
          timeZone: people.timeZone,
          alert: medicines.alert,
          dueAt: doses.dueAt,
          missedAt: doses.missedAfter,
          scheduleKind: schedules.kind,
          nextDoseAt: sql<string | null>`(select min(upcoming.due_at) from doses upcoming
            where upcoming.medicine_id = ${doses.medicineId} and upcoming.status = 'pending'
              and upcoming.due_at > ${doses.dueAt})`,
          nextNotifyAt: doses.nextNotifyAt,
          snoozedUntil: doses.snoozedUntil,
          takeable: sql<number>`${and(
            ne(medicines.status, "archived"),
            sql`not ${pauseInForce}`,
            or(isNull(medicines.courseEndsAt), gt(medicines.courseEndsAt, now)),
            or(
              isNull(medicines.courseEndsAtStock),
              eq(medicines.countsStock, false),
              sql`round(${stockTotal} * 1000) / 1000 > ${medicines.courseEndsAtStock}`,
            ),
          )}`.mapWith(Boolean),
        })
        .from(doses)
        .innerJoin(medicines, eq(medicines.id, doses.medicineId))
        .innerJoin(people, eq(people.id, medicines.personId))
        .leftJoin(schedules, eq(schedules.id, doses.scheduleId))
        .where(and(open, sql`(${doses.nextNotifyAt}, ${people.accountId}) in ${accountTimes}`))
        .orderBy(asc(doses.nextNotifyAt));
      return rows.flatMap(({ nextNotifyAt, ...row }) =>
        nextNotifyAt === null ? [] : [{ ...row, nextNotifyAt }],
      );
    },
    async moveNotices(moves) {
      const byChange = Map.groupBy(moves, ({ from, to }) => `${from} ${to}`);
      await runBatch(
        db,
        [...byChange.values()].flatMap((group) => {
          const [{ from, to } = { from: "", to: null }] = group;
          return chunks(
            group.map(({ doseId }) => doseId),
            boundParametersPerQuery - 2,
          ).map((ids) =>
            db
              .update(doses)
              .set({ nextNotifyAt: to })
              .where(and(inArray(doses.id, ids), eq(doses.nextNotifyAt, from))),
          );
        }),
      );
    },
    async activeDevices(accountIds) {
      const found = await Promise.all(
        chunks(accountIds, boundParametersPerQuery).map((ids) =>
          db
            .select(deviceColumns)
            .from(devices)
            .where(and(inArray(devices.accountId, ids), isNull(devices.disabledAt)))
            .orderBy(asc(devices.sequence)),
        ),
      );
      return found.flat();
    },
    async coveredDoses(doseIds) {
      const found = await Promise.all(
        chunks(doseIds, boundParametersPerQuery).map((ids) =>
          db
            .selectDistinct({ doseId: alarmCoverage.doseId })
            .from(alarmCoverage)
            .innerJoin(devices, eq(devices.id, alarmCoverage.deviceId))
            .where(and(inArray(alarmCoverage.doseId, ids), isNull(devices.disabledAt))),
        ),
      );
      return new Set(found.flat().map(({ doseId }) => doseId));
    },
    async claim(wanted, now) {
      const columns = 5;
      const claimed = await Promise.all(
        chunks(wanted, Math.floor(boundParametersPerQuery / columns)).map((part) =>
          db
            .insert(deliveries)
            .values(part.map((delivery) => ({ ...delivery, createdAt: now })))
            .onConflictDoNothing()
            .returning({ deviceId: deliveries.deviceId, key: deliveries.key }),
        ),
      );
      return new Set(claimed.flat().map(deliveryId));
    },
    async recordTickets(sent) {
      const parametersPerDelivery = 5;
      await runBatch(
        db,
        chunks(sent, Math.floor(boundParametersPerQuery / parametersPerDelivery)).map((part) =>
          db
            .update(deliveries)
            .set({
              ticket: sql`case ${sql.join(
                part.map(
                  ({ deviceId, key, ticket }) =>
                    sql`when ${deliveries.deviceId} = ${deviceId} and ${deliveries.key} = ${key} then ${ticket}`,
                ),
                sql` `,
              )} end`,
            })
            .where(
              or(
                ...part.map(({ deviceId, key }) =>
                  and(eq(deliveries.deviceId, deviceId), eq(deliveries.key, key)),
                ),
              ),
            ),
        ),
      );
    },
    async unreadReceipts(sentFrom, sentBefore, limit) {
      const unread = await db
        .select({ deviceId: deliveries.deviceId, key: deliveries.key, ticket: deliveries.ticket })
        .from(deliveries)
        .where(
          and(
            gte(deliveries.createdAt, sentFrom),
            lte(deliveries.createdAt, sentBefore),
            isNotNull(deliveries.ticket),
          ),
        )
        .orderBy(asc(deliveries.createdAt))
        .limit(limit);
      return unread.flatMap(({ ticket, ...delivery }) =>
        ticket === null ? [] : [{ ...delivery, ticket }],
      );
    },
    async receiptsRead(read) {
      await runBatch(
        db,
        chunks(read, Math.floor(boundParametersPerQuery / 2)).map((part) =>
          db
            .update(deliveries)
            .set({ ticket: null })
            .where(
              or(
                ...part.map(({ deviceId, key }) =>
                  and(eq(deliveries.deviceId, deviceId), eq(deliveries.key, key)),
                ),
              ),
            ),
        ),
      );
    },
    async disable(deviceIds, now) {
      await runBatch(
        db,
        chunks(deviceIds, boundParametersPerQuery - 2).map((ids) =>
          db
            .update(devices)
            .set({ disabledAt: now, updatedAt: now })
            .where(and(inArray(devices.id, ids), isNull(devices.disabledAt))),
        ),
      );
    },
    async forgetDeliveriesBefore(before) {
      await db.delete(deliveries).where(lt(deliveries.createdAt, before));
    },
    async peopleForDailyNotices(now, limit) {
      return db
        .select({
          personId: people.id,
          accountId: people.accountId,
          timeZone: people.timeZone,
          lowStockAlerts: people.lowStockAlerts,
          hasDevices: exists(
            db
              .select({ id: devices.id })
              .from(devices)
              .where(and(eq(devices.accountId, people.accountId), isNull(devices.disabledAt))),
          ).mapWith(Boolean),
        })
        .from(people)
        .where(lte(people.nextDailyNoticeAt, now))
        .orderBy(asc(people.nextDailyNoticeAt))
        .limit(limit);
    },
    async setNextDailyNotices(next) {
      const byInstant = Map.groupBy(next, ({ at }) => at);
      await runBatch(
        db,
        [...byInstant].flatMap(([at, group]) =>
          chunks(
            group.map(({ personId }) => personId),
            boundParametersPerQuery - 1,
          ).map((ids) =>
            db.update(people).set({ nextDailyNoticeAt: at }).where(inArray(people.id, ids)),
          ),
        ),
      );
    },
    async peopleForMonthSummaries(now, limit) {
      return db
        .select({
          personId: people.id,
          accountId: people.accountId,
          timeZone: people.timeZone,
          progressNotifications: people.progressNotifications,
          hasDevices: exists(
            db
              .select({ id: devices.id })
              .from(devices)
              .where(and(eq(devices.accountId, people.accountId), isNull(devices.disabledAt))),
          ).mapWith(Boolean),
        })
        .from(people)
        .where(lte(people.nextMonthSummaryAt, now))
        .orderBy(asc(people.nextMonthSummaryAt))
        .limit(limit);
    },
    async setNextMonthSummaries(next) {
      const byInstant = Map.groupBy(next, ({ at }) => at);
      await runBatch(
        db,
        [...byInstant].flatMap(([at, group]) =>
          chunks(
            group.map(({ personId }) => personId),
            boundParametersPerQuery - 1,
          ).map((ids) =>
            db.update(people).set({ nextMonthSummaryAt: at }).where(inArray(people.id, ids)),
          ),
        ),
      );
    },
    async preferences(accountId) {
      const [person] = await db
        .select({
          lowStockAlerts: people.lowStockAlerts,
          progressNotifications: people.progressNotifications,
        })
        .from(people)
        .where(and(eq(people.accountId, accountId), eq(people.isSelf, true)));
      return person;
    },
    async planReminderAccount(accountId) {
      const [account] = await db
        .select({
          createdAt: user.createdAt,
          timeZone: people.timeZone,
          receipt: { medicinesCount: legacyImports.medicinesCount },
          nonArchived: sql<number>`(select count(*) from ${medicines} where ${medicines.personId} = ${people.id} and ${medicines.status} != 'archived')`,
        })
        .from(user)
        .innerJoin(people, and(eq(people.accountId, user.id), eq(people.isSelf, true)))
        .leftJoin(legacyImports, eq(legacyImports.accountId, user.id))
        .where(eq(user.id, accountId));
      return account && { ...account, createdAt: account.createdAt.toISOString() };
    },
    async setPreferences(accountId, changes) {
      await db
        .update(people)
        .set(changes)
        .where(and(eq(people.accountId, accountId), eq(people.isSelf, true)));
    },
  };
}
