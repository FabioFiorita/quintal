---
name: release
description: Deploy Tastik or Capshug, build and release their apps, verify each surface and recover from failures.
---

# Release

Use the owner's approval in the conversation once for the agreed product, changes and surfaces.
A request to prepare a release stops before production. Development rehearsals and routine
retries within scope need no further approval. Ask before expanding scope, destroying data
or publishing to a store. A migration outside the agreed release needs separate approval. Run vendor CLIs through the `secret` skill for the product's account.

## Before you start

1. **Public version.** Keep `apps/<product>/contracts/src/app-version.json` unchanged during
   iteration. Only bump it when the owner chooses a new public version. EAS increments
   preview and production build numbers remotely for both products.
2. **Deployment.** Use a commit on `main` whose Check run passed. Identify each deployment by
   commit, even when the version is unchanged. Before dispatch, verify that the tip of `main`
   contains only the agreed changes for the product. Check the run's SHA against that commit.
3. **Public release.** Reserve immutable `<product>-v<version>` tags for public releases.
   Never move a tag or replace a published binary. A new public binary after publication
   needs a new version. Server and site fixes can still deploy independently.

## Order

| Step | Surface                                   | How                                 | Why here                                                                                           |
| ---- | ----------------------------------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------- |
| 1    | Server (Tastik's web app ships inside it) | Manual release workflow on main     | It must keep serving every app build people still run, so it goes first and changes only by adding |
| 2    | Site                                      | The same workflow, after the server | Capshug's server claims its routes on the site's domain before the site deploys                    |
| 3    | Mac app (Tastik)                          | Manual Mac app workflow             | It may use what the new server added, so its draft is published after the release workflow passes  |
| 4    | Phone app                                 | By hand, after the workflow passes  | An update or a TestFlight build, then the owner's review submission                                |

The site's download page reads the newest published Mac release from GitHub each time it opens,
so publishing the Mac app's draft is what offers it there; the site needs no deploy for it.
Skip a surface the release doesn't change, and say so in the report. Stop at the first
step that fails and follow its "When it fails".

## Who approves what

| Step                  | The owner approves                                                         |
| --------------------- | -------------------------------------------------------------------------- |
| Server, web app, site | The scoped production deployment in the conversation                       |
| Mac app               | Publishing the GitHub Release (an agent creates it as a draft)             |
| Phone update          | `--owner-approved-production` on `tooling/release/ota.ts`, once per update |
| Phone binary          | The TestFlight upload; App Review submission is the owner's own step       |

## 1 and 2. Server, web app and site: the release workflow

For an approved production deployment run
`gh workflow run release.yml --ref main -f product=<product> -f environment=production`.
GitHub allows `main` in both environments. Dispatch starts the run without a second approval.
A tag push starts neither workflow.

1. **Plans.** Require a manual run from `main` and a green Check on that exact commit.
2. **Builds and tests** the server, site and Tastik web app before deploying.
3. **Deploys the server** through `tooling/release/deploy.ts`. Under the deployment lock,
   compare migrations against the commit currently serving `/api/health`. An existing Worker
   must report a known ancestor of the candidate, even for a same-version deploy.
   Record the live Worker and a D1 restore point, apply migrations, deploy the commit
   with its SHA built in, and check that `/api/health` answers this version and commit, that
   `/api/subscription` without a session answers 401 and, for Tastik, that `/app/` serves the
   web app just built. When the check fails, it rolls the Worker back to the version that was
   live, if that version answered `/api/health` before the migration, and the job turns red.
4. **Deploys the site** the same way, checking the home page, `/pt-BR` and `/privacy`.

Rules that make the way back safe:

- **Migrations only add.** Between the migration and the deploy, and after any rollback, the
  previous code runs on the new schema. Removing something waits for a later release, once no
  deployed code reads it; then list it for that version in `removals.json` beside the
  product's migrations, as the check's message shows, and name it in the release pull request.
- **A Durable Object migration ships alone.** `wrangler rollback` can't go back past one.
- **A Worker's first deploy needs its secrets set first**, for Tastik and Capshug alike:
  every name in that environment's `secrets.required` in `apps/<product>/server/wrangler.jsonc`.
- **A Worker's first deploy has nothing to roll back to.** If its check fails, fix forward.

When it fails:

- **Plan, build or migration check fails.** Fix the cause on `main` and start a new run.
- **A migration fails.** D1 rolls back the failing file; earlier files stay applied, and
  nothing deploys. Fix it with a new migration in a new commit.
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
`gh workflow run release.yml --ref main -f product=<product> -f environment=development`. It runs every step above against
`dev.<product>.fabiofiorita.com` in the `development` environment, and for the
site builds and checks the live site without deploying. Add `-f rehearse_rollback=true` to fail
the server's check on purpose and watch development roll back.

### By hand, in an emergency

The package scripts call the same `deploy.ts`, so the workflow and the hand path are one path.
`pnpm --filter @tastik/server run deploy:development` (or `@capshug/server`) deploys
development by hand during work. A production deploy or a site deploy by hand refuses to run
outside the workflow unless it ends with `--owner-approved-emergency`, given only when the owner approved that deploy, run
through the `secret` skill from a clean checkout of the released commit.

## 3. Mac app (Tastik)

For an agreed Mac test build, run `gh workflow run mac-app.yml --ref main` for a signed artifact.
For a public release, tag the approved green commit with `git tag tastik-v<version> <commit>`,
push that tag and run `gh workflow run mac-app.yml --ref tastik-v<version>`. The workflow runs
on GitHub's macOS runners.

1. **Plans** a main build or validates the tag against Tastik's version and green commit.
2. **Uses** the `production` environment for signing. It holds the Developer
   ID certificate (`CSC_LINK`, `CSC_KEY_PASSWORD`) and the App Store Connect key (`ASC_*`).
3. **Builds, signs and notarizes** with `pnpm --filter @tastik/desktop package:production --notarize`.
4. **Checks** the app inside the DMG with `pnpm --filter @tastik/desktop check:release <dmg>`:
   Developer ID signature, notarization ticket, Gatekeeper, and its window opens.
5. **Only for a tag**, puts the DMG, the ZIP, its `.blockmap` and `latest-mac.yml` on the tag's draft GitHub
   Release, replacing whatever the draft held. It refuses a release that is already published.

For a Mac beta, append `-beta.N` to the tag, for example `tastik-v5.0.0-beta.1`. Use a new positive number for each build. The workflow creates a new prerelease draft with `beta-mac.yml` and refuses to replace it. Install the first beta manually. Only beta installations see these updates. They return to stable on installing a final release.

For stable releases, the owner publishes the draft once the release workflow has passed; that is when the download
page and the app's updater see it. Rebuild the draft with "Re-run all jobs" on the run.

When it fails: an installed copy never moves back a version. Turn the release back into a
draft to stop new downloads, revert the change on `main` and release the next version.

## 4. Phone app

The fingerprint decides: when this commit's native fingerprint equals the build on the App
Store, ship an over-the-air update; otherwise build a new binary.

- **Update.** After the owner approves this update:
  `node tooling/release/ota.ts --app <product> --channel production --owner-approved-production --message "<what changed>"`.
  By default it checks the latest finished cloud build. For a local production build, confirm the processed build in App Store Connect and add `--local-ipa <file> --build-number <number> --ipa-sha256 <digest-from-upload>` on macOS. The wrapper verifies the signed app and its embedded fingerprint. The channel reaches every compatible install.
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
