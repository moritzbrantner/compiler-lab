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

test("a step that forms a value marks its line in the tree", async ({ page }) => {
  await page.goto("./");
  const marked = page.getByRole("region", { name: "Tree" }).locator('[aria-current="step"]');
  await expect(marked).toHaveText([/^Subtract/]);
  await page.getByRole("button", { name: "First step" }).click();
  await expect(marked).toHaveText([/^Number1/]);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(marked).toHaveCount(0);
});

test("a compiler that does not load says so and can be tried again", async ({ page }) => {
  await page.route("**/*.wasm", (route) => route.abort());
  await page.goto("./");
  await expect(page.getByRole("alert").filter({ hasText: "did not load" })).toBeVisible();
  await page.unroute("**/*.wasm");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("status")).toHaveText("Formed Subtract: 1 + 2 * 3 - 4");
  // The browser itself reports the blocked file. Any other error is a real one.
  const other = problems.get(page)!.filter((text) => !text.includes("Failed to load resource"));
  problems.set(page, other);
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

test("every page names this lab in its tab and its link preview", async ({ page, request }) => {
  for (const [address, title] of [
    ["./", "Compiler Lab"],
    ["benchmarks/", "Benchmarks | Compiler Lab"],
  ] as const) {
    await page.goto(address);
    await expect(page).toHaveTitle(title);
    const content = (name: string) =>
      page.locator(`meta[property="${name}"]`).getAttribute("content");
    expect(await content("og:title")).toBe(title);
    expect(await content("og:description")).toBe(
      await page.locator('meta[name="description"]').getAttribute("content"),
    );
    const image = new URL((await content("og:image"))!);
    const icon = await page.locator('link[rel="icon"]').getAttribute("href");
    for (const file of [image.pathname, icon!]) {
      expect((await request.get(file)).ok(), file).toBe(true);
    }
  }
});

test("the page links to the other labs", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Labs" }).click();
  await expect(
    page.getByRole("dialog", { name: "Labs" }).getByRole("link", { name: /Cloth Lab/ }),
  ).toHaveAttribute("href", "https://moritzbrantner.github.io/cloth-lab/");
});

test("a benchmark chart reads out the numbers of the table", async ({ page }) => {
  await page.goto("benchmarks/");
  const surface = page.getByRole("region", { name: "Bytes copied" });
  const legend = surface.locator("figcaption");

  for (const line of await surface.locator("polyline").all()) {
    await expect(line).not.toHaveCSS("stroke", "none");
  }
  await surface.getByRole("slider").press("Home");
  await expect(legend).toContainText("Functions 8");
  await surface.getByRole("slider").press("End");
  await expect(legend).toContainText("Functions 128");
  const largest = page.getByRole("row").filter({ has: page.locator('td:text-is("128")') });
  await expect(largest).toHaveCount(2);
  for (const bytes of await largest.locator("td:last-child").allInnerTexts()) {
    await expect(legend).toContainText(bytes);
  }
});
