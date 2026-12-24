import { search, openJobs } from "./src/search.js";
import assert from "node:assert/strict";
const jobs = ["Open", "Open", "Draft", "Closed"].map((status, id) => ({
  id,
  data: {
    status,
    companyId: 1,
    title: "Java",
    mode: id ? "Remote" : "Hybrid",
    salaryMax: id ? 90000 : 50000,
    salaryMin: 30000,
  },
}));
const active = openJobs(jobs, [{ id: 1, data: { active: true } }]);
assert.equal(active.length, 2);
assert.equal(
  search(active, { min: 70000, q: "java", mode: ["Remote"] })[0].id,
  1,
);
assert.equal(search(active, { max: 20000 }).length, 0);
assert.equal(search(active, {}, "Oldest first")[0].id, 0);
assert.equal(openJobs(jobs, []).length, 0);
console.log("Search and visibility passed");
