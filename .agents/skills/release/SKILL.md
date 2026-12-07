---
name: release
description: Release a product (Tastik or Capshug) to its server, web app, Mac app, site and phone app, in order, with the owner's approval at each step that reaches people, the checks after each surface and what to do when a step fails.
---

# Release

A release puts one version of one product on every surface it ships to. Every step that
reaches people needs the owner's approval for this release; asking to prepare a release is
not that approval. Run vendor CLIs (Wrangler, EAS, App Store Connect) through the `secret`
skill, which picks the product's account.

## Before you start

1. **The version.** Each product has one version, in `apps/<product>/contracts/src/app-version.json`.
   The phone app and the Mac app read it. Raise it in its own pull request,
   `chore(<product>): release <version>`, and merge it once its checks pass.
2. **The commit.** Release a commit on `main` whose Check run passed. Write its SHA down;
   every step below uses that commit and nothing newer.
3. **Never reuse a version.** Once anything of a version reached people, that version and its
   tag `<product>-v<version>` are spent. Fix forward with the next version, never by moving a
   tag or rebuilding under the same number.

## Order

| Step | Surface                                   | Why here                                                                                                      |
| ---- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 1    | Server (Tastik's web app ships inside it) | It must keep serving every app build people still run, so it goes first and changes only by adding            |
| 2    | Mac app (Tastik)                          | It may use what the new server added                                                                          |
| 3    | Site                                      | It links to the Mac download; Capshug's server claims its routes on the site's domain before the site deploys |
| 4    | Phone app                                 | An update or a TestFlight build, then the owner's review submission                                           |
| 5    | Tag                                       | `<product>-v<version>` on the released commit, so the next release knows what is live                         |

Skip a surface the release doesn't change, and say so in the report. Stop at the first
step that fails and follow its "When it fails".

## Who approves what

| Step                  | The owner approves                                                         |
| --------------------- | -------------------------------------------------------------------------- |
| Server, web app, site | The production deploy, once per release                                    |
| Mac app               | Publishing the GitHub Release (an agent creates it as a draft)             |
| Phone update          | `--owner-approved-production` on `tooling/release/ota.ts`, once per update |
| Phone binary          | The TestFlight upload; App Review submission is the owner's own step       |
| Tag                   | Pushing it                                                                 |

## 1. Server and web app

From `apps/<product>/server`, with the product's Cloudflare account:

1. **Record a restore point.** `pnpm exec wrangler d1 time-travel info <database> --env production`
   prints a bookmark. Give it to the owner with the restore command it prints.
2. **Note what is live.** `pnpm exec wrangler deployments status --env production` shows the
   live version ID, the one a rollback returns to.
3. **Deploy.** `pnpm --filter @tastik/server run deploy:production` builds the web app,
   applies the migrations and deploys. Capshug: `pnpm --filter @capshug/server run deploy:production`.
4. **Check.** `GET /api/health` answers 200, `GET /api/subscription` without a session answers
   401, and for Tastik `/app/` loads. Tastik's and Capshug's servers claim paths on the site's
   domain, so also check that the site's home page, `/pt-BR` and `/privacy` still load.

Rules that make the way back safe:

- **Migrations only add.** Between the migration and the deploy, and after any rollback, the
  previous code runs on the new schema. A release adds tables, columns with a default or
  nullable, and indexes. Removing or renaming a column or table waits for a later release,
  once no deployed code reads it.
- **A Durable Object migration ships alone.** `wrangler rollback` can't go back past one.
- **Capshug's first production deploy** needs its Worker secrets set first and must claim its
  routes before the site deploys (see `apps/capshug/AGENTS.md`).

When it fails:

- **A migration fails.** D1 rolls back the failing file; earlier files stay applied. Don't
  deploy. Fix it with a new migration in a new version.
- **The deploy fails.** The previous code still serves, now on the migrated schema, which
  works because migrations only add. Fix and deploy again.
- **The check fails.** Roll back at once with
  `pnpm exec wrangler rollback <live version ID from step 2> --env production -m "<reason>"`,
  check again, then tell the owner. The database stays as it is.
- **Data is wrong.** Restoring with `pnpm exec wrangler d1 time-travel restore <database> --bookmark=<bookmark> --env production`
  erases every write after the bookmark, so only the owner decides it, and never to undo a
  schema change.

## 2. Mac app (Tastik)

1. **Build** on a Mac with the Developer ID Application certificate in the keychain:
   `secret appstore -- pnpm --filter @tastik/desktop package:production --notarize`.
2. **Check** the app inside the DMG: `codesign --verify --deep --strict`, `xcrun stapler validate`
   and `spctl --assess --type execute` all pass, and it opens.
3. **Publish** a draft GitHub Release named `tastik-v<version>`, targeting the released commit,
   with the DMG and the ZIP. The owner publishes it.

When it fails: an installed copy never moves back a version. Turn the release back into a
draft to stop new downloads, revert the change on `main` and release the next version.

## 3. Site

From the repository root: `pnpm --filter @tastik/site run deploy` or
`pnpm --filter @capshug/site run deploy`. Check the home page, `/pt-BR` and `/privacy`.

When it fails: from `apps/<product>/site`, `pnpm exec wrangler rollback` returns to the
previous version. Check again.

## 4. Phone app

The fingerprint decides: when this commit's native fingerprint equals the build on the App
Store, ship an over-the-air update; otherwise build a new binary.

- **Update.** After the owner approves this update:
  `node tooling/release/ota.ts --app <product> --channel production --owner-approved-production --message "<what changed>"`.
  It refuses an update whose fingerprint no store build has.
- **Binary.** `pnpm build:ios --profile production` from `apps/<product>/mobile`, never the EAS
  command itself, which would reset the App IDs' capabilities. Upload it to TestFlight; the
  owner tries it there and submits it for review.

When it fails: roll an update back with `eas update:rollback` from `apps/<product>/mobile`,
or publish the previous one again. A store binary has no rollback; fix it with an update
when the fingerprint allows, or a new build with an expedited review.

## 5. Tag

After the last surface, with the owner's approval:
`git tag <product>-v<version> <commit> && git push origin <product>-v<version>`.

## Report

For each surface: done or skipped, the version and commit now live, the checks that ran, the
D1 bookmark, and anything the owner still has to do (publish the Mac release, submit for
review).
