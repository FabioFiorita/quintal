/**
 * Lines of test each package may have per line of code: what the cleanup of
 * December 2026 left, with room for a feature. A package not listed gets 0.5.
 * They only go down, except in a PR that moves code to another package, which
 * sets both again from what they hold after the move.
 */
export const testLinesPerCodeLine: Readonly<Record<string, number>> = {
  "apps/capshug/client": 0.94,
  "apps/capshug/contracts": 0.2,
  "apps/capshug/i18n": 0.22,
  "apps/capshug/mobile": 0.67,
  "apps/capshug/server": 0.97,
  "apps/capshug/site": 0.1,
  "apps/porcelain/desktop": 0.66,
  "apps/tastik/client": 1.13,
  "apps/tastik/contracts": 0.2,
  "apps/tastik/desktop": 3.81,
  "apps/tastik/i18n": 0.61,
  "apps/tastik/mobile": 0.7,
  "apps/tastik/server": 0.27,
  "apps/tastik/site": 0.1,
  "apps/tastik/web": 0.53,
  "packages/ai": 1.2,
  "packages/api": 0.92,
  "packages/apple": 0.59,
  "packages/auth": 0.85,
  "packages/desktop": 0.62,
  "packages/email": 1.03,
  "packages/i18n": 0.39,
  "packages/import": 0.6,
  "packages/integrations": 0.85,
  "packages/landing": 0.2,
  "packages/mobile-testing": 0.2,
  "packages/onboarding": 0.77,
  "packages/phone": 0.29,
  "packages/server": 1.48,
  "packages/subscriptions": 0.95,
  "packages/ui": 0.1,
  tooling: 0.47,
  "tooling/studio": 0.22,
};
