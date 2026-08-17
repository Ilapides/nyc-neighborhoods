import { expect, test } from "@playwright/test";

test("home page shows the three game modes", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "NYC Neighborhoods" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Practice/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Challenge/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Learn/ })).toBeVisible();
});

test("practice mode: answer a question and advance to the next one", async ({ page }) => {
  await page.goto("/practice");

  const map = page.getByTestId("map-view");
  await expect(map).toBeVisible({ timeout: 15_000 });

  // Practice mode's question type is adaptively chosen (see
  // packages/domain/src/learning/selection.ts:chooseAdaptiveQuestionType),
  // so the first question can legitimately be any of the three types —
  // this must handle both the multiple-choice ones and the tap-the-map one.
  const firstQuestionPrompt = await page.locator("p.text-lg.font-semibold").textContent();
  const choices = page.getByRole("group", { name: "Answer choices" }).getByRole("button");
  if (await choices.first().isVisible({ timeout: 5_000 }).catch(() => false)) {
    await choices.first().click();
  } else {
    const box = await map.boundingBox();
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
  }

  await expect(page.getByText(/Correct|Not quite/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Next" })).toBeVisible();

  await page.getByRole("button", { name: "Next" }).click();

  // A new question replaces the feedback panel.
  await expect(page.getByRole("button", { name: "Next" })).toBeHidden();
  const nextPrompt = await page.locator("p.text-lg.font-semibold").textContent();
  expect(nextPrompt).toBeTruthy();
  expect(firstQuestionPrompt).toBeTruthy();
});

test("challenge mode loads a scored session", async ({ page }) => {
  await page.goto("/challenge");
  await expect(page.getByTestId("map-view")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/Question 1 of 10/)).toBeVisible();
});

test("learn mode overview shows the full city, labeled, with no scoring UI", async ({ page }) => {
  await page.goto("/learn");
  await expect(page.getByTestId("map-view")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("tab", { name: "overview", selected: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start tour" })).toBeVisible();
});

test("learn mode tour is a guided one-at-a-time walkthrough", async ({ page }) => {
  await page.goto("/learn");
  await expect(page.getByTestId("map-view")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("tab", { name: "tour" }).click();
  await expect(page.getByRole("button", { name: "Next" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Previous" })).toBeDisabled();
});
