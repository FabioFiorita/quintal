import { geist } from "./briefing-font.ts";

export const briefingLook = `
@font-face {
  font-family: Geist;
  font-weight: 100 900;
  src: url(data:font/woff2;base64,${geist}) format("woff2");
}
@layer porcelain {
  :root {
    color-scheme: light;
    --paper: #ffffff;
    --raised: #f9fbfb;
    --ink: #090b0c;
    --soft: #556468;
    --line: #e3e7e8;
    --good: #00704e;
    --good-soft: #e2faef;
    --bad: #973c00;
    --bad-soft: #fff7d5;
    --strong: #161b1d;
    --on-strong: #f9fbfb;
    --mono: ui-monospace, "SF Mono", "JetBrains Mono", "Cascadia Code", "DejaVu Sans Mono", monospace;
  }
  :root[data-theme="dark"] {
    color-scheme: dark;
    --paper: #161b1d;
    --raised: #1e2224;
    --ink: #f9fbfb;
    --soft: #9ca8ab;
    --line: rgb(255 255 255 / 0.14);
    --good: #78e5b9;
    --good-soft: #0a2d23;
    --bad: #f7d46b;
    --bad-soft: #3b270c;
    --strong: #e3e7e8;
    --on-strong: #161b1d;
  }
  *, ::before, ::after { box-sizing: border-box; }
  html {
    background: var(--paper);
    -webkit-text-size-adjust: 100%;
    text-size-adjust: 100%;
  }
  body {
    max-width: 768px;
    margin: 0;
    padding: 28px 24px 48px;
    color: var(--ink);
    font: 16px/25px Geist, system-ui, sans-serif;
    overflow-wrap: anywhere;
  }
  h1, h2, h3, h4 { margin: 24px 0 4px; font-size: 16px; font-weight: 600; text-wrap: balance; }
  h1 { margin: 0 0 12px; font-size: 28px; line-height: 34px; letter-spacing: -0.022em; }
  h2 { margin: 36px 0 12px; font-size: 20px; line-height: 26px; letter-spacing: -0.012em; }
  p, ul, ol, dl, figure, blockquote, pre, table, details, .card, .sides { margin: 12px 0; }
  :is(h3, h4) + p { margin-top: 4px; }
  p, dd, blockquote, figcaption, caption, small { color: var(--soft); }
  strong, b, th, dt, summary { font-weight: 600; color: var(--ink); }
  ul, ol { padding-left: 20px; }
  li + li { margin-top: 8px; }
  li:has(> :is(h3, h4, p)) + li { margin-top: 20px; }
  li::marker { color: var(--soft); }
  dd { margin: 0 0 12px; }
  a { color: var(--good); text-underline-offset: 3px; }
  hr { height: 1px; margin: 32px 0; border: 0; background: var(--line); }
  blockquote { padding-left: 16px; border-left: 2px solid var(--line); }
  small, figcaption, caption { font-size: 14px; line-height: 20px; }
  figcaption, caption { padding: 8px 0; text-align: left; }
  mark { border-radius: 4px; background: var(--bad-soft); color: var(--bad); }
  img, video, canvas, svg { max-width: 100%; }
  img, video, canvas { height: auto; border: 1px solid var(--line); border-radius: 10px; }
  svg { color: var(--ink); font-family: inherit; }
  code, pre, kbd, samp { font: 13px/21px var(--mono); font-variant-ligatures: none; }
  :not(pre) > code, kbd {
    padding: 2px 5px;
    border-radius: 5px;
    background: var(--raised);
    box-shadow: inset 0 0 0 1px var(--line);
  }
  pre {
    overflow-x: auto;
    padding: 12px 16px;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--raised);
    overflow-wrap: normal;
  }
  table {
    display: block;
    width: max-content;
    max-width: 100%;
    overflow-x: auto;
    border-collapse: collapse;
    font-size: 14px;
    line-height: 20px;
    overflow-wrap: break-word;
  }
  th, td {
    min-width: 88px;
    padding: 10px 12px;
    border-bottom: 1px solid var(--line);
    text-align: left;
    vertical-align: top;
  }
  thead th { color: var(--soft); font-weight: 500; }
  button, input, select, textarea { font: inherit; font-size: 14px; line-height: 20px; }
  button, select, textarea, input:not([type="range"], [type="checkbox"], [type="radio"]) {
    min-height: 32px;
    max-width: 100%;
    padding: 5px 12px;
    border: 1px solid var(--line);
    border-radius: 7px;
    background: var(--raised);
    color: var(--ink);
  }
  button { font-weight: 500; text-align: left; cursor: pointer; }
  button:hover { border-color: var(--soft); }
  button[aria-pressed="true"], button[aria-selected="true"], button.primary {
    border-color: transparent;
    background: var(--strong);
    color: var(--on-strong);
  }
  button:disabled { opacity: 0.5; cursor: default; }
  :focus-visible { outline: 2px solid var(--soft); outline-offset: 2px; }
  input { max-width: 100%; accent-color: var(--good); }
  label { font-size: 14px; line-height: 20px; }
  output { font-weight: 600; font-variant-numeric: tabular-nums; }
  summary { cursor: pointer; }
  .card {
    padding: 16px;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--raised);
  }
  .sides {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
    gap: 16px;
  }
  .sides > * { min-width: 0; margin: 0; }
  :is(.card, .sides > *, li, td, blockquote) > :first-child { margin-top: 0; }
  :is(.card, .sides > *, li, td, blockquote) > :last-child { margin-bottom: 0; }
  .good { color: var(--good); }
  .bad { color: var(--bad); }
  .card.good, td.good, span.good { background: var(--good-soft); }
  .card.bad, td.bad, span.bad { background: var(--bad-soft); }
  :is(th, td):first-child:not(.good, .bad) { padding-left: 0; }
  span:is(.good, .bad) { padding: 1px 7px; border-radius: 6px; }
  @media (max-width: 480px) {
    body { padding: 20px 16px 40px; }
    h1 { font-size: 24px; line-height: 30px; }
  }
}
`;
