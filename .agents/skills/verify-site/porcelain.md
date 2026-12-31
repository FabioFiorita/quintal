# Verify the Porcelain site

Use `--app porcelain` with the [verify-site skill](SKILL.md). The hero is the first run's own small review: open the
step that's wrong, send it back, and the agent answers after two seconds. A chip per agent starts it again.

Until `released` in `apps/porcelain/i18n/src/site.ts` is true, the site says "Coming soon", and there is no sticky bar
and no link to a download.

```sh
v open /
v click button "A late cancellation is refused"
v click button "Send it back"
v wait "The time is checked first now"
v click button Codex
v open /download                # a sample release
v open "/download?releases=none"
v open /privacy
v open /pt-BR/terms
v integrations
```
