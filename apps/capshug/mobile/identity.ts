import identity from "./identity.json" with { type: "json" };

const own =
  process.env.EXPO_PUBLIC_CAPSHUG_VARIANT === "preview" ? identity.preview : identity.production;

export const { appleTeamId } = identity;
export const { bundleId, appGroup } = own;
export const appLink = `${own.scheme}://`;
