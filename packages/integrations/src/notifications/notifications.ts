export type NotificationPermission = "undetermined" | "granted" | "denied";

export interface PhoneNotifications {
  permission(): Promise<NotificationPermission>;
  requestPermission(): Promise<NotificationPermission>;
  getPushToken(): Promise<string | null>;
  openSystemSettings(): Promise<void>;
}

export interface OpeningNotifications<Push> extends PhoneNotifications {
  onOpen(listener: Listener<Push>): () => void;
}

export type ReadPush<Push> = (data: unknown) => Push | null;

type Listener<Value> = (value: Value) => Promise<void> | void;

const openActionId = "expo.modules.notifications.actions.DEFAULT";

export function openedPush<Push>(actionId: string, data: unknown, read: ReadPush<Push>) {
  return actionId === openActionId ? read(data) : null;
}

export function listeners<Value>() {
  const all = new Set<Listener<Value>>();
  return {
    add: (listener: Listener<Value>) => {
      all.add(listener);
      return () => {
        all.delete(listener);
      };
    },
    emit: async (value: Value) => {
      await Promise.all([...all].map(async (listener) => listener(value)));
    },
  };
}

export function openings<Push>() {
  const opened = listeners<Push>();
  let listening = 0;
  let waiting: Push | null = null;
  return {
    add: (listener: Listener<Push>) => {
      listening += 1;
      const stop = opened.add(listener);
      if (waiting !== null) {
        const push = waiting;
        waiting = null;
        void listener(push);
      }
      return () => {
        listening -= 1;
        stop();
      };
    },
    emit: async (push: Push) => {
      if (listening === 0) {
        waiting = push;
        return;
      }
      await opened.emit(push);
    },
  };
}
