import type { DeviceStore, ReminderDevice } from "@capshug/server/domain";

export function localDevices(doseIdsInStore: () => string[]) {
  let devices: ReminderDevice[] = [];
  let alarms: { deviceId: string; doseId: string }[] = [];

  const deviceStore: DeviceStore = {
    devices: async () => devices,
    async saveDevice(device) {
      const others = devices.filter(({ pushToken }) => pushToken !== device.pushToken);
      devices = others.some(({ id }) => id === device.id)
        ? others.map((stored) => (stored.id === device.id ? device : stored))
        : [...others.filter(({ id }) => id !== device.id), device];
    },
    async removeDevice(_accountId, deviceId) {
      devices = devices.filter(({ id }) => id !== deviceId);
      alarms = alarms.filter((alarm) => alarm.deviceId !== deviceId);
    },
    async coverAlarms(_accountId, deviceId, doseIds) {
      if (!devices.some(({ id }) => id === deviceId)) return false;
      const known = new Set(doseIdsInStore());
      alarms = [
        ...alarms.filter((alarm) => alarm.deviceId !== deviceId),
        ...doseIds.filter((doseId) => known.has(doseId)).map((doseId) => ({ deviceId, doseId })),
      ];
      return true;
    },
  };

  return {
    deviceStore,
    alarmsOf: (deviceId: string) =>
      alarms.filter((alarm) => alarm.deviceId === deviceId).map(({ doseId }) => doseId),
    forgetDevices: () => {
      devices = [];
      alarms = [];
    },
  };
}
