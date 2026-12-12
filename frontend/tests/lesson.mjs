import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage();
page.setDefaultTimeout(18000);
const errors = [],
  clips = new Set();
page.on("pageerror", (e) => {
  errors.push(e);
  console.error(e);
});
page.on("response", (r) => {
  if (r.url().includes("voice-") && r.ok())
    clips.add(r.url().split("voice-")[1]);
});
await page.addInitScript(() => {
  const original = AudioBufferSourceNode.prototype.start;
  window.starts = 0;
  AudioBufferSourceNode.prototype.start = function (...args) {
    window.starts++;
    return original.apply(this, args);
  };
});
const click = (name) =>
  page.getByRole("button", { name, exact: true }).first().click();
async function shot(name) {
  await page.waitForTimeout(540);
  console.log(
    name,
    await page.evaluate(() => [
      innerWidth,
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
      window.starts,
    ]),
  );
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({ path: "qa/" + name + ".jpg", quality: 80 });
}
try {
  await page.goto(process.env.APP_URL || "http://127.0.0.1:8002/", {
    waitUntil: "networkidle",
  });
  for (const phone of [false, true]) {
    await page.setViewportSize(
      phone ? { width: 390, height: 844 } : { width: 1360, height: 810 },
    );
    await click("Start tutorial");
    await shot(phone ? "phone-start" : "briefing");
    await page.waitForFunction(() => window.starts > 0);
    if (!phone) {
      await click("Show captions");
      await page.locator(".fw-caption").waitFor();
      await click("Mute tutorial");
      await click("Replay guidance");
      await click("Show captions");
      await click("Start shift");
      await page.waitForSelector(".waypoint");
      await shot("walk");
      await click("Take me inside");
      await click("Find the terminal");
      await shot("checkout");
      await click("Back");
      await page.keyboard.down("ArrowUp");
      await page.getByText("Find the terminal").first().waitFor();
      await page.keyboard.up("ArrowUp");
      await click("Find the terminal");
      await page.waitForTimeout(500);
      await page.keyboard.press("e");
    } else await click("Skip walking · Use 2D tutorial");
    await page.waitForSelector(".fw-bars");
    await shot(phone ? "phone-lesson" : "forecast-guide");
    await click("Enlarge chart");
    await page.locator("dialog .fw-barsGrid button").nth(7).click();
    await shot(phone ? "phone-guide" : "field-guide");
    await click("Got it");
    await click("Plan my order");
    await click("Explain orders");
    await page.waitForTimeout(400);
    await page.keyboard.press("Escape");
    for (const size of phone
      ? ["Smaller", "Larger"]
      : ["Suggested", "Larger"]) {
      await shot(phone ? "phone-order" : "order-" + size);
      await page
        .getByRole("button", { name: new RegExp(size) })
        .first()
        .click();
      await page.waitForTimeout(450);
      await click("Run 16 days");
      await page.getByLabel("Practice day").fill("6");
      assert(await page.getByText("See results").isDisabled());
      await click("Enlarge stock chart");
      await page.waitForTimeout(400);
      await click("Got it");
      await click("Day 8");
      await shot(phone ? "phone-stock" : "delivery");
      await click("See results");
      await shot(phone ? "phone-report" : "report-" + size);
      if (size !== "Larger") await click("Try a larger order");
    }
    await page.waitForResponse((r) =>
      r.url().endsWith(phone ? "voice-15.mp3" : "voice-14.mp3"),
    );
    await click(phone ? "Open inventory" : "Visit my shelf");
    await page.waitForSelector(phone ? "#results" : ".shelf");
    if (!phone) {
      await page.waitForSelector(".play canvas");
      assert.equal(await page.getByLabel("Stock day").inputValue(), "8");
      await page.waitForTimeout(1500);
      await shot("first-shelf");
    }
    await page.locator(".brand").click();
  }
  assert.equal(errors.length, 0);
  console.log("PASS", clips);
} catch (e) {
  await page.screenshot({ path: "qa/lesson-error.jpg" });
  throw e;
} finally {
  await browser.close();
}
