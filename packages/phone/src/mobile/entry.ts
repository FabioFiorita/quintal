import { appEntry, type AppEntryFacts } from "./app-entry.ts";

export interface EntryFacts extends AppEntryFacts {
  readonly importing: boolean;
  readonly returning: boolean;
  readonly signedInHere: boolean;
  readonly newcomer: boolean;
  readonly returningSkipsWelcome: boolean;
}

export function entry({
  signedIn,
  verified,
  reachedAccount,
  importing,
  returning,
  signedInHere,
  newcomer,
  returningSkipsWelcome,
}: EntryFacts) {
  const imports = signedIn && verified && importing;
  const needsPlan = signedIn && verified && !imports && newcomer;
  const startsOver = needsPlan && !(returning && returningSkipsWelcome);
  const app = appEntry({
    signedIn,
    verified,
    reachedAccount: reachedAccount && (!verified || startsOver),
  });
  return {
    ...app,
    imports,
    newcomer: needsPlan,
    welcomesBack: !signedIn && returning && !signedInHere,
    reads: app.reads && !imports && !needsPlan,
    firstScreen:
      app.firstScreen !== "/"
        ? app.firstScreen
        : imports
          ? "/import"
          : needsPlan
            ? "/subscribe"
            : "/",
  };
}

export type Entry = ReturnType<typeof entry>;
