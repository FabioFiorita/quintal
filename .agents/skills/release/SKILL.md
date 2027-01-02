---
name: release
description: Deploy Tastik, Capshug or Porcelain, build and release their apps, update Preview (the second copy of each product, with its own server, data and apps), verify each surface and recover from failures.
---

# Release

## Approval

**A phone update over the air needs no yes.** The owner chose speed over being asked: do the QA yourself, send the
update to everyone and roll it back if it goes wrong. Two cases are different:

- A change that could harm people's data, or that you can't prove yourself, goes to the owner on Preview first, with the
  install link and what to try. Wait for the answer.
- An update that needs a newer server than the commit in production's `/api/health` is a release.

For a release, the owner's yes in the conversation covers the agreed product, changes and surfaces once. Being asked to
prepare a release stops before production. Rehearsals on Preview and routine retries within scope need
no further approval. Ask before expanding the scope, destroying data or publishing to a store. A
migration outside the agreed release needs its own approval.

- **Server, web app, site**: the scoped production deployment.
- **Mac app**: pushing the `tastik-v<version>` tag builds, signs, notarizes and publishes the GitHub Release automatically.
- **Phone app**: the over-the-air update, or the upload to TestFlight and Google Play's internal testing, that follows the server and site in the
  same workflow, under the same yes. Submitting to App Review needs a yes that names it.

Run vendor CLIs through the `secret` skill for the product's account.

## Development, Preview and Production

The three are the same for every product, and nothing in one reaches another.

|              | Development                    | Preview                                     | Production                   |
| ------------ | ------------------------------ | ------------------------------------------- | ---------------------------- |
| Who uses it  | Agents                         | The owner, for a risky change               | People, and the owner daily  |
| Server       | Each run's own, on the machine | `preview.<product>.fabiofiorita.com`        | `<product>.fabiofiorita.com` |
| Data, files  | Made up, gone after the run    | Its own, disposable                         | Its own                      |
| Email        | Pretend                        | Kept on the server, sent to nobody          | Resend                       |
| Purchases    | Pretend                        | RevenueCat's Test Store, free               | The real stores              |
| Apps         | Simulators, Electron's window  | "Tastik Preview", links `tastik-preview://` | "Tastik", links `tastik://`  |
| Changes when | An agent runs it               | Every night, by itself                      | A release or an update       |

The code, Cloudflare, Expo, Apple and GitHub say `preview` and `production` too, and Expo's build profile for
Development is `local`.

- **Development** is what the verify skill starts. A test that needs a public address, such as Apple reading the file that
  links open the app with, gets a temporary one: `cloudflared tunnel --config <empty file> --url http://127.0.0.1:<port>`.
- **The owner's usual place is TestFlight**, with their own data. Its app is the production one, so an update over the air
  reaches TestFlight and the App Store together.
- **Every night** at 05:23 in São Paulo, `preview.yml` updates the products that changed: the server, then the phone app
  over the air, then the Mac app, which downloads it by itself.
  `gh workflow run preview.yml --ref main -f product=<product>` does it now.
- **The phone app** is built when the owner has something to try on it, and they may delete it afterwards.
  `gh workflow run preview-phone.yml --ref main -f product=<product>` builds one, and its summary has the install link.
  A red `phone` job in `preview.yml` means the native code changed since the last build, which is no reason to build by
  itself. It builds only on GitHub's Mac, because the owner keeps Expo's builds for releases, so never start one on Expo.
  When no Mac is free, run it again. Expo still counts each install link in the month's free plan. To send one change
  without the rest: `secret expo -- pnpm update:preview --message "<what changed>"` from `apps/<product>/mobile`.
- **The Mac app** has one release, `<product>-preview`, whose files each build replaces. Its version is the
  time it was made, such as `2026.1231.805`.
- **The `<product>-preview` tag** moves to the commit Preview was made from. Release tags never move.

## Versions and commits

- A phone version keeps its number until it is on the App Store, however many builds it needs, a
  rejection included.
- `secret appstore -- node tooling/release/store-version.ts --app <product>` raises the version's last number when it has to, with no question to the owner. Merge
  it before the build. A bigger step, such as 5.1, is the owner's choice.
- Each iPhone build sent to TestFlight has a tag on its commit, `ios/<product>/<version>-<build>`, whose
  message is the build's native fingerprint. Porcelain's Android builds have `android/porcelain/<version>-<build>`. Each production update adds one to the build it reaches,
  ending in `-update.<number>`. The tools push both.
- Before dispatch, check that the tip of `main` contains only the agreed changes for the product.
  Identify a deployment by its commit, since the version often doesn't change.
- `<product>-v<version>` tags are for public releases. Never move a tag or replace a published binary; a
  new public binary needs a new version. Server and site fixes deploy independently.

## Order

Skip a surface the release doesn't change, and say so in the report. Stop at the first step that fails.

1. **Server**, with the web app of Tastik or Porcelain inside. It keeps serving every app build people still run, so it
   goes first and changes only by adding.
