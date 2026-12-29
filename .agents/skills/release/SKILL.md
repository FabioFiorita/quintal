---
name: release
description: Deploy Tastik or Capshug, build and release their apps (preview builds and updates included), build Porcelain's Mac and phone apps for the owner's devices, verify each surface and recover from failures.
---

# Release

## Approval

The owner's yes in the conversation covers the agreed product, changes and surfaces once. Being asked to
prepare a release stops before production. Development rehearsals and routine retries within scope need
no further approval. Ask before expanding the scope, destroying data or publishing to a store. A
migration outside the agreed release needs its own approval.

- **Server, web app, site**: the scoped production deployment.
- **Mac app**: pushing the `tastik-v<version>` (or `-beta.N`) tag builds, signs, notarizes and publishes the GitHub Release automatically.
- **Phone update**: each update, passed as `--owner-approved-production`.
- **Phone binary**: the TestFlight upload. Submitting to App Review is the owner's own step.

Run vendor CLIs through the `secret` skill for the product's account.

## Versions and commits

- Keep `apps/<product>/contracts/src/app-version.json` unchanged until the owner chooses a new public
  version. EAS increments build numbers remotely.
- Before dispatch, check that the tip of `main` contains only the agreed changes for the product.
  Identify a deployment by its commit, since the version often doesn't change.
- `<product>-v<version>` tags are for public releases. Never move a tag or replace a published binary; a
  new public binary needs a new version. Server and site fixes deploy independently.

## Order

Skip a surface the release doesn't change, and say so in the report. Stop at the first step that fails.

1. **Server**, with Tastik's web app inside. It keeps serving every app build people still run, so it
   goes first and changes only by adding.
2. **Site**, in the same workflow. Capshug's server claims its routes on the site's domain first.
3. **Mac app** (Tastik). It may use what the new server added, so push its tag after the release
   workflow passes. The download page and in-app updater read the newest published release automatically.
4. **Phone app**, by hand: an update, or a TestFlight build and the owner's review submission.

## Server, web app and site

For an approved production deployment:
`gh workflow run release.yml --ref main -f product=<product> -f environment=production`. Dispatching
deploys, with no second approval on GitHub. `tooling/release/deploy.ts` checks the migrations, records a
D1 restore point, deploys, smoke-tests and rolls back a version that fails. Its run summary says what is
live and what to do next.

- **Migrations only add**, because the previous code runs on the new schema before the deploy and after a
  rollback. Remove something only once no deployed code reads it: list it under that version in
  `removals.json` beside the product's migrations and name it in the release PR.
- **A Durable Object migration ships alone.** `wrangler rollback` can't go back past one, so fix forward.
- **A Worker's first deploy** needs every name in that environment's `secrets.required` in
  `apps/<product>/server/wrangler.jsonc` set first, and has nothing to roll back to.
- **A failed migration** leaves the earlier files applied. Fix it with a new migration in a new commit.
- **A failed rollback** is a Durable Object migration or an API error. Tell the owner.
- **Wrong data**: the summary prints the D1 restore command, which erases every write after the bookmark.
  Only the owner decides it, and never to undo a schema change.

**Rehearse** after changing the workflow or `deploy.ts`, and before a product's first release: the same
command with `-f environment=development` deploys `dev.<product>.fabiofiorita.com` and builds the site
without deploying it. Add `-f rehearse_rollback=true` to watch development roll back.

**By hand**, `pnpm --filter @tastik/server run deploy:development` (or `@capshug/server`) deploys
development during work. Porcelain has only a development server: `@porcelain/server` deploys the same way. Its first deploy to a new environment is `wrangler d1 migrations apply` and `wrangler deploy` by hand, because `secret put` already makes a version that answers nowhere. In an emergency the owner approved, a production or site deploy runs with
`--owner-approved-emergency` through the `secret` skill, from a clean checkout of the released commit.

## Mac app (Tastik)

- **Test build**: `gh workflow run mac-app.yml --ref main -f product=tastik` gives a signed, notarized artifact.
- **Public release**: tag the approved green commit with `git tag tastik-v<version> <commit>` and push
  the tag. `mac-app.yml` runs automatically, verifies Gatekeeper and publishes the GitHub Release so
  installed copies get the one-click update button immediately.
- **Beta**: append `-beta.N` to the tag with a new number each time (`git tag tastik-v<version>-beta.N <commit>`
  and push). It publishes as a GitHub pre-release. Install the first beta by hand; beta installations
  see later betas automatically, and return to stable when a final release is published.

An installed copy never moves back a version. To stop a bad release, turn it back into a draft, revert the
change on `main` and release the next version.

## Porcelain's apps

Porcelain has no public release. Its Mac app and its iPhone and iPad app are for the owner's own devices, and
one command makes both from `main`:

```sh
pnpm --filter @porcelain/mobile apps:owner --folder <served folder> --address <its https address> --password <file>
```

It runs `mac-app.yml` for Porcelain and `porcelain-phone.yml`, waits, and leaves both apps with an install page
in the folder. `--only mac` or `--only phone` makes one. The Mac build waits for Check to pass on that commit.

- **Serve the folder only on the owner's private network**, over HTTPS with a certificate the phone trusts, or
  iOS refuses the install.
- **The phone app is signed for named devices**, so its artifact is encrypted. Never upload it anywhere else. The
  password is the `PORCELAIN_IOS_PASSWORD` secret, and it also opens the certificate.
- **A new device** needs a new ad hoc profile for `com.fabiofiorita.porcelain.v2` in the `PORCELAIN_IOS_PROFILE`
  secret. Never revoke a certificate or change another app's profile for it.
- The build carries its own JavaScript. A change reaches the phone with the next build.

## Phone app

When the commit's native fingerprint equals the build on the App Store, ship an over-the-air update.
Otherwise build a new binary. Contracts, wording, the version number and app code stay out of the
fingerprint; native modules and `app.config.ts` are in it.

- **Update**: `node tooling/release/ota.ts --app <product> --channel production --owner-approved-production --message "<what changed>"`
  checks the latest finished cloud build and reaches every compatible install. For a production build made
  locally, confirm the processed build in App Store Connect and add
  `--local-ipa <file> --build-number <number> --ipa-sha256 <digest-from-upload>`, on macOS.
- **Binary**: `pnpm build:ios --profile production` from `apps/<product>/mobile`. Never run the EAS build
  command directly, because it would reset the App IDs' capabilities.
- **Roll back** an update with `eas update:rollback` from `apps/<product>/mobile`, or publish the previous
  one again. A store binary has no rollback: fix it with an update when the fingerprint allows, or a new
  build with an expedited review.

### Preview

The iPhone preview is an EAS internal build under the same bundle ID as the store app. From
`apps/<product>/mobile`:

```sh
secret expo -- pnpm build:ios --profile preview --non-interactive --no-wait
secret expo -- pnpm update:preview --message "What changed"
```

`update:preview` refuses to publish when the fingerprint differs from the latest preview build, so make a
new build first. `build:ios` refuses to start when the entitlements differ from
`tooling/release/apple-app-ids.ts`; an entitlement the App ID lacks waits for the owner to enable it in the
Apple Developer portal. Set up iOS credentials with `secret expo -- pnpm credentials:ios`.

## Launch day

A site says its iPhone app is coming soon until `onAppStore` is `true` in `apps/<product>/site/src/site.ts`.
Once the new version is live on the App Store, set it for that product, merge and release its site.

## Report

For each surface: done or skipped, the version and commit now live, the checks that ran, the workflow run
with its D1 bookmark, and what the owner still has to do.
