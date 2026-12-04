export { createAuth, type Auth, type AuthOptions } from "./auth.ts";
export type { AccountEmail, SendAccountEmail } from "./email.ts";
export { authRoute, type AuthDependencies } from "./routes/auth.ts";
export { accountStore } from "./store.ts";
export { account, session, twoFactor, user, verification } from "./tables.ts";
