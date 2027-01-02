# Verify the Porcelain site

The hero is the first run's own small review: open the
step that's wrong, send it back, and the agent answers after two seconds. A chip per agent starts it again.

Until `released` is true, the site says "Coming soon", and there is no sticky bar
and no link to a download. Sign in is always in the header, and leads to the web app. Google Play, and Android in the questions, wait for `androidReleased`.

```sh
v open /
v click button "A late cancellation is refused"
v click button "Send it back"
v wait "The time is checked first now"
v click button Codex
v call-to-action header "Sign in"
v open /download                # a sample release
v open "/download?releases=none"
v open /privacy
v open /pt-BR/terms
v integrations
```
