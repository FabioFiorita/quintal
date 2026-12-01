# Hello site feature map

| Page                 | Path      | Expected                                                                                                                                          |
| -------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| English              | `/`       | The heading reads “A small app for saying hello.” The document language is `en`. The Português link and the `pt-BR` alternate point to `/pt-br/`. |
| Brazilian Portuguese | `/pt-br/` | The heading reads “Um pequeno app para dizer olá.” The document language is `pt-BR`. The English link and the `en` alternate point to `/`.        |

Use the visible language links to travel between pages. At both 1280 px and
320 px, capture a screenshot and run `v snapshot` to check the heading and
the localized greetings for Ada and Grace. Use `v inspect` to read back the
path, document language, and alternate link. The page width should equal
the viewport width, and the script count should be zero. The Worker serves
static HTML. Check `v console` and `v errors` before stopping the run.
