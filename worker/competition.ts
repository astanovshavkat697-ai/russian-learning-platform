import type { Env } from "./index";

type Question = {
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
};
type Participant = {
  id: string;
  name: string;
  team: string;
  score: number;
  answers: Record<string, { correct: boolean; points: number }>;
};
type Game = {
  code: string;
  title: string;
  mode: "individual" | "team";
  questions: Question[];
  status: "lobby" | "live" | "finished";
  index: number;
  questionStartedAt: number;
  participants: Record<string, Participant>;
  teacherKey: string;
  createdAt: number;
};
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
const clean = (value: unknown, max = 80) =>
  String(value ?? "")
    .trim()
    .slice(0, max);
const code = () => Math.random().toString(36).slice(2, 8).toUpperCase();
async function read(request: Request): Promise<Record<string, unknown>> {
  try {
    return (await request.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}
async function load(env: Env, id: string): Promise<Game | null> {
  return env.COMPETITION_KV.get(
    `game:${id.toUpperCase()}`,
    "json",
  ) as Promise<Game | null>;
}
async function save(env: Env, game: Game) {
  await env.COMPETITION_KV.put(`game:${game.code}`, JSON.stringify(game), {
    expirationTtl: 86400,
  });
}
function publicGame(game: Game) {
  return {
    code: game.code,
    title: game.title,
    mode: game.mode,
    status: game.status,
    index: game.index,
    questionStartedAt: game.questionStartedAt,
    questionCount: game.questions.length,
    question:
      game.status === "live"
        ? {
            prompt: game.questions[game.index]?.prompt,
            options: game.questions[game.index]?.options,
          }
        : null,
    participants: Object.values(game.participants).map((p) => ({
      id: p.id,
      name: p.name,
      team: p.team,
      score: p.score,
      answered: Boolean(p.answers[String(game.index)]),
    })),
  };
}
function validQuestions(value: unknown): Question[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, 50)
    .map((q) => {
      const x = q as Record<string, unknown>;
      return {
        prompt: clean(x.prompt, 500),
        options: Array.isArray(x.options)
          ? x.options.slice(0, 6).map((o) => clean(o, 200))
          : [],
        answer: Number(x.answer),
        explanation: clean(x.explanation, 500),
      };
    })
    .filter(
      (q) =>
        q.prompt &&
        q.options.length >= 2 &&
        q.answer >= 0 &&
        q.answer < q.options.length,
    );
}
export async function competitionWorker(
  request: Request,
  env: Env,
  _ctx: ExecutionContext,
): Promise<Response> {
  if (!env.COMPETITION_KV)
    return json({ error: "Competition storage is not configured." }, 503);
  const path = new URL(request.url).pathname;
  if (request.method === "POST" && path === "/api/competition/create") {
    const b = await read(request);
    const questions = validQuestions(b.questions);
    if (!questions.length)
      return json({ error: "Add at least one valid question." }, 400);
    const game: Game = {
      code: code(),
      title: clean(b.title, 100) || "Russian challenge",
      mode: b.mode === "team" ? "team" : "individual",
      questions,
      status: "lobby",
      index: 0,
      questionStartedAt: 0,
      participants: {},
      teacherKey: crypto.randomUUID(),
      createdAt: Date.now(),
    };
    await save(env, game);
    return json({ ...publicGame(game), teacherKey: game.teacherKey });
  }
  if (request.method === "POST" && path === "/api/competition/join") {
    const b = await read(request);
    const game = await load(env, clean(b.code, 8));
    if (!game) return json({ error: "Competition not found or expired." }, 404);
    if (game.status === "finished")
      return json({ error: "This competition has finished." }, 409);
    const name = clean(b.name, 40);
    if (!name) return json({ error: "Enter your name." }, 400);
    const id = crypto.randomUUID();
    const team =
      game.mode === "team"
        ? clean(b.team, 30) ||
          (Object.keys(game.participants).length % 2
            ? "Team Volga"
            : "Team Neva")
        : "Individual";
    game.participants[id] = { id, name, team, score: 0, answers: {} };
    await save(env, game);
    return json({ participantId: id, game: publicGame(game) });
  }
  if (request.method === "GET" && path === "/api/competition/state") {
    const game = await load(
      env,
      clean(new URL(request.url).searchParams.get("code"), 8),
    );
    return game ? json(publicGame(game)) : json({ error: "Not found" }, 404);
  }
  if (request.method === "POST" && path === "/api/competition/control") {
    const b = await read(request);
    const game = await load(env, clean(b.code, 8));
    if (!game || game.teacherKey !== b.teacherKey)
      return json({ error: "Teacher access denied." }, 403);
    if (b.action === "start" && game.status === "lobby") {
      game.status = "live";
      game.index = 0;
      game.questionStartedAt = Date.now();
    } else if (b.action === "next" && game.status === "live") {
      if (game.index + 1 >= game.questions.length) game.status = "finished";
      else {
        game.index++;
        game.questionStartedAt = Date.now();
      }
    } else if (b.action === "finish") game.status = "finished";
    else return json({ error: "Invalid game action." }, 400);
    await save(env, game);
    return json(publicGame(game));
  }
  if (request.method === "POST" && path === "/api/competition/answer") {
    const b = await read(request);
    const game = await load(env, clean(b.code, 8));
    const participant = game?.participants[clean(b.participantId, 50)];
    if (!game || !participant)
      return json({ error: "Participant or competition not found." }, 404);
    if (game.status !== "live")
      return json({ error: "Question is not active." }, 409);
    const key = String(game.index);
    if (participant.answers[key])
      return json({ error: "Answer already submitted." }, 409);
    const question = game.questions[game.index];
    if (!question) return json({ error: "Question missing." }, 500);
    const correct = Number(b.answer) === question.answer;
    const elapsed = Math.max(0, Date.now() - game.questionStartedAt);
    const points = correct
      ? 1000 + Math.max(0, Math.round(500 * (1 - elapsed / 30000)))
      : 0;
    participant.answers[key] = { correct, points };
    participant.score += points;
    await save(env, game);
    return json({
      correct,
      points,
      total: participant.score,
      explanation: question.explanation,
      correctAnswer: question.answer,
    });
  }
  return json({ error: "Not found" }, 404);
}
