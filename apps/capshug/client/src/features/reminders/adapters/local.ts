import {
  alarmCoverageSchema,
  registerDeviceSchema,
  reminderPreferencesSchema,
  deviceSchema,
  devicesSchema,
  updateReminderPreferencesSchema,
  type AlarmCoverage,
  type RegisterDevice,
  type UpdateReminderPreferences,
  personTimeZoneSchema,
  type PersonTimeZone,
} from "@capshug/contracts";
import {
  followTimeZone,
  listDevices,
  registerDevice,
  reminderPreferences,
  removeDevice,
  reportAlarms,
  updateReminderPreferences,
} from "@capshug/server/domain";
import { stopIfAborted } from "@quintal/api/client/local";
import type { LocalSession } from "../../medicines/adapters/local.ts";
import { checked, parse } from "../../medicines/adapters/local-validation.ts";

export function localReminders({
  begin,
  context,
  devicesContext,
  deviceTimeZone,
  preferencesContext,
  refusing,
}: LocalSession) {
  return {
    async listDevices(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("listDevices");
      return checked(devicesSchema, await listDevices(devicesContext));
    },
    async registerDevice(input: RegisterDevice) {
      await begin("registerDevice");
      const device = parse(registerDeviceSchema, input);
      return checked(deviceSchema, await refusing(() => registerDevice(devicesContext, device)));
    },
    async removeDevice(deviceId: string) {
      await begin("removeDevice");
      await removeDevice(devicesContext, deviceId);
    },
    async reportAlarmCoverage(deviceId: string, input: AlarmCoverage) {
      await begin("reportAlarmCoverage");
      const { doseIds } = parse(alarmCoverageSchema, input);
      await refusing(() => reportAlarms(devicesContext, deviceId, doseIds));
    },
    async reminderPreferences(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("reminderPreferences");
      return checked(reminderPreferencesSchema, await reminderPreferences(preferencesContext));
    },
    async updateReminderPreferences(input: UpdateReminderPreferences) {
      await begin("updateReminderPreferences");
      const changes = parse(updateReminderPreferencesSchema, input);
      const timeZone = deviceTimeZone();
      return checked(
        reminderPreferencesSchema,
        await refusing(() => updateReminderPreferences(preferencesContext, changes, timeZone)),
      );
    },
    async followTimeZone(input: PersonTimeZone) {
      await begin("followTimeZone");
      const { timeZone } = parse(personTimeZoneSchema, input);
      return checked(personTimeZoneSchema, await refusing(() => followTimeZone(context, timeZone)));
    },
  };
}
