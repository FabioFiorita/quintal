import identity from "./identity.json" with { type: "json" };

export const { appleTeamId } = identity;
export const { bundleId, appGroup, scheme } =
  process.env.EXPO_PUBLIC_CAPSHUG_VARIANT === "development"
    ? identity.development
    : identity.production;
export const appLink = `${scheme}://`;
