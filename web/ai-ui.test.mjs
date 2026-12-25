import { origin, demoFile } from "./test-target.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const passwords = JSON.parse(
  fs.readFileSync(demoFile),
);
const base = origin;
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const role of [
    "admin",
    "seeker",
    ...(process.env.LIVE_AI === "1" ? ["employer"] : []),
  ]) {
    const page = await browser.newPage();
    page.setDefaultTimeout(12000);
    page.on("pageerror", (err) => {
      throw err;
    });
    const email = role + "@demo.findmejob.test";
    await page.goto(base + "/login");
    await page.fill("[type=email]", email);
    await page.fill("[type=password]", passwords[email]);
    await page.click("form button:not([type=button])");
    await page.waitForSelector(".avatar");
    if (role === "admin") {
      await page.getByLabel("Local daily budget").waitFor();
      const refreshed = page.waitForResponse((r) =>
        r.url().endsWith("/ai/metrics"),
      );
      await page.getByRole("button", { name: "Refresh", exact: true }).click();
      assert((await refreshed).ok());
      console.log("Live admin metrics and refresh passed");
    } else if (role === "employer") {
      await page.goto(base + "/jobs");
      await page.getByRole("button", { name: "Create job" }).click();
      await page
        .getByLabel(/^Job title/)
        .fill("Senior Java Engineer for distributed systems");
      await page
        .getByLabel("Skills", { exact: true })
        .fill(
          "Spring Boot, Redis, Kafka, PostgreSQL, Docker, observability, mentoring",
        );
      const field = page.locator("form textarea").first();
      const draft = page.getByRole("button", {
        name: "Draft job description",
        exact: true,
      });
      await draft.click();
      const sizes = new Set();
      const end = Date.now() + 45000;
      while (Date.now() < end) {
        const len = (await field.inputValue()).length;
        if (len) sizes.add(len);
        if (await draft.isVisible()) break;
        await page.waitForTimeout(30);
      }
      assert(await draft.isVisible());
      assert(!(await page.locator("[role=alert]").count()));
      assert((await field.inputValue()).length > 80);
      console.log("Live draft rendered without publishing. Observed lengths", [
        ...sizes,
      ]);
    } else {
      await page.goto(base + "/tools?task=recommend");
      await page
        .getByRole("button", { name: "Find matches without Gemini" })
        .click();
      await page.locator(".listing").first().waitFor();
      assert((await page.locator(".listing").count()) <= 5);
      // Isolate history writes from a real account, even when its conversation is empty.
      let clears = 0,
        attempts = 0;
      await page.route("**/api/ai/history", (r) => {
        if (r.request().method() === "DELETE") clears++;
        return r.fulfill({ json: [] });
      });
      await page.route("**/api/ai/stream/coach", (r) =>
        r.fulfill({
          contentType: "application/x-ndjson",
          body:
            ++attempts === 1
              ? JSON.stringify({ error: "Gemini timed out." }) + "\n"
              : [
                  { state: "working" },
                  { delta: "Sample " },
                  { delta: "opening" },
                  { state: "done" },
                ]
                  .map((x) => JSON.stringify(x))
                  .join("\n") + "\n",
        }),
      );
      await page.goto(base + "/tools?task=coach");
      await page.getByText("Show my saved jobs", { exact: true }).click();
      await page.getByRole("button", { name: "Send", exact: true }).click();
      await page.getByRole("alert").waitFor();
      assert.equal(
        await page.getByLabel("Message").inputValue(),
        "Show my saved jobs",
      );
      await page.getByRole("button", { name: "Retry" }).click();
      await page.getByText("Sample opening", { exact: true }).waitFor();
      await page.getByRole("button", { name: "Clear history" }).click();
      await page.getByText("What would you like to explore?").waitFor();
      for (const [width, height] of [
        [1024, 640],
        [1280, 720],
        [1366, 768],
        [1440, 780],
      ]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() =>
          window.scrollTo({ top: 0, behavior: "instant" }),
        );
        const pane = await page.locator(".chatPane").boundingBox();
        console.log(width, height, pane.y + pane.height);
        assert(pane.y + pane.height <= height + 1);
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        );
      }
      assert.equal(clears, 1);
      console.log(
        "Live local retrieval and simulated coach send, render and clear passed",
      );
    }
    for (const width of [390, 1360]) {
      await page.setViewportSize({ width, height: 840 });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      );
    }
    await page.close();
  }
} finally {
  await browser.close();
}
