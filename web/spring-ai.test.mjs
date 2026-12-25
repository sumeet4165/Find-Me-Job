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
  return async (path, body, expected = 200) => {
    const res = await fetch(base + path, {
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + jwt,
      },
      method: body ? "POST" : "GET",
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
const metrics = await stats();
assert(metrics.indexed > 0, "Wait for Kafka reconciliation");
console.log(
  "Admin access checks and Kafka job indexing passed",
  metrics.indexed,
  metrics.profiles,
);
async function retrieve(query) {
  const { text } = await (
    await user("/ai/retrieve", {
      input: JSON.stringify({
        resume: "Java Spring Boot microservices",
        ...query,
      }),
    })
  ).json();
  return JSON.parse(text);
}
const jobs = await retrieve({});
assert(jobs.length && jobs.length <= 5);
assert(jobs.some((j) => j.skills.includes("Java")));
assert((await retrieve({ mode: "Remote" })).every((j) => j.mode === "Remote"));
assert.equal((await retrieve({ city: "not-a-real-city" })).length, 0);
console.log("Local retrieval and hard filters passed");
if (process.env.LIVE_AI === "1") {
  const input = JSON.stringify({
    resume: {
      skills: ["Java", "Redis"],
      experience: ["Built Java APIs using Redis."],
    },
    job: { title: "Java developer", skills: "Java, SQL" },
  });
  const analyze = async () =>
    JSON.parse((await (await user("/ai/feedback", { input })).json()).text);
  const report = await analyze();
  assert(report.score >= 0 && report.score <= 100);
  assert.deepEqual(await analyze(), report);
  assert((await stats()).cached > metrics.cached);
  console.log("Structured feedback, cache and counters passed");
  const start = Date.now();
  const stream = await user("/ai/stream/cover", { input });
  let data = "",
    chunks = [];
  for await (const chunk of stream.body.pipeThrough(new TextDecoderStream())) {
    data += chunk;
    chunks.push(Date.now() - start);
  }
  const events = data
    .trim()
    .split("\n")
    .map((row) => JSON.parse(row));
  console.log("Network timings", chunks.slice(0, 8), events.at(-1).error || "");
  assert.equal(events.at(-1).state, "done");
  assert(events.some((e) => e.delta));
  console.log(
    "Streaming draft passed",
    events.length,
    "events, network chunks at ms",
    chunks.slice(0, 8),
  );
}
