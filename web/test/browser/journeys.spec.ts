import { type Page, expect, test } from "@playwright/test";
import { transition } from "xstate";

import { type Event, type State, addressOf, addresses, machine, typed } from "../journeys/model";
import { name, planJourneys, start } from "../journeys/plan";

const { journeys } = planJourneys();

async function act(page: Page, event: Event) {
  switch (event.type) {
    case "OPEN": {
      const menu = page.getByRole("button", { name: "Menu" });
      if (await menu.isVisible()) await menu.click();
      return page.getByRole("link", { name: event.link, exact: true }).first().click();
    }
    case "PICK":
      return page.getByRole("button", { name: event.button, exact: true }).click();
    case "FIRST STEP":
      return page.getByRole("slider").press("Home");
    case "LAST STEP":
      return page.getByRole("slider").press("End");
    case "PRESS FIRST STEP":
      return page.getByRole("button", { name: "First step" }).click();
    case "PRESS NEXT":
      return page.getByRole("button", { name: "Next", exact: true }).click();
    case "PRESS PREVIOUS":
      return page.getByRole("button", { name: "Previous", exact: true }).click();
    case "BACK":
      return page.goBack();
    case "FORWARD":
      return page.goForward();
    case "RELOAD":
      return page.reload();
    case "TYPE PROGRAM":
      await page.getByRole("textbox", { name: "Source" }).fill(typed);
      return page.getByRole("button", { name: "Read this program" }).click();
  }
}

async function expectState(page: Page, state: State) {
  const address = addressOf(state);
  const shown = addresses[address]!;
  await expect(page).toHaveURL((url) => url.pathname + url.search === `/compiler-lab${address}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(shown.heading);
  await expect(page.getByRole("main").locator('[aria-pressed="true"]')).toHaveText(
    shown.pressed ? [shown.pressed] : [],
  );
  if (!address.startsWith("/benchmarks/")) {
    await expect(page.getByRole("region", { name: "Tokens" })).toBeVisible();
    await expect(page.getByRole("status")).toHaveText(shown.says ? [shown.says] : []);
    await expect(page.getByRole("region", { name: "Tree" })).toHaveCount(shown.errors ? 0 : 1);
    const errors = page.getByRole("region", { name: "Errors" }).locator("[data-code]");
    await expect(errors).toHaveCount(shown.errors?.length ?? 0);
    for (const [index, code] of (shown.errors ?? []).entries()) {
      await expect(errors.nth(index)).toContainText(code);
    }
  }
}

test.describe.configure({ mode: "parallel" });

for (const [index, journey] of journeys.entries()) {
  test(`journey ${index + 1} of ${journeys.length}`, async ({ page }) => {
    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(error.message));
    await page.goto("./");
    let state: State = start;
    await expectState(page, state);
    for (const event of journey) {
      state = transition(machine, state, event)[0];
      await test.step(name(event), async () => {
        await act(page, event);
        await expectState(page, state);
      });
    }
    expect(problems).toEqual([]);
  });
}

test("a broken link shows the default instead of failing", async ({ page }) => {
  await page.goto("./?example=nope&step=999");
  await expect(page.locator('main [aria-pressed="true"]')).toHaveText("Times before plus");
  await expect(page.getByRole("status")).toHaveText("Formed Subtract: 1 + 2 * 3 - 4");
  await page.goto("benchmarks/?workload=nope");
  await expect(page.locator('main [aria-pressed="true"]')).toHaveText("Short names");
});
