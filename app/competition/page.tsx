"use client";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Play, Plus, SkipForward, Square, Trophy, Users } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { Guard } from "@/components/guard";
type Question = {
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
};
type Game = {
  code: string;
  title: string;
  mode: "individual" | "team";
  status: "lobby" | "live" | "finished";
  index: number;
  questionStartedAt: number;
  questionCount: number;
  question: { prompt: string; options: string[] } | null;
  participants: {
    id: string;
    name: string;
    team: string;
    score: number;
    answered: boolean;
  }[];
};
type Session = { code: string; teacherKey?: string; participantId?: string };
const blank = (): Question => ({
  prompt: "",
  options: ["", "", "", ""],
  answer: 0,
  explanation: "",
});
async function api(path: string, body?: unknown) {
  const response = await fetch(`/api/competition/${path}`, {
    cache: "no-store",
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const data = (await response.json()) as Game & {
    error?: string;
    participantId?: string;
    teacherKey?: string;
    game?: Game;
    correct?: boolean;
    points?: number;
    total?: number;
    explanation?: string;
    correctAnswer?: number;
  };
  if (!response.ok)
    throw new Error(data.error ?? "Competition request failed.");
  return data;
}
function Competition() {
  const { state } = useApp();
  const role = state.user!.role;
  const [session, setSession] = useState<Session | null>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [title, setTitle] = useState("Russian vocabulary challenge");
  const [mode, setMode] = useState<"individual" | "team">("individual");
  const [questions, setQuestions] = useState<Question[]>([blank()]);
  const [joinCode, setJoinCode] = useState("");
  const [name, setName] = useState(state.user?.name ?? "");
  const [team, setTeam] = useState("");
  const [message, setMessage] = useState("");
  const [answerResult, setAnswerResult] = useState<{
    correct: boolean;
    points: number;
    total: number;
    explanation: string;
    correctAnswer: number;
  } | null>(null);
  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("ruslan-competition-session") ?? "null",
      ) as Session | null;
      if (saved) setSession(saved);
    } catch {
      /* no saved session */
    }
  }, []);
  useEffect(() => {
    if (session)
      localStorage.setItem(
        "ruslan-competition-session",
        JSON.stringify(session),
      );
  }, [session]);
  const refresh = useCallback(async (code: string) => {
    try {
      const data = await api(`state?code=${encodeURIComponent(code)}`);
      setGame(data);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not refresh game.",
      );
    }
  }, []);
  useEffect(() => {
    if (!session) return;
    void refresh(session.code);
    const timer = window.setInterval(() => void refresh(session.code), 1500);
    return () => window.clearInterval(timer);
  }, [session, refresh]);
  useEffect(() => {
    setAnswerResult(null);
  }, [game?.index]);
  async function create(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    try {
      if (
        questions.some(
          (q) => !q.prompt.trim() || q.options.some((o) => !o.trim()),
        )
      ) {
        setMessage("Complete every question and option.");
        return;
      }
      const data = await api("create", { title, mode, questions });
      const next = { code: data.code, teacherKey: data.teacherKey };
      setSession(next);
      setGame(data);
      setMessage(
        "Competition created. Share the code; answers stay on the server.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not create competition.",
      );
    }
  }
  async function join(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    try {
      const data = await api("join", { code: joinCode, name, team });
      const next = { code: data.code, participantId: data.participantId };
      setSession(next);
      setGame(data.game!);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not join competition.",
      );
    }
  }
  async function control(action: "start" | "next" | "finish") {
    if (!session?.teacherKey) return;
    try {
      const data = await api("control", {
        code: session.code,
        teacherKey: session.teacherKey,
        action,
      });
      setGame(data);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Control action failed.",
      );
    }
  }
  async function answer(index: number) {
    if (!session?.participantId) return;
    try {
      const data = await api("answer", {
        code: session.code,
        participantId: session.participantId,
        answer: index,
      });
      setAnswerResult({
        correct: data.correct!,
        points: data.points!,
        total: data.total!,
        explanation: data.explanation!,
        correctAnswer: data.correctAnswer!,
      });
      await refresh(session.code);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Answer submission failed.",
      );
    }
  }
  function leave() {
    setSession(null);
    setGame(null);
    setAnswerResult(null);
    localStorage.removeItem("ruslan-competition-session");
  }
  const sorted = [...(game?.participants ?? [])].sort(
    (a, b) => b.score - a.score,
  );
  const teams = Object.entries(
    sorted.reduce<Record<string, number>>((acc, p) => {
      acc[p.team] = (acc[p.team] ?? 0) + p.score;
      return acc;
    }, {}),
  );
  return (
    <main className="container-app py-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Server-scored live play</p>
          <h1 className="mt-2 font-display text-4xl font-bold">
            Russian competitions
          </h1>
          <p className="mt-2 max-w-2xl text-brown">
            Questions synchronize by polling. The Cloudflare server validates
            each answer once, calculates points, and never sends the correct
            answer with a live question.
          </p>
        </div>
        {session && (
          <button className="btn-secondary" onClick={leave}>
            Leave session
          </button>
        )}
      </div>
      {message && (
        <p role="status" className="mt-5 rounded-2xl bg-sky/60 p-4">
          {message}
        </p>
      )}
      {!session ? (
        role === "student" ? (
          <JoinForm />
        ) : (
          <CreateForm />
        )
      ) : (
        <GameView />
      )}
    </main>
  );
  function JoinForm() {
    return (
      <form onSubmit={join} className="panel mx-auto mt-10 max-w-xl">
        <Users />
        <h2 className="mt-3 font-display text-2xl font-bold">
          Join with a competition code
        </h2>
        <label className="label mt-5" htmlFor="competition-code">
          Code
        </label>
        <input
          id="competition-code"
          className="input uppercase"
          value={joinCode}
          onChange={(e) => setJoinCode(e.target.value)}
          required
        />
        <label className="label mt-4" htmlFor="player-name">
          Display name
        </label>
        <input
          id="player-name"
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={40}
        />
        <label className="label mt-4" htmlFor="team-name">
          Team (for team games; optional)
        </label>
        <input
          id="team-name"
          className="input"
          value={team}
          onChange={(e) => setTeam(e.target.value)}
          placeholder="Team Neva"
          maxLength={30}
        />
        <button className="btn-primary mt-5 w-full">Join competition</button>
      </form>
    );
  }
  function CreateForm() {
    return (
      <div className="mt-8 grid gap-8 xl:grid-cols-[1fr_.6fr]">
        <form onSubmit={create} className="panel">
          <h2 className="font-display text-2xl font-bold">
            Create a competition
          </h2>
          <input
            aria-label="Competition title"
            className="input mt-5"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <select
            aria-label="Competition mode"
            className="input mt-3"
            value={mode}
            onChange={(e) => setMode(e.target.value as "individual" | "team")}
          >
            <option value="individual">Individual</option>
            <option value="team">Team</option>
          </select>
          <div className="mt-5 space-y-5">
            {questions.map((q, qi) => (
              <fieldset
                key={qi}
                className="rounded-2xl border border-ink/10 p-4"
              >
                <legend className="px-2 font-bold">Question {qi + 1}</legend>
                <input
                  aria-label={`Competition question ${qi + 1}`}
                  className="input"
                  placeholder="Prompt"
                  value={q.prompt}
                  onChange={(e) =>
                    setQuestions((all) =>
                      all.map((x, i) =>
                        i === qi ? { ...x, prompt: e.target.value } : x,
                      ),
                    )
                  }
                  required
                />
                <div className="mt-3 space-y-2">
                  {q.options.map((o, oi) => (
                    <div key={oi} className="flex items-center gap-2">
                      <input
                        aria-label={`Correct competition answer ${qi + 1}`}
                        type="radio"
                        name={`competition-answer-${qi}`}
                        checked={q.answer === oi}
                        onChange={() =>
                          setQuestions((all) =>
                            all.map((x, i) =>
                              i === qi ? { ...x, answer: oi } : x,
                            ),
                          )
                        }
                      />
                      <input
                        aria-label={`Competition question ${qi + 1} option ${oi + 1}`}
                        className="input"
                        value={o}
                        placeholder={`Option ${oi + 1}`}
                        onChange={(e) =>
                          setQuestions((all) =>
                            all.map((x, i) =>
                              i === qi
                                ? {
                                    ...x,
                                    options: x.options.map((v, j) =>
                                      j === oi ? e.target.value : v,
                                    ),
                                  }
                                : x,
                            ),
                          )
                        }
                        required
                      />
                    </div>
                  ))}
                </div>
                <input
                  aria-label={`Competition explanation ${qi + 1}`}
                  className="input mt-3"
                  placeholder="English explanation shown after answering"
                  value={q.explanation}
                  onChange={(e) =>
                    setQuestions((all) =>
                      all.map((x, i) =>
                        i === qi ? { ...x, explanation: e.target.value } : x,
                      ),
                    )
                  }
                />
              </fieldset>
            ))}
          </div>
          <button
            type="button"
            className="btn-secondary mt-4"
            onClick={() => setQuestions((all) => [...all, blank()])}
          >
            <Plus size={17} />
            Add question
          </button>
          <button className="btn-primary mt-4 w-full">
            <Trophy size={18} />
            Create server-scored game
          </button>
        </form>
        <aside className="h-fit rounded-3xl bg-sage p-6">
          <h2 className="font-display text-xl font-bold">Scoring rules</h2>
          <p className="mt-3">
            Correct answer: 1,000 base points. A server-calculated speed bonus
            adds up to 500 points, decreasing over 30 seconds. Wrong answers
            receive 0. Duplicate submissions are rejected.
          </p>
          <p className="mt-3 text-sm">
            Live sessions expire after 24 hours. Team scores are sums of actual
            participant scores.
          </p>
        </aside>
      </div>
    );
  }
  function GameView() {
    if (!game) return <p className="mt-10">Loading competition…</p>;
    const teacher = Boolean(session?.teacherKey);
    return (
      <div className="mt-8 grid gap-8 lg:grid-cols-[1.2fr_.8fr]">
        <section className="panel">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="eyebrow">
                {game.mode} · {game.status}
              </p>
              <h2 className="mt-1 font-display text-3xl font-bold">
                {game.title}
              </h2>
            </div>
            <div className="rounded-2xl bg-blush px-5 py-3 text-center">
              <span className="block text-xs font-bold">JOIN CODE</span>
              <strong className="text-2xl tracking-widest">{game.code}</strong>
            </div>
          </div>
          {game.status === "lobby" && (
            <div className="mt-10 rounded-2xl bg-beige/50 p-6 text-center">
              <p className="text-xl font-bold">Waiting in the lobby</p>
              <p className="mt-2 text-brown">
                {game.participants.length} participants joined
              </p>
              {teacher && (
                <button
                  className="btn-primary mt-5"
                  disabled={!game.participants.length}
                  onClick={() => void control("start")}
                >
                  <Play size={18} />
                  Start synchronized game
                </button>
              )}
            </div>
          )}
          {game.status === "live" && game.question && (
            <div className="mt-8">
              <p className="eyebrow">
                Question {game.index + 1} / {game.questionCount}
              </p>
              <h3 className="mt-3 font-display text-2xl font-bold">
                {game.question.prompt}
              </h3>
              {teacher ? (
                <div className="mt-6 rounded-2xl bg-beige/50 p-5">
                  <p>Teacher controls are synchronized to all participants.</p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      className="btn-primary"
                      onClick={() => void control("next")}
                    >
                      <SkipForward size={18} />
                      {game.index + 1 === game.questionCount
                        ? "Finish game"
                        : "Next question"}
                    </button>
                    <button
                      className="btn-secondary"
                      onClick={() => void control("finish")}
                    >
                      <Square size={17} />
                      End now
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-6 grid gap-3">
                  {game.question.options.map((option, index) => (
                    <button
                      key={option}
                      disabled={Boolean(answerResult)}
                      className={`min-h-14 rounded-2xl border-2 p-4 text-left font-bold ${answerResult && index === answerResult.correctAnswer ? "border-green-700 bg-sage" : "border-ink/10 bg-white hover:border-ink/40"}`}
                      onClick={() => void answer(index)}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              )}
              {answerResult && (
                <div
                  role="status"
                  className={`mt-5 rounded-2xl p-5 ${answerResult.correct ? "bg-sage" : "bg-blush"}`}
                >
                  <p className="font-bold">
                    {answerResult.correct
                      ? `Correct: +${answerResult.points} points`
                      : "Not correct: 0 points"}
                  </p>
                  <p className="mt-1">Total: {answerResult.total}</p>
                  <p className="mt-2">{answerResult.explanation}</p>
                </div>
              )}
            </div>
          )}
          {game.status === "finished" && (
            <div className="mt-8 rounded-2xl bg-sage p-6 text-center">
              <Trophy className="mx-auto" />
              <h3 className="mt-3 font-display text-3xl font-bold">
                Final results
              </h3>
              <p>Scores calculated from validated server answers.</p>
            </div>
          )}
        </section>
        <aside className="panel h-fit">
          <h2 className="font-display text-2xl font-bold">Live scoreboard</h2>
          {game.mode === "team" && (
            <div className="mt-4 space-y-2">
              {teams.map(([teamName, score]) => (
                <div
                  key={teamName}
                  className="flex justify-between rounded-xl bg-lavender/40 p-3 font-bold"
                >
                  <span>{teamName}</span>
                  <span>{score}</span>
                </div>
              ))}
            </div>
          )}
          <ol className="mt-5 space-y-3">
            {sorted.map((p, index) => (
              <li
                key={p.id}
                className="flex items-center gap-3 border-b border-ink/10 pb-3"
              >
                <span className="w-6 font-bold">{index + 1}</span>
                <span className="flex-1">
                  <strong>{p.name}</strong>
                  {game.mode === "team" && (
                    <span className="block text-xs text-brown">{p.team}</span>
                  )}
                </span>
                <span className="text-xs">{p.answered ? "Answered" : ""}</span>
                <strong className="tabular-nums">{p.score}</strong>
              </li>
            ))}
          </ol>
          {!sorted.length && (
            <p className="mt-4 text-brown">
              Participants will appear after joining.
            </p>
          )}
        </aside>
      </div>
    );
  }
}
export default function CompetitionPage() {
  return (
    <Guard roles={["student", "teacher", "admin"]}>
      <Competition />
    </Guard>
  );
}
