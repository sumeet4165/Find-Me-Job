import assert from "node:assert/strict";
import { metrics } from "./src/insights.js";
const apps = ["Submitted", "Interview", "Rejected", "Withdrawn"].map(
  (status, id) => ({ id, created: new Date(), data: { status } }),
);
const m = metrics(apps, [{ owner: 1, created: new Date() }]);
assert.equal(m.today, 4);
assert.equal(m.coverage, 50);
assert.equal(m.queue[0].id, 0);
assert.equal(m.reviewedToday, 1);
assert.equal(metrics([]).coverage, 0);
console.log("Coverage, open queue, daily counts and empty dashboard passed");
import { generateWithRetry } from "./src/retry.js";
for (const method of ["POST", "GET", "DELETE"])
  for (const status of [200, 400, 429, 502, 503, 504]) {
    let calls = 0;
    const result = await generateWithRetry(
      async () => ({
        status: ++calls === 1 ? status : 200,
      }),
      method,
    );
    const transient = method === "GET" && [502, 503, 504].includes(status);
    assert.equal(calls, transient ? 2 : 1);
    assert.equal(result.status, transient ? 200 : status);
  }
console.log(
  "Only transient AI reads retry. Generation, delete and rate-limit checks passed",
);
import { skillCoverage, fullMatchQueue } from "./src/insights.js";
const jobs = [{ id: 2, data: { skills: " Java, SQL, java " } }];
const a = {
  id: 1,
  data: {
    jobId: 2,
    status: "Submitted",
    resume: { skills: [{ Skill: "JavaScript" }, { Skill: "sql" }] },
  },
};
assert.deepEqual(skillCoverage(a, jobs), {
  matched: ["sql"],
  missing: ["java"],
  percent: 50,
});
assert.equal(skillCoverage(a, []), null);
const all = { id: 2, data: { ...a.data, resume: { skills: "SQL;JAVA" } } };
const withdrawn = { ...all, data: { ...all.data, status: "Withdrawn" } };
assert.deepEqual(fullMatchQueue([withdrawn, a, all], jobs), [all]);
assert.equal(all.data.status, "Submitted");
console.log(
  "Exact skill coverage, duplicates, missing jobs and review queue passed",
);
