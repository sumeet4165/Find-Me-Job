import { lines, pdf, templates } from "./src/resumeData.js";
import assert from "node:assert/strict";
const data = {
  name: "Demo",
  experience: [{ Role: "Developer", Employer: "Studio" }],
  skills: "Java",
  summary: "Engineering experience ".repeat(600),
};
assert.equal(lines(data, "experience")[0], "Developer · Studio");
assert.equal(lines(data, "skills")[0], "Java");
for (const template of templates) {
  const doc = await pdf({ ...data, template });
  assert(doc.getNumberOfPages() > 1);
  assert(doc.output().startsWith("%PDF"));
}
console.log("Legacy sections and four multi-page PDF exports passed");
