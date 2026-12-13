import identity from "./identity.json" with { type: "json" };

export const { appleTeamId } = identity;
export const { bundleId, appGroup, scheme } =
  process.env.EXPO_PUBLIC_CAPSHUG_VARIANT === "preview" ? identity.preview : identity.store;
export const appLink = `${scheme}://`;
