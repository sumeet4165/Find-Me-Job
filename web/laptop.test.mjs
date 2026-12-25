import { origin, demoFile } from "./test-target.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const base = origin;
const passwords = JSON.parse(
  fs.readFileSync(demoFile),
);
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const role of ["seeker", "employer", "admin"]) {
    const p = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(8000);
    p.on("pageerror", (e) => {
      throw e;
    });
    const email = role + "@demo.findmejob.test";
    await p.goto(base + "/login");
    await p.fill("[type=email]", email);
    await p.fill("[type=password]", passwords[email]);
    await p.click("form button:not([type=button])");
    await p.waitForSelector(".avatar");
    const shot = async (name) => {
      if (process.env.SHOTS)
        await p.screenshot({ path: process.env.SHOTS + "/" + name + ".png" });
    };
    if (role === "seeker") {
      const letter =
        "Dear hiring team,\n\n" +
        (
          "I built accessible interfaces and worked with support teams to simplify how customers find their next job. ".repeat(
            4,
          ) + "\n\n"
        ).repeat(4) +
        "Best regards,\nAarav";
      await p.route("**/api/ai/stream/cover", (r) =>
        r.fulfill({
          contentType: "application/x-ndjson",
          body: JSON.stringify({ delta: letter }) + '\n{"state":"done"}\n',
        }),
      );
      await p.goto(base + "/tools?task=cover");
      const field = p.getByRole("textbox", {
        name: "Cover letter",
        exact: true,
      });
      await field.waitFor();
      await p.getByRole("button", { name: "Generate draft" }).click();
      await p.getByText("Saved in this tab").first().waitFor();
      assert.equal(await field.inputValue(), letter);
      await shot("letter");
      for (const [width, height] of [
        [1440, 780],
        [1366, 768],
        [1280, 720],
        [1024, 650],
        [390, 844],
      ]) {
        await p.setViewportSize({ width, height });
        const b = await field.boundingBox();
        if (width >= 1024)
          assert(
            Math.min(height, b.y + b.height) - b.y >= 340,
            "Editor too short " + width,
          );
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      }
      await p.setViewportSize({ width: 1280, height: 720 });
      await p.getByRole("button", { name: "Expand editor" }).click();
      await p.getByLabel("Expanded cover letter").fill("Edited draft");
      await p.keyboard.press("Escape");
      await p.reload();
      await field.waitFor();
      assert.equal(await field.inputValue(), "Edited draft");
      await p.getByRole("button", { name: "Clear", exact: true }).click();
      await p.getByRole("button", { name: "Restore" }).click();
      assert.equal(await field.inputValue(), "Edited draft");
      const job = p.locator(".letterSettings select").last();
      for (let i = 0; i < (await job.locator("option").count()); i++) {
        await job.selectOption({ index: i });
        if (await p.getByText("Use in application").count()) break;
      }
      await field.fill("Application draft");
      await p.getByText("Use in application").click();
      await p.getByText("Continue", { exact: true }).click();
      await field.waitFor();
      assert.equal(await field.inputValue(), "Application draft");
      await shot("appStep");
    }
    for (const path of role === "employer"
      ? ["/applications", "/jobs", "/screening"]
      : role === "admin"
        ? ["/", "/users"]
        : ["/tools", "/resumes", "/applications"]) {
      await p.goto(base + path);
      await p.waitForSelector(".avatar");
      if (path === "/jobs")
        await p.getByText("Create job", { exact: true }).click();
      await shot(role + path.substring(1));
      for (const width of [1440, 1280, 1100, 1024, 390]) {
        await p.setViewportSize({ width, height: 760 });
        const widths = await p.evaluate(() => [
          document.documentElement.scrollWidth - innerWidth,
          ...Array.from(
            document.querySelectorAll(".scroll"),
            (el) => el.scrollWidth - el.clientWidth,
          ),
        ]);
        assert(
          Math.max(...widths) <= 1,
          role + " " + path + " overflow at " + width + " " + widths,
        );
      }
      await p.setViewportSize({ width: 1280, height: 720 });
    }
    console.log(role, "checked");
    await p.close();
  }
} finally {
  await browser.close();
}
