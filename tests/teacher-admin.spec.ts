import { test, expect, type Page } from "@playwright/test";

const password = "TestPass!2026";

async function signUp(
  page: Page,
  name: string,
  email: string,
  role: "student" | "teacher" | "admin",
) {
  await page.goto("/auth");
  await page.getByRole("button", { name: "Sign up", exact: true }).click();
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Local workspace").selectOption(role);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).not.toHaveURL(/\/auth/);
}

async function logIn(page: Page, email: string) {
  await page.goto("/auth");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Log in", exact: true })
    .last()
    .click();
  await expect(page).toHaveURL(/\/$/);
}

test("teacher, student assessment, exports, and admin workflow", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const teacherEmail = "workflow.teacher@example.test";
  const studentEmail = "workflow.student@example.test";

  await signUp(page, "Workflow Teacher", teacherEmail, "teacher");
  await expect(
    page.getByRole("heading", { name: "Teacher workspace" }),
  ).toBeVisible();
  await page.getByLabel("Classroom name").fill("QA Russian Group");
  await page
    .getByRole("button", { name: "Create classroom", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "Created QA Russian Group. Join code:",
  );
  const classMessage = await page.getByRole("status").innerText();
  const joinCode = classMessage.match(/Join code: ([A-Z0-9]+)/)?.[1];
  expect(joinCode).toBeTruthy();

  await page.getByLabel("Lesson title").fill("QA Campus Phrases");
  await page
    .getByLabel("Russian content")
    .fill("Где библиотека? Библиотека здесь.");
  await page
    .getByLabel("English meaning")
    .fill("Where is the library? The library is here.");
  await page
    .getByLabel("English grammar explanation")
    .fill("Где asks about location; здесь means here.");
  await page.getByRole("button", { name: "Save private lesson" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Private class lesson created",
  );
  await expect(
    page.getByText("QA Campus Phrases", { exact: true }),
  ).toBeVisible();
  const customLessonId = await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem("ruslan-app-v1")!);
    return state.customLessons.find(
      (lesson: { title: string }) => lesson.title === "QA Campus Phrases",
    ).id as string;
  });
  await page.getByRole("button", { name: "Share for approval" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Shared lesson submitted for admin review",
  );
  await page.getByLabel("Assigned lesson").selectOption(customLessonId);
  await page.getByLabel("Optional due date").fill("2026-12-20");
  await page.getByRole("button", { name: "Assign lesson" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Assignment saved for the selected class",
  );

  await page.goto("/assessment");
  await page.getByLabel("Assessment title").fill("QA Formal Check");
  await page
    .getByLabel("Question 1 prompt")
    .fill("What is the capital of Russia?");
  await page.getByLabel("Question 1 option 1").fill("Saint Petersburg");
  await page.getByLabel("Question 1 option 2").fill("Moscow");
  await page.getByLabel("Question 1 option 3").fill("Kazan");
  await page.getByLabel("Question 1 option 4").fill("Novosibirsk");
  await page.getByLabel("Correct answer for question 1").nth(1).check();
  await page.getByRole("button", { name: "Save assessment" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Formal assessment created",
  );
  await expect(
    page.getByText(
      "No submissions yet; exports unlock when real results exist.",
    ),
  ).toBeVisible();

  await signUp(page, "Workflow Student", studentEmail, "student");
  await page.goto("/join");
  await page.getByLabel("Class code").fill(joinCode!);
  await page.getByRole("button", { name: "Join class" }).click();
  await expect(page.getByText("You joined the class.")).toBeVisible();
  await page.goto("/learn");
  await expect(
    page.getByRole("heading", { name: "Assigned to you" }),
  ).toBeVisible();
  await expect(
    page.locator(`a[href="/lesson/?id=${customLessonId}"]`),
  ).toBeVisible();

  await page.goto("/assessment");
  await expect(
    page.getByRole("heading", { name: "QA Formal Check" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Start assessment" }).click();
  await page.getByLabel("Moscow", { exact: true }).check();
  await page.getByRole("button", { name: "Submit for formal grading" }).click();
  await expect(page.getByRole("status")).toContainText("Submitted: 1/1");
  await expect(page.getByText("Grade: 1/1 · 100%")).toBeVisible();
  await page.goto("/progress");
  await expect(page.getByText("Course completion")).toBeVisible();
  await expect(page.getByText("0%", { exact: true }).first()).toBeVisible();

  await logIn(page, teacherEmail);
  await page.goto("/assessment");
  const resultCard = page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "QA Formal Check" }) });
  await expect(
    resultCard.getByText("Workflow Student", { exact: true }),
  ).toBeVisible();
  await expect(resultCard.getByText("1/1", { exact: true })).toBeVisible();
  await expect(
    resultCard.getByText("1 questions · 1 submissions"),
  ).toBeVisible();

  const excelEvent = page.waitForEvent("download");
  await resultCard.getByRole("button", { name: "Excel" }).click();
  const excel = await excelEvent;
  expect(excel.suggestedFilename()).toMatch(/\.xlsx$/);
  await excel.saveAs("test-results/qa-formal-results.xlsx");
  const pdfEvent = page.waitForEvent("download");
  await resultCard.getByRole("button", { name: "PDF" }).click();
  const pdf = await pdfEvent;
  expect(pdf.suggestedFilename()).toMatch(/\.pdf$/);
  await pdf.saveAs("test-results/qa-formal-results.pdf");

  await signUp(page, "Workflow Admin", "workflow.admin@example.test", "admin");
  await expect(
    page.getByRole("heading", { name: "Access & curriculum review" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "QA Campus Phrases" }),
  ).toBeVisible();
  const studentRow = page.locator("tbody tr").filter({ hasText: studentEmail });
  await studentRow.getByRole("button", { name: "Disable" }).click();
  await expect(studentRow.getByText("Disabled", { exact: true })).toBeVisible();
  await studentRow.getByRole("button", { name: "Enable" }).click();
  await expect(studentRow.getByText("Active", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByRole("status")).toContainText(
    "QA Campus Phrases approved for shared use",
  );
  await expect(
    page.getByText("No shared lessons are waiting for review."),
  ).toBeVisible();

  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of ["/teacher", "/assessment", "/admin"]) {
    await page.goto(path);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
  expect(errors).toEqual([]);
});
