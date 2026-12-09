"use client";
import Link from "next/link";
import { ArrowRight, BookOpen, RotateCcw } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { Guard } from "@/components/guard";
import { lessons } from "@/lib/data/curriculum";
function Progress() {
  const { state } = useApp();
  const progress = state.progress;
  const allExercises = lessons.flatMap((l) =>
    l.exercises.map((e) => ({ ...e, lessonId: l.id, lessonTitle: l.title })),
  );
  const revision = progress.revision
    .map((id) => allExercises.find((e) => e.id === id))
    .filter(Boolean);
  const mastery = Object.entries(progress.mastery);
  const average = mastery.length
    ? Math.round(
        (mastery.reduce(
          (sum, [, m]) => sum + (m.total ? m.correct / m.total : 0),
          0,
        ) /
          mastery.length) *
          100,
      )
    : 0;
  const attempted = Object.keys(progress.attempts).length;
  return (
    <main className="container-app py-10">
      <p className="eyebrow">Practice progress</p>
      <h1 className="mt-2 font-display text-4xl font-bold">
        Know what to revise next
      </h1>
      <p className="mt-3 text-brown">
        Practice mastery is separate from formal assessment grades.
      </p>
      <section className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl bg-sky p-6">
          <span className="text-sm font-bold">Course completion</span>
          <p className="mt-3 font-display text-5xl font-bold">
            {Math.round(
              (progress.completedLessons.length / lessons.length) * 100,
            )}
            %
          </p>
          <p>
            {progress.completedLessons.length} of {lessons.length} lessons
          </p>
        </div>
        <div className="rounded-3xl bg-sage p-6">
          <span className="text-sm font-bold">Practice accuracy</span>
          <p className="mt-3 font-display text-5xl font-bold">{average}%</p>
          <p>Across tracked words and grammar</p>
        </div>
        <div className="rounded-3xl bg-blush p-6">
          <span className="text-sm font-bold">Revision queue</span>
          <p className="mt-3 font-display text-5xl font-bold">
            {revision.length}
          </p>
          <p>Mistakes to revisit</p>
        </div>
      </section>
      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        <section>
          <div className="flex items-center gap-3">
            <RotateCcw />
            <h2 className="font-display text-2xl font-bold">Revise mistakes</h2>
          </div>
          {revision.length ? (
            <ul className="mt-5 space-y-3">
              {revision.map((exercise) => (
                <li key={exercise!.id}>
                  <Link
                    href={`/lesson/?id=${exercise!.lessonId}`}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-ink/10 bg-white p-4 hover:bg-beige/50"
                  >
                    <span>
                      <strong>{exercise!.lessonTitle}</strong>
                      <span className="block text-sm text-brown">
                        {exercise!.prompt}
                      </span>
                    </span>
                    <ArrowRight size={18} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-5 rounded-2xl bg-beige/50 p-5">
              No open mistakes. New incorrect answers will appear here.
            </div>
          )}
          <h2 className="mt-10 font-display text-2xl font-bold">
            Lesson completion
          </h2>
          <ul className="mt-4 space-y-3">
            {lessons.map((lesson) => {
              const done = progress.completedLessons.includes(lesson.id);
              const count = lesson.exercises.filter(
                (e) => progress.attempts[e.id],
              ).length;
              return (
                <li key={lesson.id} className="flex items-center gap-3">
                  <span
                    className={`grid h-8 w-8 place-items-center rounded-full ${done ? "bg-sage" : "bg-beige"}`}
                  >
                    {done ? "✓" : count}
                  </span>
                  <span className="font-bold">{lesson.title}</span>
                  <span className="ml-auto text-sm text-brown">
                    {count}/{lesson.exercises.length} attempted
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
        <section>
          <div className="flex items-center gap-3">
            <BookOpen />
            <h2 className="font-display text-2xl font-bold">
              Word & grammar mastery
            </h2>
          </div>
          <p className="mt-2 text-sm text-brown">
            Each item improves with correct exercise answers and stays open for
            revision after mistakes.
          </p>
          <div className="mt-5 max-h-[640px] space-y-4 overflow-y-auto pr-2">
            {lessons
              .flatMap((l) => l.vocabulary)
              .filter((item) => progress.mastery[item.id])
              .map((item) => {
                const m = progress.mastery[item.id]!;
                const percent = Math.round((m.correct / m.total) * 100);
                return (
                  <div key={item.id}>
                    <div className="flex justify-between gap-4">
                      <span>
                        <strong>{item.stress ?? item.ru}</strong> · {item.en}
                      </span>
                      <span className="font-bold tabular-nums">{percent}%</span>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-beige">
                      <div
                        className="h-full rounded-full bg-brown"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            {!mastery.length && (
              <div className="rounded-2xl bg-beige/50 p-5">
                Complete an exercise to begin tracking mastery.
              </div>
            )}
          </div>
          <p className="mt-5 text-sm text-brown">
            Attempts recorded: {attempted}
          </p>
        </section>
      </div>
    </main>
  );
}
export default function ProgressPage() {
  return (
    <Guard roles={["student"]}>
      <Progress />
    </Guard>
  );
}
