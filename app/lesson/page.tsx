"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { Guard } from "@/components/guard";
import { DemoAudio, ExercisePlayer } from "@/components/exercise-player";
import { CheckCircle2 } from "lucide-react";
import { getLesson, lessons } from "@/lib/data/curriculum";
function LessonContent() {
  const params = useSearchParams();
  const lessonId = params.get("id") ?? "alphabet";
  const lesson = getLesson(lessonId);
  const { state, recordAttempt, finishLesson } = useApp();
  const custom = state.customLessons.find((l) => l.id === lessonId);
  const [studying, setStudying] = useState(true);
  const [index, setIndex] = useState(0);
  const [checked, setChecked] = useState(false);
  const [translit, setTranslit] = useState(false);
  const [finished, setFinished] = useState(false);
  useEffect(() => {
    setStudying(true);
    setIndex(0);
    setChecked(false);
    setTranslit(false);
    setFinished(false);
  }, [lessonId]);
  if (custom)
    return (
      <main className="container-app py-10">
        <Link
          href="/learn"
          className="inline-flex min-h-11 items-center gap-2 font-bold"
        >
          <ArrowLeft size={18} />
          Learning path
        </Link>
        <article className="panel mx-auto mt-6 max-w-3xl">
          <p className="eyebrow">
            {custom.level} · teacher-created class lesson
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold">
            {custom.title}
          </h1>
          <div className="mt-7 rounded-2xl bg-blush/60 p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <p className="whitespace-pre-wrap text-2xl font-bold">
                {custom.ru}
              </p>
              <DemoAudio text={custom.ru} />
            </div>
            <p className="mt-4 text-lg">{custom.en}</p>
          </div>
          <div className="mt-6">
            <h2 className="font-display text-2xl font-bold">
              Grammar in English
            </h2>
            <p className="mt-3 whitespace-pre-wrap">{custom.explanation}</p>
          </div>
          <button
            className="btn-primary mt-8"
            onClick={() => finishLesson(custom.id)}
          >
            <CheckCircle2 size={18} />
            Mark lesson reviewed
          </button>
        </article>
      </main>
    );
  if (!lesson)
    return (
      <main className="container-app py-16">
        <h1 className="font-display text-3xl font-bold">Lesson not found</h1>
        <Link href="/learn" className="btn-primary mt-5">
          Back to learning path
        </Link>
      </main>
    );
  const exercise = lesson.exercises[index];
  const nextLesson = lessons[lessons.findIndex((l) => l.id === lesson.id) + 1];
  function finish() {
    finishLesson(lesson!.id);
    setFinished(true);
  }
  return (
    <main className="container-app py-8">
      <Link
        href="/learn"
        className="inline-flex min-h-11 items-center gap-2 font-bold"
      >
        <ArrowLeft size={18} />
        Learning path
      </Link>
      <div className={`mt-5 rounded-3xl p-6 sm:p-8 ${lesson.color}`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="eyebrow">
              {lesson.level} · {lesson.vocabulary.length} terms
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold sm:text-5xl">
              {lesson.title}
            </h1>
            <p className="mt-2">{lesson.subtitle}</p>
          </div>
          <span className="rounded-full bg-white/65 px-4 py-2 text-xs font-bold">
            AI-drafted · teacher review required
          </span>
        </div>
      </div>
      {finished ? (
        <section className="panel mx-auto mt-10 max-w-2xl text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-sage">
            <Check size={30} />
          </span>
          <h2 className="mt-5 font-display text-3xl font-bold">
            Lesson complete
          </h2>
          <p className="mt-3 text-brown">
            Your practice progress and mistakes are saved. The next lesson is
            now unlocked according to your class pace.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/progress" className="btn-secondary">
              View progress
            </Link>
            {nextLesson ? (
              <Link
                href={`/lesson/?id=${nextLesson.id}`}
                className="btn-primary"
              >
                Next lesson <ArrowRight size={18} />
              </Link>
            ) : (
              <Link href="/learn" className="btn-primary">
                Back to path
              </Link>
            )}
          </div>
        </section>
      ) : studying ? (
        <div className="mt-10 grid gap-10 lg:grid-cols-[1.25fr_.75fr]">
          <section>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-bold">
                Cyrillic first
              </h2>
              <button
                className="btn-secondary"
                onClick={() => setTranslit((t) => !t)}
              >
                {translit ? <EyeOff size={17} /> : <Eye size={17} />}{" "}
                {translit ? "Hide" : "Show"} transliteration
              </button>
            </div>
            <p className="mt-1 text-sm text-brown">
              Audio uses your browser’s Russian voice. It is not a native
              recording.
            </p>
            <ul className="mt-5 divide-y divide-ink/10">
              {lesson.vocabulary.map((item) => (
                <li
                  key={item.id}
                  className="grid gap-2 py-4 sm:grid-cols-[1fr_1fr_auto] sm:items-center"
                >
                  <div>
                    <p className="text-2xl font-bold">
                      {item.stress ?? item.ru}
                    </p>
                    {item.stress && item.stress !== item.ru && (
                      <p className="text-sm text-brown">{item.ru}</p>
                    )}
                  </div>
                  <div>
                    <p className="font-medium">{item.en}</p>
                    {translit && item.transliteration && (
                      <p className="text-sm text-brown">
                        {item.transliteration}
                      </p>
                    )}
                  </div>
                  <DemoAudio text={item.ru} />
                </li>
              ))}
            </ul>
          </section>
          <aside className="h-fit rounded-3xl bg-beige/55 p-6 lg:sticky lg:top-24">
            <p className="eyebrow">Grammar in clear English</p>
            <h2 className="mt-2 font-display text-2xl font-bold">
              {lesson.grammar.title}
            </h2>
            <p className="mt-4">{lesson.grammar.explanation}</p>
            <div className="mt-5 space-y-4">
              {lesson.grammar.examples.map((example) => (
                <div key={example.ru} className="border-t border-ink/15 pt-4">
                  <p className="text-lg font-bold">{example.ru}</p>
                  <p className="text-brown">{example.en}</p>
                </div>
              ))}
            </div>
            <button
              className="btn-primary mt-7 w-full"
              onClick={() => setStudying(false)}
            >
              Begin {lesson.exercises.length} exercises <ArrowRight size={18} />
            </button>
          </aside>
        </div>
      ) : (
        <div className="mx-auto mt-8 max-w-3xl">
          <div className="mb-6 flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-beige">
              <div
                className="h-full bg-ink transition-all"
                style={{
                  width: `${((index + (checked ? 1 : 0)) / lesson.exercises.length) * 100}%`,
                }}
              />
            </div>
            <span className="text-sm font-bold tabular-nums">
              {index + 1} / {lesson.exercises.length}
            </span>
          </div>
          <div className="panel">
            {exercise && (
              <ExercisePlayer
                key={exercise.id}
                exercise={exercise}
                onChecked={(correct, answer) => {
                  recordAttempt(lesson.id, exercise, correct, answer);
                  setChecked(true);
                }}
              />
            )}
            <div className="mt-7 flex justify-end border-t border-ink/10 pt-5">
              {index + 1 < lesson.exercises.length ? (
                <button
                  disabled={!checked}
                  className="btn-primary"
                  onClick={() => {
                    setIndex((i) => i + 1);
                    setChecked(false);
                  }}
                >
                  Next exercise <ArrowRight size={18} />
                </button>
              ) : (
                <button
                  disabled={!checked}
                  className="btn-primary"
                  onClick={finish}
                >
                  Finish lesson <Check size={18} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
export default function LessonPage() {
  return (
    <Guard roles={["student"]}>
      <Suspense
        fallback={<main className="container-app py-16">Loading lesson…</main>}
      >
        <LessonContent />
      </Suspense>
    </Guard>
  );
}
