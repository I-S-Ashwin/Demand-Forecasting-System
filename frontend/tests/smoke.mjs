import { chromium } from "playwright";
import { strict as assert } from "node:assert";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1360, height: 810 } });
const errors = [];
if (process.env.ULTRA)
  await page.addInitScript(() => (localStorage.quality = "Ultra"));
page.on("pageerror", (e) => {
  console.log(e);
  errors.push(e);
});
page.on("console", (m) => {
  if (["error", "warning"].includes(m.type()))
    console.log(m.text().slice(0, 180));
});
page.on("response", (r) => {
  if (r.status() >= 400) console.log(r.status(), r.url());
});
const click = (name) =>
  page
    .getByRole("button", { name, exact: true })
    .first()
    .click({ timeout: 12000 });
const snap = async (name) => {
  await page.waitForTimeout(700);
  await page.screenshot({
    path: "qa/" + name + ".jpg",
    quality: 84,
    timeout: 25000,
  });
};
try {
  await page.goto(process.env.APP_URL || "http://127.0.0.1:8002/", {
    waitUntil: "networkidle",
  });
  await snap("home");
  await page.setViewportSize({ width: 390, height: 844 });
  await snap("mobile");
  await page.setViewportSize({ width: 1360, height: 810 });
  await click("Enter world");
  await page.waitForSelector("canvas");
  await snap("avatar");
  await click("Mateo");
  await click("Start shift");
  await page.waitForSelector(".play canvas", { timeout: 45000 });
  await page.waitForTimeout(1800);
  await snap("street");
  await click("Terminal");
  await page.keyboard.down("w");
  await page.waitForTimeout(700);
  await page.keyboard.up("w");
  await snap("terminal");
  await click("Forecast lab");
  await page.getByText("Ridge", { exact: true }).first().waitFor();
  await snap("lab");
  await click("Compare six models");
  await click("Inventory");
  await page.getByRole("button", { name: /Simulate/ }).click();
  await page.waitForSelector("#results");
  await click("Finish");
  await snap("outcome");
  await click("History");
  assert(await page.getByText("DAIRY", { exact: true }).count());
  await click("Store floor");
  await page.waitForSelector(".shelf");
  await click("Inspect shelf");
  await page.getByLabel("Stock day").fill("8");
  await page.waitForTimeout(950);
  await snap("shelf");
  await click("Home");
  await click("Watch intro");
  await page.waitForSelector(".movie canvas");
  await page.waitForTimeout(8500);
  await snap("film");
  if (!process.env.FULL_FILM) await click("Skip intro");
  await page.waitForSelector(".play canvas", { timeout: 65000 });
  assert.equal(errors.length, 0);
  console.log("PASS");
} finally {
  await browser.close();
}
