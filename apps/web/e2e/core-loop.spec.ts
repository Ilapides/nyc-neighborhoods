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

  // The first practice question is always a multiple-choice type
  // (see components/game/GameScreen.tsx's fixed type sequence), so this
  // is deterministic regardless of the session's random seed.
  const choices = page.getByRole("group", { name: "Answer choices" }).getByRole("button");
  await expect(choices.first()).toBeVisible();
  const firstQuestionPrompt = await page.locator("p.text-lg.font-semibold").textContent();

  await choices.first().click();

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

test("learn mode shows a guided neighborhood tour", async ({ page }) => {
  await page.goto("/learn");
  await expect(page.getByTestId("map-view")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("button", { name: "Next" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Previous" })).toBeDisabled();
});
