import { MedicinesError, selfPerson, type SelfPersonContext } from "../medicines/domain.ts";
import type { Delivery, DueNotice, NoticeMove, ReminderDevice } from "./notices.pure.ts";

export interface SignedOutDevices {
  accountId: string;
  signedOut: string[];
  stillSignedIn: string[];
  unlistedSignedOut: boolean;
}

export interface PersonForDailyNotice {
  personId: string;
  person: string | null;
  accountId: string;
  timeZone: string;
  hasDevices: boolean;
  lowStockAlerts: boolean;
}

export interface PersonForMonthSummary {
  personId: string;
  accountId: string;
  timeZone: string;
  hasDevices: boolean;
  progressNotifications: boolean;
}

export interface PlanReminderAccount {
  nonArchived: number;
  receipt: { medicinesCount: number } | null;
  createdAt: string;
  timeZone: string;
}

export interface SentDelivery {
  deviceId: string;
  key: string;
  ticket: string;
}

export interface ReminderStore {
  devices(accountId: string): Promise<ReminderDevice[]>;
  saveDevice(device: ReminderDevice): Promise<void>;
  removeDevice(accountId: string, deviceId: string): Promise<void>;
  removeSignedOutDevices(devices: SignedOutDevices): Promise<void>;
  coverAlarms(accountId: string, deviceId: string, doseIds: string[]): Promise<boolean>;
  dueNotices(now: string, limit: number): Promise<DueNotice[]>;
  moveNotices(moves: NoticeMove[]): Promise<void>;
  activeDevices(accountIds: string[]): Promise<ReminderDevice[]>;
  coveredDoses(doseIds: string[]): Promise<Set<string>>;
  claim(deliveries: Delivery[], now: string): Promise<Set<string>>;
  recordTickets(tickets: SentDelivery[]): Promise<void>;
  unreadReceipts(sentFrom: string, sentBefore: string, limit: number): Promise<SentDelivery[]>;
  receiptsRead(read: Pick<SentDelivery, "deviceId" | "key">[]): Promise<void>;
  disable(deviceIds: string[], now: string): Promise<void>;
  forgetDeliveriesBefore(before: string): Promise<void>;
  peopleForDailyNotices(now: string, limit: number): Promise<PersonForDailyNotice[]>;
  setNextDailyNotices(next: { personId: string; at: string }[]): Promise<void>;
  peopleForMonthSummaries(now: string, limit: number): Promise<PersonForMonthSummary[]>;
  setNextMonthSummaries(next: { personId: string; at: string }[]): Promise<void>;
  preferences(accountId: string): Promise<ReminderPreferences | undefined>;
  setPreferences(accountId: string, changes: Partial<ReminderPreferences>): Promise<void>;
  planReminderAccount(accountId: string): Promise<PlanReminderAccount | undefined>;
}

export type DeviceStore = Pick<
  ReminderStore,
  "devices" | "saveDevice" | "removeDevice" | "coverAlarms"
>;

export type Device = Omit<ReminderDevice, "accountId" | "pushToken">;

export type RegisterDevice = Pick<
  ReminderDevice,
  "id" | "pushToken" | "platform" | "language" | "criticalAlertsEnabled"
> & { reminderVerbs?: ReminderDevice["reminderVerbs"] };

export interface DevicesContext {
  reminders: DeviceStore;
  accountId: string;
  now(): string;
}

function deviceOf(device: ReminderDevice): Device {
  return {
    id: device.id,
    platform: device.platform,
    language: device.language,
    criticalAlertsEnabled: device.criticalAlertsEnabled,
    reminderVerbs: device.reminderVerbs,
    disabledAt: device.disabledAt,
    createdAt: device.createdAt,
    updatedAt: device.updatedAt,
  };
}

export async function listDevices(context: DevicesContext): Promise<Device[]> {
  const devices = await context.reminders.devices(context.accountId);
  return devices.map(deviceOf);
}

export async function registerDevice(
  context: DevicesContext,
  input: RegisterDevice,
): Promise<Device> {
  const now = context.now();
  const known = (await context.reminders.devices(context.accountId)).find(
    ({ id }) => id === input.id,
  );
  await context.reminders.saveDevice({
    ...input,
    reminderVerbs: input.reminderVerbs ?? ["take"],
    accountId: context.accountId,
    disabledAt: null,
    createdAt: known?.createdAt ?? now,
    updatedAt: now,
  });
  const saved = (await context.reminders.devices(context.accountId)).find(
    ({ id }) => id === input.id,
  );
  if (!saved) throw new MedicinesError("device_not_found");
  return deviceOf(saved);
}

export async function removeDevice(context: DevicesContext, deviceId: string) {
  await context.reminders.removeDevice(context.accountId, deviceId);
}

export async function reportAlarms(context: DevicesContext, deviceId: string, doseIds: string[]) {
  const covered = await context.reminders.coverAlarms(context.accountId, deviceId, [
    ...new Set(doseIds),
  ]);
  if (!covered) throw new MedicinesError("device_not_found");
}

export interface ReminderPreferences {
  lowStockAlerts: boolean;
  progressNotifications: boolean;
}

const defaultReminderPreferences: ReminderPreferences = {
  lowStockAlerts: true,
  progressNotifications: true,
};

export type PreferenceStore = Pick<ReminderStore, "preferences" | "setPreferences">;

export interface PreferencesContext extends SelfPersonContext {
  reminders: PreferenceStore;
}

export async function reminderPreferences(
  context: PreferencesContext,
): Promise<ReminderPreferences> {
  return (await context.reminders.preferences(context.accountId)) ?? defaultReminderPreferences;
}

export async function updateReminderPreferences(
  context: PreferencesContext,
  input: Partial<ReminderPreferences>,
  timeZone: string | undefined,
): Promise<ReminderPreferences> {
  const changes = Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined),
  ) as Partial<ReminderPreferences>;
  if (Object.keys(changes).length > 0) {
    await selfPerson(context, timeZone);
    await context.reminders.setPreferences(context.accountId, changes);
  }
  return reminderPreferences(context);
}
