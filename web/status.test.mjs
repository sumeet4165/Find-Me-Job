import { origin, demoFile } from "./test-target.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(8000);
  p.on("pageerror", (err) => {
    throw err;
  });
  const base = origin;
  const email = "employer@demo.findmejob.test";
  const item = {
    id: 999999,
    owner: 999999,
    created: new Date().toISOString(),
    data: {
      jobId: 999999,
      name: "Example",
      resume: {},
      status: "Submitted",
      history: [],
    },
  };
  const path = "**/api/applications";
  await p.route(path, (r) => r.fulfill({ json: [item] }));
  await p.route(path + "/999999/**", (r) => {
    const req = r.request();
    if (req.method() === "GET") return r.fulfill({ json: [] });
    const status = req.url().split("/").pop();
    const { interview } = req.postDataJSON();
    item.data.status = status;
    item.data.interview = interview;
    item.data.history.push({ status, interview, at: new Date().toISOString() });
    return r.fulfill({ json: item });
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
  await p.goto(base + "/applications/999999");
  await p.getByLabel("New status").selectOption("Shortlisted");
  await p.getByText("Confirm shortlist", { exact: true }).click();
  await p.getByText("Status updated to Shortlisted").waitFor();
  await p.getByLabel("New status").selectOption("Interview");
  await p.locator("input[type=datetime-local]").fill("2035-05-04T12:30");
  await p.getByText("Schedule interview", { exact: true }).click();
  await p.getByText(/Interview scheduled/).waitFor();
  assert.deepEqual(
    item.data.history.map((x) => x.status),
    ["Shortlisted", "Interview"],
  );
  console.log(
    "Shortlisting and interview confirmations passed with simulated status writes",
  );
} finally {
  await browser.close();
}
