"use client";
import Link from "next/link";
import { Check, Lock, Play, Users } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { Guard } from "@/components/guard";
import { lessons } from "@/lib/data/curriculum";
function Learning() {
  const { state } = useApp();
  const joined = state.classrooms.filter((c) =>
    state.joinedClassIds.includes(c.id),
  );
  const pace = joined.length ? Math.max(...joined.map((c) => c.pace)) : 10;
  const completed = state.progress.completedLessons;
  return (
    <main className="container-app py-10">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Your learning path</p>
          <h1 className="mt-2 font-display text-4xl font-bold">
            From first letter to real conversation
          </h1>
        </div>
        <div className="rounded-2xl bg-sage px-5 py-3">
          <strong>
            {completed.length} / {lessons.length}
          </strong>{" "}
          lessons complete
        </div>
      </div>
      {!joined.length && (
        <div className="mt-6 flex flex-col items-start justify-between gap-3 rounded-2xl bg-sky/60 p-5 sm:flex-row sm:items-center">
          <span>
            Join the fictional demo class to see assignments and class pace.
          </span>
          <Link href="/join" className="btn-primary">
            Join RUS-101
          </Link>
        </div>
      )}
      {state.assignments.filter((a) =>
        joined.some((c) => c.id === a.classroomId),
      ).length > 0 && (
        <section className="mt-8">
          <h2 className="font-display text-2xl font-bold">Assigned to you</h2>
          <div className="mt-3 grid gap-3">
            {state.assignments
              .filter((a) => joined.some((c) => c.id === a.classroomId))
              .map((a) => (
                <Link
                  key={a.id}
                  href={`/lesson/?id=${a.lessonId}`}
                  className="flex items-center justify-between rounded-2xl bg-beige/60 p-4 font-bold hover:bg-beige"
                >
                  {a.title}
                  <Play size={18} />
                </Link>
              ))}
          </div>
        </section>
      )}
      <div className="mt-10 space-y-12">
        {(["A0", "A1"] as const).map((level) => (
          <section key={level}>
            <div className="mb-5 flex items-baseline gap-3">
              <h2 className="font-display text-3xl font-bold">{level}</h2>
              <span className="text-brown">
                {level === "A0"
                  ? "A careful foundation"
                  : "Initial independent Russian"}
              </span>
            </div>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {lessons
                .filter((l) => l.level === level)
                .map((lesson) => {
                  const index = lessons.findIndex((l) => l.id === lesson.id);
                  const sequential =
                    index === 0 || completed.includes(lessons[index - 1]!.id);
                  const unlocked = sequential && index < pace;
                  const done = completed.includes(lesson.id);
                  return (
                    <article
                      key={lesson.id}
                      className={`relative overflow-hidden rounded-3xl border border-ink/10 p-6 ${lesson.color} ${!unlocked ? "opacity-65" : ""}`}
                    >
                      <div className="flex items-start justify-between">
                        <span className="text-xs font-bold uppercase tracking-widest">
                          Unit {String(index + 1).padStart(2, "0")}
                        </span>
                        {done ? (
                          <Check aria-label="Complete" />
                        ) : !unlocked ? (
                          <Lock aria-label="Locked" />
                        ) : (
                          <Play aria-label="Available" />
                        )}
                      </div>
                      <h3 className="mt-8 font-display text-2xl font-bold">
                        {lesson.title}
                      </h3>
                      <p className="mt-2 min-h-12 text-sm text-ink/75">
                        {lesson.subtitle}
                      </p>
                      <div className="mt-5 flex items-center justify-between border-t border-ink/15 pt-4 text-sm">
                        <span>
                          {lesson.vocabulary.length} terms ·{" "}
                          {lesson.exercises.length} exercises
                        </span>
                        {unlocked ? (
                          <Link
                            href={`/lesson/?id=${lesson.id}`}
                            className="font-bold underline underline-offset-4"
                          >
                            {done ? "Review" : "Start"}
                          </Link>
                        ) : (
                          <span>Complete previous</span>
                        )}
                      </div>
                    </article>
                  );
                })}
            </div>
          </section>
        ))}
      </div>
      <div className="mt-12 flex items-center gap-3 rounded-2xl border border-ink/10 p-5 text-sm text-brown">
        <Users size={20} />
        <span>
          Official curriculum is AI-drafted and requires review by a Russian
          teacher before publication.
        </span>
      </div>
    </main>
  );
}
export default function LearnPage() {
  return (
    <Guard roles={["student"]}>
      <Learning />
    </Guard>
  );
}
