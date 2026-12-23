import { type Page, expect, test } from "@playwright/test";

const problems = new WeakMap<Page, string[]>();

test.beforeEach(({ page }) => {
  const found: string[] = [];
  problems.set(page, found);
  page.on("pageerror", (error) => found.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") found.push(message.text());
  });
});

test.afterEach(async ({ page }) => {
  expect(problems.get(page)).toEqual([]);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("each step marks its text and fades what is not formed yet", async ({ page }) => {
  await page.goto("./");
  const faint = page.getByRole("region", { name: "Tree" }).locator('[data-formed="false"]');
  await expect(faint).toHaveCount(0);
  await expect(page.locator("mark")).toHaveText("1 + 2 * 3 - 4");
  // The minus sign ends "2 * 3" before the sum is formed.
  await page.goto("./?step=6");
  await expect(page.getByRole("status")).toHaveText(
    "- has strength 1 but 4 is needed here, so the value before it is complete.",
  );
  await expect(page.locator("mark")).toHaveText("-");
  await expect(faint).toHaveText([/^Statement/, /^Subtract/, /^Add/, /^Multiply/, /^Number4/]);
});

test("typed text is shown as text and marked at the right place", async ({ page }) => {
  await page.goto("./");
  const box = page.getByRole("textbox", { name: "Source" });
  await box.fill("// \u{1F600} <b>\nlet a = 7;");
  await page.getByRole("button", { name: "Read this program" }).click();
  await expect(page.locator("mark")).toHaveText("7");
  await box.fill("((((");
  await page.getByRole("button", { name: "Read this program" }).click();
  await expect(page.getByRole("region", { name: "Errors" })).toContainText("expected expression");
  await box.fill("(".repeat(2000));
  await page.getByRole("button", { name: "Read this program" }).click();
  await expect(page.getByRole("region", { name: "Errors" })).toContainText("nested too deeply");
});

test("the page links to the other labs", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Labs" }).click();
  await expect(
    page.getByRole("dialog", { name: "Labs" }).getByRole("link", { name: /Cloth Lab/ }),
  ).toHaveAttribute("href", "https://moritzbrantner.github.io/cloth-lab/");
});
