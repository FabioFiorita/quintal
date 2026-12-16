export type AlarmAccess = "unsupported" | "not_asked" | "denied" | "allowed";

export interface AlarmDose {
  readonly id: string;
  readonly version: number;
  readonly reviewAt?: string;
}

export interface PhoneAlarm {
  readonly id: string;
  readonly at: string;
  readonly title: string;
  readonly take: { readonly label: string; readonly doses: readonly AlarmDose[] } | null;
}

export interface AlarmClock {
  access(): Promise<AlarmAccess>;
  requestAccess(): Promise<AlarmAccess>;
  replace(alarms: readonly PhoneAlarm[]): Promise<string[]>;
  cancel(ids: readonly string[]): Promise<void>;
}

export const noAlarmClock: AlarmClock = {
  access: async () => "unsupported",
  requestAccess: async () => "unsupported",
  replace: async () => [],
  cancel: async () => {},
};