2. **Site**, in the same workflow. Capshug's server claims its routes on the site's domain first.
3. **Mac app** (Tastik and Porcelain). It may use what the new server added, so push its tag after the release
   workflow passes. The download page and in-app updater read the newest published release automatically.
4. **Phone app**, in the same workflow, after the site.

## Server, web app and site

For an approved production deployment:
`gh workflow run release.yml --ref main -f product=<product> -f environment=production`. Dispatching
deploys, with no second approval on GitHub. It releases the phone app too: add `-f phone=none` to leave
that out. It checks the migrations, records a
D1 restore point, deploys, smoke-tests and rolls back a version that fails. Its run summary says what is
live and what to do next.

- **Migrations only add**, because the previous code runs on the new schema before the deploy and after a
  rollback. Remove something only once no deployed code reads it: list it under that version in
  the product's removals and name it in the release PR.
- **The API only adds** too. `pnpm lint:old-apps` compares it with the newest iPhone build of each version
  from `minimum` up, as its last update left it, and with the public Mac releases, and says what to do
  about a break. It can't see the sign-in addresses, which are Better Auth's: when that library is
  updated, sign in with an older app on the new server.
- **A Durable Object migration ships alone.** `wrangler rollback` can't go back past one, so fix forward.
- **A Worker's first deploy** needs every name in that environment's `secrets.required`
  set first, and has nothing to roll back to.
- **A failed migration** leaves the earlier files applied. Fix it with a new migration in a new commit.
- **A failed rollback** is a Durable Object migration or an API error. Tell the owner.
- **Wrong data**: the summary prints the D1 restore command, which erases every write after the bookmark.
  Only the owner decides it, and never to undo a schema change.

**Rehearse** after changing how a deploy works, and before a product's first release: the same
command with `-f environment=preview` deploys `preview.<product>.fabiofiorita.com` and builds the site
without deploying it. Add `-f rehearse_rollback=true` to watch Preview roll back.

**By hand**, `pnpm --filter @tastik/server run deploy:preview` (or `@capshug/server`) deploys
Preview. `@porcelain/server` deploys the same way. The first deploy to a new environment is `wrangler d1 migrations apply` and `wrangler deploy` by hand, because `secret put` already makes a version that answers nowhere. In an emergency the owner approved, a production or site deploy runs with
`--owner-approved-emergency` through the `secret` skill, from a clean checkout of the released commit.

## Mac app (Tastik)

- **Test build**: `gh workflow run mac-app.yml --ref main -f product=tastik` gives a signed, notarized artifact.
- **Public release**: tag the approved green commit with `git tag tastik-v<version> <commit>` and push
  the tag. `mac-app.yml` runs automatically, verifies Gatekeeper and publishes the GitHub Release so
  installed copies get the one-click update button immediately.

**Web links** open a signed Mac app that is in the Applications folder and was opened once. That takes
a provisioning profile, which isn't secret: every download carries it. It
names the App ID and the Developer ID certificates, and macOS refuses to start an app signed with another certificate.
So make both profiles of each product again before a new certificate goes to GitHub:
`secret appstore -- asc profiles create --name "Tastik for Mac" --profile-type MAC_APP_DIRECT --bundle <the App ID's id> --certificate <every Developer ID certificate's id>`.
Its answer holds the file in base64, as `profileContent`.

An installed copy never moves back a version. To stop a bad release, turn it back into a draft, revert the
change on `main` and release the next version.

## Porcelain's first release

Porcelain has no public release yet: the owner uses Porcelain Preview. The first Porcelain is still on the App Store
under the same Expo project, on npm under the same name, on Macs with the same app ID, and its page is at the site's
address. `release.yml` with `-f product=porcelain -f environment=production`, or a `porcelain-v<version>` tag, starts
replacing it, so either waits for the owner's yes to the launch.

The launch goes in this order:

1. **Rehearse**: `release.yml` with `-f environment=preview -f phone=build`,
   `gh workflow run mac-app.yml --ref main -f product=porcelain` for the production Mac app, and
   `gh workflow run npm-publish.yml --ref main` for the npm package. The last two publish nothing.
2. **Server, site, TestFlight and Google Play's internal testing**: `release.yml` in production. The site takes `porcelain.fabiofiorita.com` from the
   first Porcelain's page, and nothing rolls that back. It says "Coming soon" while `released` is `false`, and App Review
   needs its privacy policy.
3. **Mac and npm**: the `porcelain-v<version>` tag publishes the Mac app like Tastik's, and starts `npm-publish.yml`,
   which publishes `@fabiofiorita/porcelain`, the program for a computer without the app. Neither waits for the other.
   Before the first tag the owner names `FabioFiorita/quintal` and `npm-publish.yml` as the package's trusted publisher
   on npmjs.com. Check that `npm view @fabiofiorita/porcelain version` answers the new version: the first Porcelain left
   npm at 1.8.0, which can't link a computer.
4. **Linking**: set production's `COMPUTER_OWNERS` secret to `everyone`, and check that a new account with a confirmed
   email links a computer with the command the app shows.
