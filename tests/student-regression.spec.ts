import { test, expect, type Page } from "@playwright/test";

const password = "TestPass!2026";

async function signUp(
  page: Page,
  name: string,
  email: string,
  role: "student" | "teacher" | "admin" = "student",
) {
  await page.goto("/auth");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  if (role !== "student")
    await page.getByLabel("Local workspace").selectOption(role);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).not.toHaveURL(/\/auth/);
}

test("wrong answer, correction, revision, sequential unlocking, and role guards", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await signUp(page, "Regression Student", "regression.student@example.test");

  await page.goto("/learn");
  const alphabet = page.locator("article").filter({
    has: page.getByRole("heading", { name: "Russian alphabet", exact: true }),
  });
  const greetings = page.locator("article").filter({
    has: page.getByRole("heading", {
      name: "Greetings & first contact",
      exact: true,
    }),
  });
  const numbers = page.locator("article").filter({
    has: page.getByRole("heading", { name: "Numbers 1–10", exact: true }),
  });
  await expect(alphabet.getByRole("link", { name: "Start" })).toBeVisible();
  await expect(greetings.getByText("Complete previous")).toBeVisible();
  await expect(numbers.getByText("Complete previous")).toBeVisible();

  await page.goto("/lesson/?id=alphabet");
  await page.getByRole("button", { name: "Begin 3 exercises" }).click();
  await page.getByLabel("Your answer").fill("Б");
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByText("Not quite", { exact: true })).toBeVisible();
  await expect(page.getByText("Correct answer", { exact: true })).toBeVisible();
  await expect(page.getByText("В", { exact: true })).toBeVisible();

  await page.goto("/progress");
  await expect(page.getByText("Revise mistakes")).toBeVisible();
  await expect(page.getByText("Which letter has the sound V?")).toBeVisible();
  await page
    .getByRole("link")
    .filter({ hasText: "Which letter has the sound V?" })
    .click();
  await page.getByRole("button", { name: "Begin 3 exercises" }).click();
  await page.getByLabel("Your answer").fill("В");
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByText("Correct", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Next exercise" }).click();
  await page.getByRole("button", { name: "Ё Ъ Ы Ь", exact: true }).click();
  await page.getByRole("button", { name: "Check answer" }).click();
  await page.getByRole("button", { name: "Next exercise" }).click();
  await page.getByLabel("Your answer").fill("Х");
  await page.getByRole("button", { name: "Check answer" }).click();
  await page.getByRole("button", { name: "Finish lesson" }).click();
  await expect(page.getByText("Lesson complete")).toBeVisible();

  await page.goto("/progress");
  await expect(page.getByText("No open mistakes.")).toBeVisible();
  await page.goto("/learn");
  await expect(alphabet.getByRole("link", { name: "Review" })).toBeVisible();
  await expect(greetings.getByRole("link", { name: "Start" })).toBeVisible();
  await expect(numbers.getByText("Complete previous")).toBeVisible();

  for (const path of ["/teacher", "/admin"]) {
    await page.goto(path);
    await expect(
      page.getByRole("heading", { name: "This workspace is not available." }),
    ).toBeVisible();
    await expect(
      page.getByText(/Your student role cannot access/),
    ).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("Demo audio fallback is explicit and mobile lesson has no overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await signUp(page, "Audio Student", "audio.student@example.test");
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: undefined,
    });
  });
  await page.goto("/lesson/?id=numbers");
  await page.getByRole("button", { name: "Begin 3 exercises" }).click();
  await page.getByRole("button", { name: "Play demo audio" }).click();
  await expect(
    page.getByText("Browser speech is unavailable on this device."),
  ).toBeVisible();
  await expect(page.getByText("Demo audio", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
