import type { Translate } from "@capshug/i18n";

export function switchedNotice(t: Translate, names: readonly string[]) {
  const [only] = names;
  return {
    title:
      names.length === 1 && only !== undefined
        ? t("reminders.alarmsSwitchedOne", { name: only })
        : t("reminders.alarmsSwitchedMany"),
    body: t("reminders.alarmsSwitchedWhy"),
  };
}
