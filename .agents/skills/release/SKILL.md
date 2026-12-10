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
2. **The commit.** Release a commit on `main` whose Check run passed. Every step below uses
   that commit and nothing newer.
3. **Never reuse a version.** Once anything of a version reached people, that version and its
   tag `<product>-v<version>` are spent. Fix forward with the next version, never by moving a
   tag or rebuilding under the same number.

## Order

| Step | Surface                                   | How                                 | Why here                                                                                           |
| ---- | ----------------------------------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------- |
| 1    | Server (Tastik's web app ships inside it) | The release workflow, after the tag | It must keep serving every app build people still run, so it goes first and changes only by adding |
| 2    | Site                                      | The same workflow, after the server | Capshug's server claims its routes on the site's domain before the site deploys                    |
| 3    | Mac app (Tastik)                          | The Mac app workflow, after the tag | It may use what the new server added, so its draft is published after the release workflow passes  |
| 4    | Phone app                                 | By hand, after the workflow passes  | An update or a TestFlight build, then the owner's review submission                                |

The site's download page reads the newest published Mac release from GitHub each time it opens,
so publishing the Mac app's draft is what offers it there; the site needs no deploy for it.
Skip a surface the release doesn't change, and say so in the report. Stop at the first
step that fails and follow its "When it fails".

## Who approves what

| Step                  | The owner approves                                                                |
| --------------------- | --------------------------------------------------------------------------------- |
| Server, web app, site | Pushing the tag, then "Approve" on the `production` environment in the run's page |
| Mac app               | Publishing the GitHub Release (an agent creates it as a draft)                    |
| Phone update          | `--owner-approved-production` on `tooling/release/ota.ts`, once per update        |
| Phone binary          | The TestFlight upload; App Review submission is the owner's own step              |

## 1 and 2. Server, web app and site: the release workflow

`.github/workflows/release.yml` runs these. With the owner's approval, tag the released commit:
`git tag <product>-v<version> <commit> && git push origin <product>-v<version>`. The workflow:

1. **Plans.** The tag must name the version in `app-version.json`, its commit must be on
   `main`, and Check must have passed on it.
2. **Builds and tests**, before anything is live: the server's tests and dry-run deploys, the
   site's build, Tastik's web app, and `tooling/migrations/additive.ts`, which fails when the
   release removes or renames a table or column, adds a NOT NULL column without a default, or
   adds a unique index on existing columns, compared with the product's last release tag.
3. **Waits** for the owner's approval on the `production` environment.
4. **Deploys the server** through `tooling/release/deploy.ts`: it notes the live version and a
   D1 restore point in the run's summary, applies the migrations, deploys with the commit
   built in, and checks that `/api/health` answers this version and commit, that
   `/api/subscription` without a session answers 401 and, for Tastik, that `/app/` serves the
   web app just built. When the check fails, it rolls the Worker back to the version that was
   live, if that version answered `/api/health` before the migration, and the job turns red.
5. **Deploys the site** the same way, checking the home page, `/pt-BR` and `/privacy`.

Rules that make the way back safe:

- **Migrations only add.** Between the migration and the deploy, and after any rollback, the
  previous code runs on the new schema. Removing something waits for a later release, once no
  deployed code reads it; then list it for that version in `removals.json` beside the
  product's migrations, as the check's message shows, and name it in the release pull request.
- **A Durable Object migration ships alone.** `wrangler rollback` can't go back past one.
- **A Worker's first deploy needs its secrets set first**, for Tastik and Capshug alike:
  every name in that environment's `secrets.required` in `apps/<product>/server/wrangler.jsonc`.
- **A Worker's first deploy has nothing to roll back to**, and neither does a deploy whose
  live version didn't answer `/api/health` before the migration. If its check fails, the
  failing version stays live: fix forward.

When it fails:

- **Plan or build fails.** Nothing reached people, so the version isn't spent: delete the tag,
  fix the cause on `main`, and tag the fixed commit.
- **A migration fails.** D1 rolls back the failing file; earlier files stay applied, and
  nothing deploys. Fix it with a new migration in a new version.
- **The deploy fails.** Wrangler activates the new version before it attaches routes, custom
  domains and cron triggers, so the workflow reads the live version again. If the new version
  went live anyway, it is checked and rolled back like a failed check below. Otherwise the
  previous code still serves, now on the migrated schema, which works because migrations only
  add. The summary says which; re-run the job once the cause is fixed.
- **The check fails.** The workflow already rolled back; its summary says to which version.
  If the rollback failed, it's a Durable Object migration (fix forward) or an API error (run
  the command the summary prints). Tell the owner.
- **Data is wrong.** The summary prints the restore command,
  `pnpm exec wrangler d1 time-travel restore <database> --bookmark=<bookmark> --env production`,
  which erases every write after the bookmark: only the owner decides it, and never to undo a
  schema change.
- **The site check fails.** The workflow rolled the site back; the server stays released.

### Rehearsal

After any change to the workflow or `deploy.ts`, and before a product's first release,
rehearse it against development, which nothing in production shares:
`gh workflow run release.yml --ref main -f product=<product>`. It runs every step above against
`dev.<product>.fabiofiorita.com` behind the `development` environment's approval, and for the
site builds and checks the live site without deploying. Add `-f rehearse_rollback=true` to fail
the server's check on purpose and watch development roll back.

### By hand, in an emergency

The package scripts call the same `deploy.ts`, so the workflow and the hand path are one path.
`pnpm --filter @tastik/server run deploy:development` (or `@capshug/server`) deploys
development by hand during work. A production deploy or a site deploy by hand refuses to run
outside the workflow unless it ends with `--owner-approved-emergency`, given only when the owner approved that deploy, run
through the `secret` skill from a clean checkout of the released commit.

## 3. Mac app (Tastik)

`.github/workflows/mac-app.yml` runs on the same tag as the release workflow, on GitHub's macOS
runners, so no one needs a Mac. It:

1. **Plans** the same way as the release workflow.
2. **Waits** for the owner's approval on the `production` environment, which holds the Developer
   ID certificate (`CSC_LINK`, `CSC_KEY_PASSWORD`) and the App Store Connect key (`ASC_*`).
3. **Builds, signs and notarizes** with `pnpm --filter @tastik/desktop package:production --notarize`.
4. **Checks** the app inside the DMG with `pnpm --filter @tastik/desktop check:release <dmg>`:
   Developer ID signature, notarization ticket, Gatekeeper, and its window opens.
5. **Puts** the DMG, the ZIP, its `.blockmap` and `latest-mac.yml` on the tag's draft GitHub
   Release, replacing whatever the draft held. It refuses a release that is already published.

The owner publishes the draft once the release workflow has passed; that is when the download
page and the app's updater see it. Rebuild the draft with "Re-run all jobs" on the run.

When it fails: an installed copy never moves back a version. Turn the release back into a
draft to stop new downloads, revert the change on `main` and release the next version.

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

## Report

For each surface: done or skipped, the version and commit now live, the checks that ran, a
link to the workflow run with its D1 bookmark, and anything the owner still has to do (publish
the Mac release, submit for review).
