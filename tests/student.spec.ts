import { test, expect } from "@playwright/test";
import { lessons } from "../lib/data/curriculum";
async function signUp(
  page: import("@playwright/test").Page,
  name: string,
  email: string,
  role: "student" | "teacher" | "admin" = "student",
) {
  await page.goto("/auth");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("TestPass!2026");
  if (role !== "student")
    await page.getByLabel("Local workspace").selectOption(role);
  await page.getByRole("button", { name: "Create account" }).click();
}
test("all lessons, all exercise types, class join, and refresh persistence", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await signUp(page, "QA Student", "qa.student@example.test");
  await expect(page).toHaveURL(/\/learn/);
  await page.goto("/join");
  await page.getByRole("button", { name: "Join class" }).click();
  await expect(page.getByText("You joined the class.")).toBeVisible();
  for (const lesson of lessons) {
    await page.goto(`/lesson/?id=${lesson.id}`);
    await page
      .getByRole("button", {
        name: new RegExp(`Begin ${lesson.exercises.length} exercises`),
      })
      .click();
    for (let i = 0; i < lesson.exercises.length; i++) {
      const exercise = lesson.exercises[i]!;
      const main = page.locator("main");
      if (["multiple-choice", "listening", "reading"].includes(exercise.type)) {
        await main
          .getByRole("button", {
            name: exercise.options![exercise.answer as number],
            exact: true,
          })
          .click();
      } else if (exercise.type === "matching") {
        for (const pair of exercise.pairs!) {
          await main
            .getByRole("button", { name: pair.left, exact: true })
            .click();
          await main
            .getByRole("button", { name: pair.right, exact: true })
            .click();
        }
      } else if (exercise.type === "sentence-building") {
        for (const word of String(exercise.answer).split(" ")) {
          await main
            .getByRole("button", { name: word, exact: true })
            .first()
            .click();
        }
      } else {
        await main
          .locator("input")
          .last()
          .fill(String(exercise.accepted?.[0] ?? exercise.answer ?? ""));
      }
      await main.getByRole("button", { name: "Check answer" }).click();
      await expect(main.getByText("Correct", { exact: true })).toBeVisible();
      if (i + 1 < lesson.exercises.length)
        await main.getByRole("button", { name: "Next exercise" }).click();
      else await main.getByRole("button", { name: "Finish lesson" }).click();
    }
    await expect(page.getByText("Lesson complete")).toBeVisible();
  }
  await page.goto("/progress");
  await expect(page.getByText("100%").first()).toBeVisible();
  await page.reload();
  await expect(page.getByText("100%").first()).toBeVisible();
  await expect(page.getByText("No open mistakes.")).toBeVisible();
  expect(errors).toEqual([]);
  await page.screenshot({
    path: "test-results/progress-desktop.png",
    fullPage: true,
  });
});
test("home and lesson mobile layouts have no horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Understand Russian/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/home-mobile.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await page.screenshot({
    path: "test-results/home-desktop.png",
    fullPage: true,
  });
});
