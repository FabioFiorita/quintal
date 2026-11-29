# Hello site feature map

| Page                 | Path      | Expected                                                                                                                                          |
| -------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| English              | `/`       | The heading reads “A small app for saying hello.” The document language is `en`. The Português link and the `pt-BR` alternate point to `/pt-br/`. |
| Brazilian Portuguese | `/pt-br/` | The heading reads “Um pequeno app para dizer olá.” The document language is `pt-BR`. The English link and the `en` alternate point to `/`.        |

Open each path. Set `v viewport 1280 760` and `v viewport 320 760`, then snapshot
and capture both widths. Use the visible language links to travel between pages.
Both pages show their localized sample greetings and fit without horizontal
scrolling. The Worker serves static HTML with no client-side scripts. Check
`v errors` and stop the run when finished.
