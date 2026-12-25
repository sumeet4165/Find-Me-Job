import { origin, demoFile } from "./test-target.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const base = origin;
const secrets = JSON.parse(
  fs.readFileSync(demoFile),
);
try {
  for (const [role, paths] of Object.entries({
    seeker: ["/", "/saved", "/applications", "/resumes", "/tools", "/profile"],
    employer: [
      "/",
      "/jobs",
      "/company",
      "/applications",
      "/candidates",
      "/screening",
    ],
    admin: ["/", "/users", "/companies", "/metadata"],
  })) {
    const page = await browser.newPage();
    page.setDefaultTimeout(process.env.TEST_AZURE === "1" ? 20000 : 5000);
    page.on("pageerror", (e) => {
      throw e;
    });
    await page.goto(base + "/login");
    const email = role + "@demo.findmejob.test";
    await page.fill("[type=email]", email);
    await page.fill("[type=password]", secrets[email]);
    await page.click("form button:not([type=button])");
    await page.waitForSelector(".avatar");
    await page.locator(".feedback button").click();
    if (role === "seeker") {
      const loc = page.getByRole("combobox", { name: "Location", exact: true });
      await loc.fill("ben");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      assert.equal(await loc.inputValue(), "Bengaluru");
      await page.getByRole("button", { name: "Clear Location" }).click();
      await page.locator(".shortcuts button").first().click();
      assert.equal(
        await page
          .locator(".shortcuts button")
          .first()
          .getAttribute("aria-pressed"),
        "true",
      );
      await page.locator(".chips .quiet").click();
      await page.locator(".listing a").first().click();
      await page.waitForSelector(".columns");
      await page.goBack();
      await page.waitForSelector(".listing");
      await page.setViewportSize({ width: 390, height: 820 });
      await page.click(".mobileFilter");
      await page.locator(".filters input[type=checkbox]").first().check();
      await page.click(".filters .done");
      await page.click(".chips .quiet");
      await page.locator(".listing:not(:has(.applied)) a").first().click();
      await page.getByRole("link", { name: "Apply now" }).click();
      await page.locator("button[aria-pressed=true]").first().waitFor();
      for (let step = 1; step <= 3; step++) {
        await page.getByRole("button", { name: "Continue" }).click();
      }
      await page.getByRole("button", { name: "Submit application" }).waitFor();
      await page.getByRole("button", { name: "Resume", exact: true }).click();
      await page.goto(base);
      await page.waitForSelector(".listing");
    }
    for (const path of paths) {
      console.log(role, path);
      if (path !== "/") {
        await page.goto(base + path);
        await page.waitForSelector(".avatar");
        assert.equal(new URL(page.url()).pathname, path);
      }
      if (path === "/users" || path === "/jobs") {
        const field = page.locator(".directory input");
        await field.fill("no-such-entry-029871");
        assert.equal(
          await page.locator(".directory [role=status]").innerText(),
          "0 results",
        );
        await field.fill("");
      }
      if (path === "/company") {
        const city = page.getByRole("combobox", { name: "Headquarters" });
        await city.fill("bang");
        await page.getByRole("option", { name: "Bengaluru" }).click();
        assert.equal(await city.inputValue(), "Bengaluru");
      }
      for (const width of [1360, 390, 1024, 768, 320, 910, 1101]) {
        await page.setViewportSize({ width, height: 900 });
        if (process.env.SHOTS && (width === 1360 || width === 390))
          await page.screenshot({
            path:
              process.env.SHOTS + "/" + role + path.slice(1) + width + ".png",
            animations: "disabled",
          });
        const extent = await page.evaluate(
          () => document.documentElement.scrollWidth,
        );
        assert(extent <= width, role + path + " overflows " + width);
        assert(
          await page
            .locator(".links")
            .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
          "navigation overflow " + role + width,
        );
      }
    }
    console.log(role, "passed");
    await page.close();
  }
} finally {
  await browser.close();
}