5. **App Review**: a reviewer has no computer to link, so give them an account whose linked computer stays on, with a
   made-up project.
6. **Once the new version is live on the App Store**, set `released` to `true`, drop the exception for an app with no
   build in the old apps check, and release the site with `-f phone=none`. The first app's `/open/*` leaves the server
   once the new app replaced it.
7. **Google Play**, whenever it's ready, since nothing above waits for it: the owner moves the build from internal
   testing to production in Play Console, where it replaces the first Porcelain, 1.1.0, for everyone. Once it's live, set
   `androidReleased` to `true` and release the site with `-f phone=none`.

- **Who can link a computer**: everyone, free, up to two computers for each account. Nobody keeps a list of emails.
- **The server alone**, before the launch, with the owner's yes, from a clean checkout of a `main` commit that passed
  Check: `secret cloudflare -- pnpm --filter @porcelain/server run deploy:production --owner-approved-emergency`.
- **Email**: Porcelain writes from `porcelain@fabiofiorita.com` and receives there too, because the first page's CNAME
  leaves its own address no room for email records. `fabiofiorita.com` is already in Resend with sending and
  receiving. Register the address with Apple's private email relay.

## Phone app

Before it deploys anything, the release workflow compares the commit's native fingerprint with the newest
iPhone build of each version from `minimum` up. The same fingerprint gets an over-the-air update, and
another one gets a build for TestFlight. Contracts, wording, the version number and app code stay out of
the fingerprint; native modules and the app's Expo settings are in it. Porcelain's
`fingerprint.config.cjs` leaves its Android settings out of the iPhone's.

- **After a rejection** that needs a new build, add `-f phone=build`: an update would leave Apple with the
  same build. A rejected text or picture needs no build.
- **Where it builds**: a production release builds on Expo while the free plan has iPhone builds left, 15 a month for
  all the apps together, then on GitHub's `xcode-27` Mac. `secret expo -- node tooling/release/builder.ts` says which.
  A rehearsal always builds on GitHub's Mac. A build started by hand spends one of Expo's, unless it has `--local`.
- **`phone-build` failed**, with the server and site already live: an Expo build broke or waited too
  long, or GitHub had no Mac free, which it says after about 15 minutes. `gh run rerun <run> --failed`
  always builds on GitHub's Mac. If that finds none either, build on the owner's Mac, from a clean
  checkout of the released commit:

  ```sh
  secret appstore,expo -- node tooling/release/build.ts --app <product> --profile production --local --output <file.ipa>
  secret appstore -- node tooling/release/testflight.ts --app <product> --ipa <file.ipa>
  ```

  Never run the EAS build command directly, because it would reset the App IDs' capabilities.

- **Rehearse** a build with `-f environment=preview -f phone=build`, which sends it nowhere.
- **An update alone**, with no server or site, is
  `secret expo -- node tooling/release/ota.ts --app <product> --channel production --message "<what changed>"`.
- **Roll back** an update with `secret expo -- eas update:rollback <group> --non-interactive` from
  `apps/<product>/mobile`. `eas update:list --branch production` names the newest group, and the one before it returns. A store binary has no rollback: fix it with an update when the fingerprint allows, or a new
  build with an expedited review.

### Android

Only Porcelain ships on Android. The `android` job of `release.yml` runs beside the iPhone's, with the same choice of
update or build. Expo holds the upload key that signs every build. Moving a build to production in Play Console is a
store publication.

- **Where it builds**: a production release builds on Expo, sends the build to Google Play's internal testing and tags
  the commit. A rehearsal always builds on GitHub and sends nothing. A build started by hand spends one of Expo's, unless
  it has `--local`.
- **Submission**: Expo sends the build as the Google Play service account `agents`, already selected for the app there.
- **Firebase**: Expo keeps its file as the variable `GOOGLE_SERVICES_JSON`. The fingerprint covers it,
  so an update from a terminal needs it too: run `secret expo -- eas env:pull production` in `apps/porcelain/mobile`, then
  set `GOOGLE_SERVICES_JSON` to the full path of `.eas/.env/GOOGLE_SERVICES_JSON`.
- **An update alone**: the iPhone's command with `--platform android`.
- **The build is ready but Google Play refused it**: fix the cause, then send the same build with
  `secret expo -- node tooling/release/google-play.ts --app porcelain --id <Expo build>`. Rerunning the job builds again.
- **Links and Google sign-in**: both trust the three keys Google Play signs with, one up to Android 16 and two from
  Android 17, never the upload key. The server's asset links list their SHA-256. To read them, download an APK with
  `gplay generated-apks download` and run `apksigner verify --print-certs` on it.

An entitlement the App ID lacks waits for the owner to enable it in the
Apple Developer portal. Set up iOS credentials with `secret expo -- pnpm credentials:ios`.

## Launch day

A site says its iPhone app is coming soon until `onAppStore` is `true`.
Once the new version is live on the App Store, set it for that product, merge and release its site.

## Report

For each surface: done or skipped, the version and commit now live, the checks that ran, the workflow run
with its D1 bookmark, and what the owner still has to do.
