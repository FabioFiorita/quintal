import { liveEventSchema } from "@porcelain/contracts";
import { expect, test } from "vitest";
import { limitClaim, testDaemon, testRepository } from "../../testing.ts";

async function* eventsIn(body: ReadableStream<Uint8Array>) {
  const decoder = new TextDecoder();
  let waiting = "";
  for await (const chunk of body) {
    const messages = (waiting + decoder.decode(chunk, { stream: true })).split("\n\n");
    waiting = messages.pop() ?? "";
    for (const message of messages) {
      yield liveEventSchema.parse(JSON.parse(message.replace(/^data: /, "")));
    }
  }
}

test("a reader starts with every version, then sees each change once and in order", async () => {
  const { call, review } = testDaemon();
  const { id, headSha } = await review(testRepository().root);
  const { body, headers } = await call("GET", "/events");
  expect(headers.get("content-type")).toContain("text/event-stream");
  const events = eventsIn(body!);
  const next = async () => (await events.next()).value;
  expect(await next()).toEqual({
    type: "connected",
    protocolVersion: 1,
    topics: [{ topicId: id, version: 1, headSha }],
  });
  await call("POST", `/topics/${id}/claims`, { claims: [limitClaim, { ...limitClaim, id: "b" }] });
  await call("PUT", `/topics/${id}/claims/limit/decision`, { choice: "approve", headSha });
  await call("DELETE", `/topics/${id}/claims/b`);
  for (const version of [2, 3, 4]) {
    expect(await next()).toEqual({ type: "topic.updated", topicId: id, version, headSha });
  }
  await events.return(undefined);
});

test("a change that fails leaves the topic and its version alone", async () => {
  const { call, review, store, published } = testDaemon();
  const { id } = await review(testRepository().root);
  const before = published.length;
  expect((await call("DELETE", `/topics/${id}/claims/none`)).status).toBe(404);
  expect(store.topic(id).version).toBe(1);
  expect(published).toHaveLength(before);
});
