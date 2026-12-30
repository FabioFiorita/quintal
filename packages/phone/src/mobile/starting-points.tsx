import type { DeviceStorage } from "@quintal/api/client";
import type { StartingPoints } from "@quintal/api/client/local";
import { ActionRow, LinkRow, Loading, Rows, Sheet, Text, useWhenReady } from "@quintal/ui/mobile";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { reloadAppAsync } from "expo";
import { registerDevMenuItems } from "expo-dev-client";
import { usePathname, useRouter, type Href } from "expo-router";
import {
  Suspense,
  use,
  useDeferredValue,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { Linking } from "react-native";

export interface StartingPointTools {
  readonly Gate: ComponentType<{ children: ReactNode }>;
  readonly OpenScreen: ComponentType;
  readonly Section: ComponentType;
}

const choosing = "?";

const isScreen = (path: string): path is Href & string => path.startsWith("/");

const shownPath = (screen: string) => screen.split("?")[0]?.replaceAll(/\/\([^)]+\)/g, "");

export function createStartingPoints<Setup>({
  points,
  prepare,
  startOver,
  storage,
  prefix,
}: {
  points: StartingPoints<Setup>;
  prepare: (refresh: () => Promise<void>) => Promise<Setup>;
  startOver: () => Promise<void>;
  storage: DeviceStorage;
  prefix: string;
}): StartingPointTools {
  const key = `${prefix}.development.starting-point`;
  const link = new RegExp(`^${prefix}://start(?:/([a-z0-9-]+))?/?$`);
  let ready: { name: string; screen: string | undefined } | undefined;

  async function takeAsked() {
    const asked = await storage.getItem(key);
    await storage.removeItem(key);
    return asked;
  }
  const asked = takeAsked();

  async function restartAt(name: string) {
    await startOver();
    await storage.setItem(key, name);
    await reloadAppAsync("Starting points");
  }

  Linking.addEventListener("url", ({ url }) => {
    const match = link.exec(url);
    if (match) void restartAt(match[1] ?? choosing);
  });
  void registerDevMenuItems([
    { name: "Starting points", callback: () => void restartAt(choosing) },
  ]);

  function Chosen({ children }: { children: ReactNode }) {
    const queryClient = useQueryClient();
    const name = use(asked);
    const [opened, setOpened] = useState(name === null);
    const start = useMutation({
      networkMode: "always",
      mutationFn: async (chosen: string) => {
        const point = points[chosen];
        if (!point) throw new Error(`No starting point is called ${chosen}.`);
        const setup = await prepare(() => queryClient.invalidateQueries());
        ready = { name: chosen, screen: (await point.open?.(setup)) ?? undefined };
        queryClient.removeQueries({ type: "inactive" });
        await queryClient.invalidateQueries();
      },
      onSuccess: () => setOpened(true),
    });
    const named = name === null || name === choosing ? undefined : name;
    useWhenReady(named, (chosen) => start.mutate(chosen));
    if (opened) return children;
    const waiting = start.isPending || (named !== undefined && start.isIdle);
    return (
      <>
        <Loading label="Starting points" />
        <Sheet open={!waiting} title="Starting points" onClose={() => setOpened(true)}>
          {start.error ? <Text variant="quiet">{start.error.message}</Text> : null}
          <Groups points={points} onChoose={(chosen) => start.mutate(chosen)} />
        </Sheet>
      </>
    );
  }

  return {
    Gate: ({ children }) => (
      <Suspense fallback={<Loading label="Starting points" />}>
        <Chosen>{children}</Chosen>
      </Suspense>
    ),
    OpenScreen() {
      const router = useRouter();
      const pathname = usePathname();
      const { name, screen } = ready ?? {};
      const isThere = screen === undefined || pathname === shownPath(screen);
      useWhenReady(screen, (path) => {
        if (isScreen(path)) router.navigate(path, { withAnchor: true });
      });
      const drawn = useDeferredValue(isThere ? name : undefined);
      useWhenReady(drawn, (opened) => {
        ready = undefined;
        console.info(`STARTING_POINT ${opened}`);
      });
      return null;
    },
    Section: () => (
      <Rows title="Starting points">
        <ActionRow label="Choose where to start" onPress={() => void restartAt(choosing)} />
      </Rows>
    ),
  };
}

function Groups<Setup>({
  points,
  onChoose,
}: {
  points: StartingPoints<Setup>;
  onChoose: (name: string) => void;
}) {
  const groups = Object.groupBy(Object.entries(points), ([, { group }]) => group);
  return Object.entries(groups).map(([group, inGroup = []]) => (
    <Rows key={group} title={group}>
      {inGroup.map(([name, { label, look }]) => (
        <LinkRow key={name} label={label} detail={look} onPress={() => onChoose(name)} />
      ))}
    </Rows>
  ));
}
