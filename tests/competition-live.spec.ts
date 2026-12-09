import { test, expect, type Browser, type Page } from "@playwright/test";

const password = "TestPass!2026";

type PublicGame = {
  code: string;
  status: "lobby" | "live" | "finished";
  question?: {
    prompt: string;
    options: string[];
    answer?: number;
    explanation?: string;
  } | null;
  teacherKey?: string;
  participants: { name: string; team: string; score: number }[];
};

async function signUp(
  page: Page,
  name: string,
  email: string,
  role: "student" | "teacher",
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

async function createStudentPage(
  browser: Browser,
  name: string,
  email: string,
) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await signUp(page, name, email, "student");
  return { context, page };
}

test("live team competition synchronizes independent browsers and scores on the server", async ({
  browser,
  page,
}) => {
  test.skip(
    !process.env.PLAYWRIGHT_BASE_URL,
    "Requires a deployed Cloudflare Pages base URL with the competition worker.",
  );

  await signUp(
    page,
    "Competition Teacher",
    "competition.teacher@example.test",
    "teacher",
  );
  await page.goto("/competition");
  await page
    .getByLabel("Competition title")
    .fill("QA Live Synchronized Team Game");
  await page.getByLabel("Competition mode").selectOption("team");

  await page
    .getByLabel("Competition question 1", { exact: true })
    .fill("Which fictional city is the capital of Aethelgard?");
  for (const [index, option] of [
    "Port Aethel",
    "Northwatch",
    "Silverford",
    "Eastmere",
  ].entries()) {
    await page
      .getByLabel(`Competition question 1 option ${index + 1}`)
      .fill(option);
  }
  await page.getByLabel("Correct competition answer 1").nth(2).check();
  await page
    .getByLabel("Competition explanation 1")
    .fill("Silverford is the fictional capital.");

  await page.getByRole("button", { name: "Add question" }).click();
  await page
    .getByLabel("Competition question 2", { exact: true })
    .fill("Which fictional river flows through Novamaris?");
  for (const [index, option] of [
    "Azure River",
    "Crimson Stream",
    "Verdant Brook",
    "Obsidian Flow",
  ].entries()) {
    await page
      .getByLabel(`Competition question 2 option ${index + 1}`)
      .fill(option);
  }
  await page
    .getByLabel("Competition explanation 2")
    .fill("The Azure River flows through Novamaris.");
  await page.getByRole("button", { name: "Create server-scored game" }).click();

  await expect(page.getByText("Waiting in the lobby")).toBeVisible();
  const code = await page
    .getByText("JOIN CODE", { exact: true })
    .locator("..")
    .locator("strong")
    .innerText();
  expect(code).toMatch(/^[A-Z0-9]{6}$/);

  const first = await createStudentPage(
    browser,
    "QA Player One",
    "competition.one@example.test",
  );
  const second = await createStudentPage(
    browser,
    "QA Player Two",
    "competition.two@example.test",
  );

  try {
    for (const participant of [first, second]) {
      await participant.page.goto("/competition");
      await participant.page.getByLabel("Code").fill(code);
      await participant.page
        .getByLabel("Team", { exact: false })
        .fill("QA Team");
      await participant.page
        .getByRole("button", { name: "Join competition" })
        .click();
      await expect(
        participant.page.getByRole("heading", {
          name: "QA Live Synchronized Team Game",
        }),
      ).toBeVisible();
    }

    await expect(page.getByText("2 participants joined")).toBeVisible();
    await page.getByRole("button", { name: "Start synchronized game" }).click();

    for (const participant of [first, second]) {
      await expect(
        participant.page.getByRole("heading", {
          name: "Which fictional city is the capital of Aethelgard?",
        }),
      ).toBeVisible();
    }

    const publicResponse = await page.request.get(
      `/api/competition/state?code=${code}`,
    );
    expect(publicResponse.ok()).toBe(true);
    expect(publicResponse.headers()["cache-control"]).toContain("no-store");
    const publicGame = (await publicResponse.json()) as PublicGame;
    expect(publicGame.teacherKey).toBeUndefined();
    expect(publicGame.question?.answer).toBeUndefined();
    expect(publicGame.question?.explanation).toBeUndefined();

    await first.page
      .getByRole("button", { name: "Port Aethel", exact: true })
      .click();
    await expect(first.page.getByText("Not correct: 0 points")).toBeVisible();
    await second.page
      .getByRole("button", { name: "Silverford", exact: true })
      .click();
    await expect(
      second.page.getByText(/Correct: \+[1-4]?\d{3} points/),
    ).toBeVisible();

    const participantId = await first.page.evaluate(() => {
      const session = JSON.parse(
        localStorage.getItem("ruslan-competition-session") ?? "{}",
      ) as { participantId?: string };
      return session.participantId;
    });
    expect(participantId).toBeTruthy();
    const duplicate = await first.page.request.post("/api/competition/answer", {
      data: { code, participantId, answer: 2 },
    });
    expect(duplicate.status()).toBe(409);
    expect(await duplicate.json()).toEqual({
      error: "Answer already submitted.",
    });

    await page.getByRole("button", { name: "Next question" }).click();
    for (const participant of [first, second]) {
      await expect(
        participant.page.getByRole("heading", {
          name: "Which fictional river flows through Novamaris?",
        }),
      ).toBeVisible();
    }
    await first.page
      .getByRole("button", { name: "Azure River", exact: true })
      .click();
    await expect(
      first.page.getByText(/Correct: \+[1-4]?\d{3} points/),
    ).toBeVisible();
    await second.page
      .getByRole("button", { name: "Crimson Stream", exact: true })
      .click();
    await expect(second.page.getByText("Not correct: 0 points")).toBeVisible();

    await page.getByRole("button", { name: "Finish game" }).click();
    for (const participant of [page, first.page, second.page]) {
      await expect(
        participant.getByRole("heading", { name: "Final results" }),
      ).toBeVisible();
    }

    const finalResponse = await page.request.get(
      `/api/competition/state?code=${code}`,
    );
    const finalGame = (await finalResponse.json()) as PublicGame;
    expect(finalGame.status).toBe("finished");
    const playerOne = finalGame.participants.find(
      (participant) => participant.name === "QA Player One",
    );
    const playerTwo = finalGame.participants.find(
      (participant) => participant.name === "QA Player Two",
    );
    expect(playerOne?.score).toBeGreaterThanOrEqual(1000);
    expect(playerOne?.score).toBeLessThanOrEqual(1500);
    expect(playerTwo?.score).toBeGreaterThanOrEqual(1000);
    expect(playerTwo?.score).toBeLessThanOrEqual(1500);
    const expectedTeamScore = (playerOne?.score ?? 0) + (playerTwo?.score ?? 0);
    const teamScore = await page
      .locator("aside")
      .getByText("QA Team", { exact: true })
      .locator("..")
      .innerText();
    expect(teamScore).toContain(String(expectedTeamScore));

    await page.setViewportSize({ width: 375, height: 812 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  } finally {
    await first.context.close();
    await second.context.close();
  }
});
