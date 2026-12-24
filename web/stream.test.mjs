import assert from "node:assert/strict";
import { streamText } from "./src/stream.js";
const text = "Java · कैरियर 👩🏽‍💻 testing ".repeat(25);
globalThis.sessionStorage = { token: "synthetic" };
globalThis.document = { hidden: false };
for (const reduced of [true, false]) {
  globalThis.window = { matchMedia: () => ({ matches: reduced }) };
  const bytes = new TextEncoder().encode(
    JSON.stringify({ delta: text }) + '\n{"state":"done"}\n',
  );
  globalThis.fetch = async () =>
    new Response(
      new ReadableStream({
        start(c) {
          c.enqueue(bytes.slice(0, 19));
          c.enqueue(bytes.slice(19));
          c.close();
        },
      }),
    );
  const results = [];
  assert.equal(await streamText("job", "{}", (s) => results.push(s)), text);
  assert.equal(results.at(-1), text);
  assert.equal(results.length === 1, reduced);
}
globalThis.fetch = async () => new Response('{"delta":"partial"}\n');
await assert.rejects(
  streamText("job", "{}", () => {}),
  /interrupted/,
);
console.log(
  "Fragmented Unicode, paced rendering, reduced motion and interruption checks passed",
);
