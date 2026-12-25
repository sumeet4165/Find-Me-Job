import { origin, demoFile } from "./test-target.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
const base = origin + "/api";
const passwords = JSON.parse(
  fs.readFileSync(demoFile),
);
async function login(role) {
  const email = role + "@demo.findmejob.test";
  const res = await fetch(base + "/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: passwords[email] }),
  });
  assert(res.ok);
  const { jwt } = await res.json();
  return async (path, body, expected = 200, method) => {
    const res = await fetch(base + path, {
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + jwt,
      },
      method: method || (body ? "POST" : "GET"),
      body: body ? JSON.stringify(body) : undefined,
    });
    assert.equal(res.status, expected, path);
    return res;
  };
}
const user = await login("seeker"),
  admin = await login("admin");
await user("/ai/metrics", null, 403);
const stats = async () => await (await admin("/ai/metrics")).json();
const history = async () => await (await user("/ai/history")).json();
assert.equal(
  (await history()).length,
  0,
  "Use an empty demo conversation. Existing chat left intact.",
);
const before = await stats();
async function ask(input, localOnly = true) {
  const response = await user("/ai/stream/coach", { input, localOnly });
  const events = (await response.text())
    .trim()
    .split("\n")
    .map((s) => JSON.parse(s));
  const error = events.find((x) => x.error);
  if (error) return error;
  assert.equal(events.at(-1).state, "done");
  assert(events.some((x) => x.delta));
  return events.find((x) => x.source);
}
try {
  for (const q of [
    "Show my saved jobs",
    "Find remote Java openings I haven’t applied to",
    "Summarize my application statuses",
  ]) {
    assert.deepEqual(await ask(q), { source: "Local" });
  }
  const q = "Give me a single short Java interview practice tip.";
  assert((await ask(q)).error);
  assert.equal((await stats()).provider, before.provider);
  assert.equal((await history()).length, 6);
  console.log("3 local answers, 0 Gemini attempts. Local-only advice blocked.");
  await user("/ai/history", null, 200, "DELETE");
  if (process.env.LIVE_AI === "1") {
    const result = await ask(q, false);
    assert(
      ["Gemini", "Cached"].includes(result.source),
      JSON.stringify(result),
    );
    assert.deepEqual(await ask(q, false), { source: "Cached" });
    assert.equal(
      (await stats()).provider - before.provider,
      result.source === "Gemini" ? 1 : 0,
    );
    console.log(result.source, "then Cached");
  }
} finally {
  await user("/ai/history", null, 200, "DELETE");
}
