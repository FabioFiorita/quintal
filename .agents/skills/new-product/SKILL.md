---
name: new-product
description: The questions to ask the owner before a product is built in Quintal or brought into it, what each yes means and where it lives, and what every product gets without asking. Use it before the first code of a new app, before moving an existing one here, and to find what a product still misses.
---

# A new product

A product starts from the packages the others share, and adds only what makes it different. Bringing an app's old code
here and matching it later costs more than starting right.

1. **Read the three products first.** Open the same file in each of them, such as `server/src/worker.ts`,
   `web/src/main.tsx`, `mobile/app.config.ts` and `desktop/project.ts`. What two of them do, this one does too.
2. **Answer what you can.** The old app, its stores and its accounts already answer most of the questions below.
3. **Ask the rest at once**, numbered, each with the answer you'd pick. Then build in the order of the table.
4. **An old app is a reference.** Bring what a person uses, in this repository's way. Its code, words, release steps and
   folders stay behind.

## Ask

| Question                                    | What a yes brings                                                                                                            |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Which surfaces: web, phone, Mac, site?      | The matching folders in `apps/<product>/`, each a thin app over `packages/web`, `phone`, `desktop`, `landing`                |
| Does a person have an account?              | `packages/auth`, `accountWorker` or `productWorker` from `packages/server`, a D1 database, account emails                    |
| Sign in with Google and Apple?              | `webSocialSignIn` and the phone's buttons, one Google client per surface, an Apple key and Services ID                       |
| Does it keep files?                         | An R2 bucket for each environment, never shared between them                                                                 |
| Does something run without a person asking? | A cron trigger, and jobs in the product's `ServerProduct`                                                                    |
| Do two devices see a change at once?        | A Durable Object, whose migration ships alone                                                                                |
| Is anything paid? What stays free?          | `packages/subscriptions`, a RevenueCat project, the store products, and the limits in the contracts                          |
| Does it use AI?                             | `packages/ai`, a monthly limit for each person, and what the privacy page says about it                                      |
| Does it send notifications?                 | `server/push` and `notifications` in `packages/integrations`, `NotificationRows` in Settings, permission asked when it helps |
| Which of the person's questions sell it?    | The first run, from `packages/onboarding`, on the web and the phone                                                          |
| What do we want to know about use?          | A PostHog project of its own, and the product's events in its contracts                                                      |
| Which languages?                            | English and Brazilian Portuguese, unless the owner says otherwise                                                            |
| Is there an old app, and do its users come? | `packages/import`, the same store IDs, and a minimum version                                                                 |
| Which address, and what is there today?     | The site at `/`, the app at `/app`, and `dev.<product>` for the development server                                           |

## Without asking

- Error reports on every surface, a delete-account button, privacy and terms pages, and a support address that receives.
- A sandbox with the real server, starting points for each flow, and an entry in each verify skill.
- The product's name in `tooling/release/products.ts`, the phone and Mac builds, and every check that lists products.
- Its own `AGENTS.md`, with what the code can't say.

## Keys

Each secret lives in the product's 1Password Environment and in the Worker's `secrets.required`, one value for each
environment. Everything public, such as a client ID, is in `wrangler.jsonc` or the contracts. The owner creates the
accounts and the keys that need a sign-in, so list those together, with the page to open for each.

## Done

Put the product beside the other two: the same sign-in, account window, settings, first run, loading and errors, in the
same place on each surface. Say in the pull request what differs, and why.
