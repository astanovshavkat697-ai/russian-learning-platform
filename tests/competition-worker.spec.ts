import { test, expect } from "@playwright/test";
import { competitionWorker } from "../worker/competition";
import type { Env } from "../worker/index";

class InMemoryKV {
  private store = new Map<string, string>();

  async get(
    key: string,
    type?: "text" | "json" | "arrayBuffer" | "stream",
  ): Promise<unknown> {
    const v = this.store.get(key);
    if (v == null) return null;
    if (type === "json") return JSON.parse(v);
    return v;
  }

  async put(
    key: string,
    value: string | ReadableStream | ArrayBuffer,
    options?: {
      expirationTtl?: number;
      expiration?: number;
      metadata?: unknown;
    },
  ): Promise<void> {
    if (typeof value !== "string") throw new Error("Only strings supported");
    this.store.set(key, value);
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  async list(options?: {
    prefix?: string;
    limit?: number;
    cursor?: string;
  }): Promise<{
    keys: { name: string; expiration?: number; metadata?: unknown }[];
    list_complete: boolean;
    cursor: string;
  }> {
    const keys = Array.from(this.store.keys())
      .filter((k) => !options?.prefix || k.startsWith(options.prefix))
      .slice(0, options?.limit ?? 1000)
      .map((name) => ({ name }));
    return { keys, list_complete: true, cursor: "" };
  }
}

function makeEnv(): Env {
  return {
    COMPETITION_KV: new InMemoryKV() as unknown as Env["COMPETITION_KV"],
    ASSETS: {} as unknown as Env["ASSETS"],
  };
}

function mockCtx(): ExecutionContext {
  return {
    waitUntil: () => {},
    passThroughOnException: () => {},
  } as unknown as ExecutionContext;
}

function mockRandomSequence(values: number[]) {
  let i = 0;
  const orig = Math.random;
  Math.random = () => values[i++] ?? 0;
  return () => {
    Math.random = orig;
  };
}

function mockUUIDSequence(values: string[]) {
  let i = 0;
  const orig = crypto.randomUUID;
  crypto.randomUUID = (() =>
    values[i++] ?? "uuid-fallback") as typeof crypto.randomUUID;
  return () => {
    crypto.randomUUID = orig;
  };
}

function mockNowSequence(values: number[]) {
  let i = 0;
  const orig = Date.now;
  Date.now = () => values[i++] ?? 0;
  return () => {
    Date.now = orig;
  };
}

interface PublicParticipant {
  id: string;
  name: string;
  team: string;
  score: number;
  answered: boolean;
}

interface PublicGame {
  code: string;
  title: string;
  mode: string;
  status: string;
  index: number;
  questionStartedAt: number;
  questionCount: number;
  question: { prompt: string; options: string[] } | null;
  participants: PublicParticipant[];
  teacherKey?: string;
}

interface AnswerResult {
  correct: boolean;
  points: number;
  total: number;
  explanation: string;
  correctAnswer: number;
}

interface JoinResult {
  participantId: string;
  game: PublicGame;
}

test("team game full lifecycle with in-memory KV", async () => {
  const restoreRandom = mockRandomSequence([0.123456]);
  const restoreUUID = mockUUIDSequence([
    "teacher-key-uuid-1",
    "participant-uuid-1",
    "participant-uuid-2",
  ]);
  const restoreNow = mockNowSequence([
    1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000,
  ]);

  try {
    const env = makeEnv();
    const ctx = mockCtx();

    // 1) Create team game with 2 questions
    const createReq = new Request("http://localhost/api/competition/create", {
      method: "POST",
      body: JSON.stringify({
        title: "QA Team Challenge",
        mode: "team",
        questions: [
          {
            prompt: "What is the capital of fictional country Aethelgard?",
            options: ["Port Aethel", "Northwatch", "Silverford", "Eastmere"],
            answer: 2,
            explanation: "Silverford is the capital of Aethelgard.",
          },
          {
            prompt: "Which river flows through the city of Novamaris?",
            options: [
              "The Azure River",
              "The Crimson Stream",
              "The Verdant Brook",
              "The Obsidian Flow",
            ],
            answer: 0,
            explanation: "The Azure River flows through Novamaris.",
          },
        ],
      }),
    });

    const createRes = await competitionWorker(createReq, env, ctx);
    expect(createRes.status).toBe(200);
    const createBody = (await createRes.json()) as PublicGame & {
      teacherKey: string;
    };
    expect(createBody.code).toBe("4FZYO8");
    expect(createBody.title).toBe("QA Team Challenge");
    expect(createBody.mode).toBe("team");
    expect(createBody.teacherKey).toBe("teacher-key-uuid-1");
    expect(createBody.status).toBe("lobby");
    expect(createBody.questionCount).toBe(2);
    // Correct answers should NOT be in public response
    expect(
      (createBody as unknown as Record<string, unknown>).questions,
    ).toBeUndefined();

    const gameCode = createBody.code;
    const teacherKey = createBody.teacherKey;

    // 2) Public state should NOT contain teacherKey or correct answers
    const stateReq1 = new Request(
      `http://localhost/api/competition/state?code=${gameCode}`,
    );
    const stateRes1 = await competitionWorker(stateReq1, env, ctx);
    expect(stateRes1.status).toBe(200);
    const stateBody1 = (await stateRes1.json()) as PublicGame;
    expect(stateBody1.teacherKey).toBeUndefined();
    expect(
      (stateBody1 as unknown as Record<string, unknown>).questions,
    ).toBeUndefined();
    expect(stateBody1.question).toBeNull();

    // 3) Two participants join the same team
    const joinReq1 = new Request("http://localhost/api/competition/join", {
      method: "POST",
      body: JSON.stringify({
        code: gameCode,
        name: "QA Fictional Alice",
        team: "Team Aurora",
      }),
    });
    const joinRes1 = await competitionWorker(joinReq1, env, ctx);
    expect(joinRes1.status).toBe(200);
    const joinBody1 = (await joinRes1.json()) as JoinResult;
    const participantId1 = joinBody1.participantId;
    expect(participantId1).toBe("participant-uuid-1");
    expect(joinBody1.game.participants).toHaveLength(1);
    expect(joinBody1.game.participants[0]!.team).toBe("Team Aurora");

    const joinReq2 = new Request("http://localhost/api/competition/join", {
      method: "POST",
      body: JSON.stringify({
        code: gameCode,
        name: "QA Fictional Bob",
        team: "Team Aurora",
      }),
    });
    const joinRes2 = await competitionWorker(joinReq2, env, ctx);
    expect(joinRes2.status).toBe(200);
    const joinBody2 = (await joinRes2.json()) as JoinResult;
    const participantId2 = joinBody2.participantId;
    expect(participantId2).toBe("participant-uuid-2");
    expect(joinBody2.game.participants).toHaveLength(2);
    expect(joinBody2.game.participants[1]!.team).toBe("Team Aurora");

    // 4) Wrong teacherKey control gets 403
    const badControlReq = new Request(
      "http://localhost/api/competition/control",
      {
        method: "POST",
        body: JSON.stringify({
          code: gameCode,
          teacherKey: "wrong-key",
          action: "start",
        }),
      },
    );
    const badControlRes = await competitionWorker(badControlReq, env, ctx);
    expect(badControlRes.status).toBe(403);

    // 5) Teacher starts the game
    const startReq = new Request("http://localhost/api/competition/control", {
      method: "POST",
      body: JSON.stringify({ code: gameCode, teacherKey, action: "start" }),
    });
    const startRes = await competitionWorker(startReq, env, ctx);
    expect(startRes.status).toBe(200);
    const startBody = (await startRes.json()) as PublicGame;
    expect(startBody.status).toBe("live");
    expect(startBody.index).toBe(0);

    // 6) State hides correct answers
    const stateReq2 = new Request(
      `http://localhost/api/competition/state?code=${gameCode}`,
    );
    const stateRes2 = await competitionWorker(stateReq2, env, ctx);
    expect(stateRes2.status).toBe(200);
    const stateBody2 = (await stateRes2.json()) as PublicGame;
    expect(stateBody2.status).toBe("live");
    expect(stateBody2.question).toBeDefined();
    expect(stateBody2.question!.prompt).toBe(
      "What is the capital of fictional country Aethelgard?",
    );
    expect(stateBody2.question!.options).toEqual([
      "Port Aethel",
      "Northwatch",
      "Silverford",
      "Eastmere",
    ]);
    expect(
      (stateBody2.question as unknown as Record<string, unknown>).answer,
    ).toBeUndefined();
    expect(
      (stateBody2.question as unknown as Record<string, unknown>).explanation,
    ).toBeUndefined();
    expect(stateBody2.participants[0]!.answered).toBe(false);
    expect(stateBody2.participants[1]!.answered).toBe(false);

    // 7) Wrong answer yields correct=false and 0 points
    const wrongAnswerReq = new Request(
      "http://localhost/api/competition/answer",
      {
        method: "POST",
        body: JSON.stringify({
          code: gameCode,
          participantId: participantId1,
          answer: 0,
        }),
      },
    );
    const wrongAnswerRes = await competitionWorker(wrongAnswerReq, env, ctx);
    expect(wrongAnswerRes.status).toBe(200);
    const wrongAnswerBody = (await wrongAnswerRes.json()) as AnswerResult;
    expect(wrongAnswerBody.correct).toBe(false);
    expect(wrongAnswerBody.points).toBe(0);
    expect(wrongAnswerBody.total).toBe(0);
    expect(wrongAnswerBody.correctAnswer).toBe(2);

    // 8) Correct answer yields true and 1000..1500 points
    // Advance time by 5000ms so points should be 1417
    restoreNow();
    const restoreNow2 = mockNowSequence([
      6000, 6000, 6000, 6000, 6000, 6000, 6000, 6000, 6000,
    ]);

    const correctAnswerReq = new Request(
      "http://localhost/api/competition/answer",
      {
        method: "POST",
        body: JSON.stringify({
          code: gameCode,
          participantId: participantId2,
          answer: 2,
        }),
      },
    );
    const correctAnswerRes = await competitionWorker(
      correctAnswerReq,
      env,
      ctx,
    );
    expect(correctAnswerRes.status).toBe(200);
    const correctAnswerBody = (await correctAnswerRes.json()) as AnswerResult;
    expect(correctAnswerBody.correct).toBe(true);
    expect(correctAnswerBody.points).toBeGreaterThanOrEqual(1000);
    expect(correctAnswerBody.points).toBeLessThanOrEqual(1500);
    expect(correctAnswerBody.total).toBe(correctAnswerBody.points);
    expect(correctAnswerBody.correctAnswer).toBe(2);
    restoreNow2();

    // 9) Duplicate answer gets 409
    const dupAnswerReq = new Request(
      "http://localhost/api/competition/answer",
      {
        method: "POST",
        body: JSON.stringify({
          code: gameCode,
          participantId: participantId2,
          answer: 2,
        }),
      },
    );
    const dupAnswerRes = await competitionWorker(dupAnswerReq, env, ctx);
    expect(dupAnswerRes.status).toBe(409);

    // 10) State reflects participant scores and answered flags
    const stateReq3 = new Request(
      `http://localhost/api/competition/state?code=${gameCode}`,
    );
    const stateRes3 = await competitionWorker(stateReq3, env, ctx);
    expect(stateRes3.status).toBe(200);
    const stateBody3 = (await stateRes3.json()) as PublicGame;
    const p1 = stateBody3.participants.find((p) => p.id === participantId1);
    const p2 = stateBody3.participants.find((p) => p.id === participantId2);
    expect(p1).toBeDefined();
    expect(p2).toBeDefined();
    expect(p1!.score).toBe(0);
    expect(p1!.answered).toBe(true);
    expect(p2!.score).toBeGreaterThanOrEqual(1000);
    expect(p2!.answered).toBe(true);

    // 11) Compute same-team score as sum (0 + 1417 = 1417)
    const teamScore = stateBody3.participants
      .filter((p) => p.team === "Team Aurora")
      .reduce((sum, p) => sum + p.score, 0);
    expect(teamScore).toBe(p1!.score + p2!.score);

    // 12) Teacher advances to question 2
    const nextReq = new Request("http://localhost/api/competition/control", {
      method: "POST",
      body: JSON.stringify({ code: gameCode, teacherKey, action: "next" }),
    });
    const nextRes = await competitionWorker(nextReq, env, ctx);
    expect(nextRes.status).toBe(200);
    const nextBody = (await nextRes.json()) as PublicGame;
    expect(nextBody.status).toBe("live");
    expect(nextBody.index).toBe(1);
    expect(nextBody.question!.prompt).toBe(
      "Which river flows through the city of Novamaris?",
    );

    // 13) Teacher finishes the game
    const finishReq = new Request("http://localhost/api/competition/control", {
      method: "POST",
      body: JSON.stringify({ code: gameCode, teacherKey, action: "finish" }),
    });
    const finishRes = await competitionWorker(finishReq, env, ctx);
    expect(finishRes.status).toBe(200);
    const finishBody = (await finishRes.json()) as PublicGame;
    expect(finishBody.status).toBe("finished");
    expect(finishBody.question).toBeNull();

    // Final state is finished
    const stateReq4 = new Request(
      `http://localhost/api/competition/state?code=${gameCode}`,
    );
    const stateRes4 = await competitionWorker(stateReq4, env, ctx);
    expect(stateRes4.status).toBe(200);
    const stateBody4 = (await stateRes4.json()) as PublicGame;
    expect(stateBody4.status).toBe("finished");
  } finally {
    restoreRandom();
    restoreUUID();
    restoreNow();
  }
});
