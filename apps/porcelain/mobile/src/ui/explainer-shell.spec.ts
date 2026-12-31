import { chromium } from "playwright";
import { expect, onTestFinished, test } from "vitest";
import { shellPage, tellScript } from "./explainer-shell.ts";

const folder = "http://machine.test/ticket/explainer/";
const lines = { porcelain: "open", path: "src/retry.ts", startLine: 1, endLine: 2 };
const selected = { porcelain: "selected", words: "It retries less." };

test.each([
  ["a popup", `open("http://outside.test/")`, "allow-popups"],
  ["the whole page", `top.location = "http://outside.test/"`, "sandboxed"],
  ["another app", `top.location = "intent://outside.test/#Intent;end"`, "sandboxed"],
  ["its own frame", `location = "http://outside.test/?read=code"`, "frame-src 'self'"],
])("an explainer talks to the app and can't leave through %s", async (_way, leave, refusal) => {
  const browser = await chromium.launch();
  onTestFinished(() => browser.close());
  const page = await browser.newPage();
  const asked: string[] = [];
  const heard: unknown[] = [];
  const said: string[] = [];
  const explainer = `<script>onmessage = ({ data }) => {
    parent.postMessage({ porcelain: "other" }, "*");
    parent.postMessage({ ...${JSON.stringify(lines)}, theme: data.theme }, "*");
    parent.postMessage(${JSON.stringify(selected)}, "*");
    ${leave};
  };</script>`;
  await page.route("**/*", (route) => {
    const url = route.request().url();
    asked.push(url);
    const body = url === folder ? shellPage("index.html?theme=dark") : explainer;
    return route.fulfill({ contentType: "text/html", body });
  });
  await page.exposeFunction("hear", (text: string) => heard.push(JSON.parse(text)));
  page.on("console", (message) => said.push(message.text()));
  await page.addInitScript("window.ReactNativeWebView = { postMessage: (text) => hear(text) }");
  await page.goto(folder);
  await page.evaluate(tellScript({ porcelain: "theme", theme: "dark" }));

  await expect.poll(() => said.join("\n")).toContain(refusal);
  expect(heard).toEqual([{ ...lines, theme: "dark" }, selected]);
  expect(page.url()).toBe(folder);
  expect(page.context().pages()).toHaveLength(1);
  expect(asked).toEqual([folder, `${folder}index.html?theme=dark`]);
});
