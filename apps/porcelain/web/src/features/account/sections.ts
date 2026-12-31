import type { AccountSection as SharedAccountSection } from "@quintal/auth/web";

const ownAccountSections = ["computers", "projects", "preferences"] as const;

export type OwnAccountSection = (typeof ownAccountSections)[number];

export type AccountSection = SharedAccountSection<OwnAccountSection>;

export const accountSections = [
  "profile",
  "security",
  ...ownAccountSections,
] as const satisfies readonly AccountSection[];
