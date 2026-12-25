import { origin, demoFile } from "./test-target.mjs";
import { chromium } from "playwright";
import { jsPDF } from "jspdf";
import { zipSync, strToU8 } from "fflate";
import fs from "node:fs";
import assert from "node:assert/strict";
import { mentions, parsed } from "./src/uploaded.js";
import { skillCoverage } from "./src/insights.js";
assert.equal(mentions("JavaScript NoSQL", "Java"), false);
assert.equal(mentions("NoSQL", "SQL"), false);
assert(mentions("React.js SpringBoot C++", "C++"));
const text =
  "Built Java APIs using Spring Boot, ReactJS and MySQL. Improved processing by 30 percent.";
const resume = { fileName: "Synthetic.pdf" };
const check = () =>
  skillCoverage({ data: { resume, jobId: 1 } }, [
    { id: 1, data: { skills: "Java, React, Spring Boot, SQL" } },
  ]);
assert.equal(check(), null);
Object.assign(resume, parsed(text, []));
assert.equal(check().matched.length, 3);
assert.equal(check().related, "SQL · MySQL");
const pdf = new jsPDF();
pdf.setFontSize(9);
pdf.text(text, 10, 10);
const files = [
  Buffer.from(pdf.output("arraybuffer")),
  Buffer.from(
    zipSync({
      "word/document.xml": strToU8(
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>' +
          text +
          "</w:t></w:r></w:p></w:body></w:document>",
      ),
    }),
  ),
];
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  const base = origin;
  const email = "seeker@demo.findmejob.test";
  await p.route("**/api/resumes", (route) =>
    route.fulfill({
      json: ["pdf", "docx"].map((ext, i) => ({
        id: i + 1,
        data: {
          name: "Synthetic." + ext,
          fileName: "Synthetic." + ext,
          bytes: files[i].length,
        },
      })),
    }),
  );
  await p.route("**/api/resumes/*/document", (route) =>
    route.fulfill({
      body: files[Number(route.request().url().split("/").at(-2)) - 1],
    }),
  );
  const calls = [];
  await p.route("**/api/ai/*", async (route) => {
    const input = JSON.parse(route.request().postDataJSON().input);
    const task = route.request().url().split("/").pop();
    const experience =
      task === "gap" ? input.experience : input.resume.experience[0];
    assert(experience.includes("Improved processing by 30 percent"));
    calls.push(task);
    if (process.env.LIVE_AI === "1") return route.continue();
    return route.fulfill({
      json: {
        text: JSON.stringify(
          task === "gap"
            ? { matching: ["Java"], partial: [], missing: [], learning: [] }
            : { score: 80, strengths: ["Java"] },
        ),
      },
    });
  });
  await p.goto(base + "/login");
  await p.fill("[type=email]", email);
  await p.fill(
    "[type=password]",
    JSON.parse(fs.readFileSync(demoFile))[
      email
    ],
  );
  await p.click("form button:not([type=button])");
  await p.waitForSelector(".avatar");
  await p.goto(base + "/resumes");
  await p.locator(".extract").nth(1).waitFor({ state: "attached" });
  let dialogs = 0;
  p.on("dialog", (d) => {
    dialogs++;
    return d.accept();
  });
  for (const [i, task] of ["analyze", "gap"].entries()) {
    await p.goto(base + "/resumes");
    await p
      .locator('a[href="/tools?task=' + task + "&cv=" + (i + 1) + '"]')
      .click();
    await p.waitForSelector("details:has(.extract)");
    assert.equal(calls.length, i);
    await p.locator(".fileInfo p").first().waitFor();
    assert.equal(await p.locator("select").last().inputValue(), String(i + 1));
    await p
      .getByRole("button", { name: "Analyze with Gemini", exact: true })
      .click();
    await p
      .locator("[role=alert],main progress,main .insight section")
      .first()
      .waitFor({ timeout: 75000 });
    if (await p.locator("[role=alert]").count())
      throw Error(await p.locator("[role=alert]").innerText());
    console.log(task, "passed", process.env.LIVE_AI === "1" ? "live" : "stub");
  }
  assert.equal(dialogs, 0);
  assert.deepEqual(calls, ["feedback", "gap"]);
} finally {
  await browser.close();
}
