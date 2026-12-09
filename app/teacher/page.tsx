"use client";
import { FormEvent, useMemo, useState } from "react";
import {
  BarChart3,
  BookPlus,
  Check,
  Clipboard,
  Plus,
  Send,
  Settings2,
  Users,
} from "lucide-react";
import { useApp } from "@/components/app-provider";
import { Guard } from "@/components/guard";
import { lessons } from "@/lib/data/curriculum";
import type { Classroom } from "@/lib/types";
const copy = {
  en: {
    title: "Teacher workspace",
    subtitle: "Classes, curriculum, pace and real performance data.",
    create: "Create classroom",
    name: "Classroom name",
    classes: "Your classrooms",
    lesson: "Create a class lesson",
    assign: "Assign learning",
    analytics: "Performance",
    students: "students",
    pace: "Pace: first units unlocked",
    revision: "Enable mistake revision",
    share: "Share for approval",
  },
  ru: {
    title: "Кабинет преподавателя",
    subtitle: "Группы, программа, темп и реальные результаты.",
    create: "Создать группу",
    name: "Название группы",
    classes: "Мои группы",
    lesson: "Создать урок для группы",
    assign: "Назначить обучение",
    analytics: "Успеваемость",
    students: "студентов",
    pace: "Темп: открытые первые модули",
    revision: "Включить повторение ошибок",
    share: "Отправить на проверку",
  },
};
function Teacher() {
  const {
    state,
    createClassroom,
    updateClassroom,
    createLesson,
    assignLesson,
    reviewLesson,
  } = useApp();
  const [lang, setLang] = useState<"en" | "ru">("en");
  const t = copy[lang];
  const [className, setClassName] = useState("");
  const [message, setMessage] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const rooms = state.classrooms.filter(
    (c) => c.teacherId === state.user?.id || state.user?.role === "admin",
  );
  const activeClass = selectedClass || rooms[0]?.id || "";
  async function addClass(e: FormEvent) {
    e.preventDefault();
    const room = await createClassroom(className);
    setMessage(
      room
        ? `Created ${room.name}. Join code: ${room.code}`
        : "Could not create the classroom. Check the name and your teacher permissions.",
    );
    if (room) {
      setClassName("");
      setSelectedClass(room.id);
    }
  }
  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setMessage(`Copied join code ${code}.`);
    } catch {
      setMessage(`Join code: ${code}`);
    }
  }
  const summaries = useMemo(
    () =>
      rooms.map((room) => {
        const roster = room.students;
        const records = roster.map((student) => {
          const p = state.studentProgress[student.id];
          const entries = Object.values(p?.mastery ?? {});
          const accuracy = entries.length
            ? Math.round(
                (entries.reduce(
                  (n, m) => n + (m.total ? m.correct / m.total : 0),
                  0,
                ) /
                  entries.length) *
                  100,
              )
            : null;
          const grades = state.results.filter(
            (r) =>
              r.studentId === student.id &&
              state.assessments.some(
                (a) => a.id === r.assessmentId && a.classroomId === room.id,
              ),
          );
          return {
            student,
            completed: p?.completedLessons.length ?? 0,
            accuracy,
            revision: p?.revision.length ?? 0,
            grade: grades.length
              ? Math.round(
                  grades.reduce((n, r) => n + (r.score / r.total) * 100, 0) /
                    grades.length,
                )
              : null,
          };
        });
        return { room, records };
      }),
    [rooms, state.studentProgress, state.results, state.assessments],
  );
  return (
    <main className="container-app py-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">English + Русский</p>
          <h1 className="mt-2 font-display text-4xl font-bold">{t.title}</h1>
          <p className="mt-2 text-brown">{t.subtitle}</p>
        </div>
        <div className="flex rounded-full bg-beige p-1">
          <button
            onClick={() => setLang("en")}
            className={`min-h-10 rounded-full px-4 font-bold ${lang === "en" ? "bg-white" : ""}`}
          >
            EN
          </button>
          <button
            onClick={() => setLang("ru")}
            className={`min-h-10 rounded-full px-4 font-bold ${lang === "ru" ? "bg-white" : ""}`}
          >
            RU
          </button>
        </div>
      </div>
      {message && (
        <p role="status" className="mt-5 rounded-2xl bg-sky/60 p-4">
          {message}
        </p>
      )}
      <div className="mt-8 grid gap-6 xl:grid-cols-[.8fr_1.2fr]">
        <div className="space-y-6">
          <section className="panel">
            <div className="flex items-center gap-3">
              <Plus />
              <h2 className="font-display text-2xl font-bold">{t.create}</h2>
            </div>
            <form onSubmit={addClass} className="mt-5 flex flex-col gap-3">
              <label className="label" htmlFor="class-name">
                {t.name}
              </label>
              <input
                id="class-name"
                className="input"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                required
              />
              <button className="btn-primary" type="submit">
                {t.create}
              </button>
            </form>
          </section>
          <ClassLessonForm rooms={rooms} onMessage={setMessage} />
          <AssignmentForm rooms={rooms} onMessage={setMessage} />
        </div>
        <section>
          <div className="flex items-center gap-3">
            <Users />
            <h2 className="font-display text-2xl font-bold">{t.classes}</h2>
          </div>
          {rooms.length ? (
            <div className="mt-5 space-y-5">
              {rooms.map((room) => (
                <article
                  key={room.id}
                  className="rounded-3xl border border-ink/10 bg-white p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-xl font-bold">
                        {room.name}
                      </h3>
                      <p className="text-sm text-brown">
                        {room.students.length} {t.students}
                      </p>
                    </div>
                    <button
                      onClick={() => void copyCode(room.code)}
                      className="btn-soft !px-4"
                      aria-label={`Copy code ${room.code}`}
                    >
                      <Clipboard size={17} />
                      <span className="tabular-nums">{room.code}</span>
                    </button>
                  </div>
                  <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
                    <div>
                      <label className="label" htmlFor={`pace-${room.id}`}>
                        {t.pace}: {room.pace}
                      </label>
                      <input
                        id={`pace-${room.id}`}
                        type="range"
                        min="1"
                        max="10"
                        value={room.pace}
                        onChange={(e) =>
                          void updateClassroom(room.id, {
                            pace: Number(e.target.value),
                          })
                        }
                        className="w-full accent-ink"
                      />
                    </div>
                    <label className="flex min-h-11 items-center gap-2 font-bold">
                      <input
                        type="checkbox"
                        className="h-5 w-5 accent-ink"
                        checked={room.revisionEnabled}
                        onChange={(e) =>
                          void updateClassroom(room.id, {
                            revisionEnabled: e.target.checked,
                          })
                        }
                      />
                      {t.revision}
                    </label>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="mt-5 rounded-2xl bg-beige/50 p-5">
              No classrooms yet. Create one to receive a real join code.
            </p>
          )}
          <TeacherLessons rooms={rooms} />
        </section>
      </div>
      <section className="mt-12">
        <div className="flex items-center gap-3">
          <BarChart3 />
          <h2 className="font-display text-2xl font-bold">{t.analytics}</h2>
        </div>
        <div className="mt-5 space-y-6">
          {summaries.map(({ room, records }) => (
            <article key={room.id} className="panel overflow-x-auto">
              <h3 className="font-display text-xl font-bold">{room.name}</h3>
              <p className="mt-1 text-sm text-brown">
                Class practice average:{" "}
                {records.some((r) => r.accuracy !== null)
                  ? `${Math.round(records.reduce((n, r) => n + (r.accuracy ?? 0), 0) / records.filter((r) => r.accuracy !== null).length)}%`
                  : "No practice submissions"}{" "}
                · Formal grades are reported separately.
              </p>
              <table className="mt-4 w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="py-2">Student</th>
                    <th>Lessons completed</th>
                    <th>Practice accuracy</th>
                    <th>Revision items</th>
                    <th>Formal grade avg.</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map(
                    ({ student, completed, accuracy, revision, grade }) => (
                      <tr key={student.id} className="border-b border-ink/10">
                        <td className="py-3 font-bold">{student.name}</td>
                        <td>
                          {completed} / {lessons.length}
                        </td>
                        <td>
                          {accuracy === null ? "No data" : `${accuracy}%`}
                        </td>
                        <td>{revision}</td>
                        <td>{grade === null ? "No grades" : `${grade}%`}</td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
              {!records.length && (
                <p className="mt-4 text-brown">No enrolled students yet.</p>
              )}
            </article>
          ))}
        </div>
      </section>
    </main>
  );
  function ClassLessonForm({
    rooms,
    onMessage,
  }: {
    rooms: Classroom[];
    onMessage: (s: string) => void;
  }) {
    const [form, setForm] = useState({
      classroomId: "",
      title: "",
      level: "A0",
      ru: "",
      en: "",
      explanation: "",
    });
    async function submit(e: FormEvent) {
      e.preventDefault();
      const classroomId = form.classroomId || rooms[0]?.id;
      if (!classroomId) {
        onMessage("Create a classroom first.");
        return;
      }
      const error = await createLesson({ ...form, classroomId });
      onMessage(
        error ??
          "Private class lesson created. No approval is needed for your own class.",
      );
      if (!error)
        setForm({
          classroomId: "",
          title: "",
          level: "A0",
          ru: "",
          en: "",
          explanation: "",
        });
    }
    return (
      <section className="panel">
        <div className="flex items-center gap-3">
          <BookPlus />
          <h2 className="font-display text-2xl font-bold">{t.lesson}</h2>
        </div>
        <form onSubmit={submit} className="mt-5 space-y-3">
          <select
            aria-label="Lesson classroom"
            className="input"
            value={form.classroomId || rooms[0]?.id || ""}
            onChange={(e) =>
              setForm((f) => ({ ...f, classroomId: e.target.value }))
            }
            required
          >
            <option value="">Choose classroom</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <input
            aria-label="Lesson title"
            className="input"
            placeholder="Lesson title"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            required
          />
          <select
            aria-label="Lesson level"
            className="input"
            value={form.level}
            onChange={(e) => setForm((f) => ({ ...f, level: e.target.value }))}
          >
            <option>A0</option>
            <option>A1</option>
          </select>
          <textarea
            aria-label="Russian content"
            className="input min-h-24 py-3"
            placeholder="Russian content"
            value={form.ru}
            onChange={(e) => setForm((f) => ({ ...f, ru: e.target.value }))}
            required
          />
          <textarea
            aria-label="English meaning"
            className="input min-h-24 py-3"
            placeholder="English meaning"
            value={form.en}
            onChange={(e) => setForm((f) => ({ ...f, en: e.target.value }))}
            required
          />
          <textarea
            aria-label="English grammar explanation"
            className="input min-h-24 py-3"
            placeholder="English grammar explanation"
            value={form.explanation}
            onChange={(e) =>
              setForm((f) => ({ ...f, explanation: e.target.value }))
            }
            required
          />
          <button className="btn-primary w-full">Save private lesson</button>
        </form>
      </section>
    );
  }
  function AssignmentForm({
    rooms,
    onMessage,
  }: {
    rooms: Classroom[];
    onMessage: (s: string) => void;
  }) {
    const [classroomId, setClassroomId] = useState("");
    const [lessonId, setLessonId] = useState("alphabet");
    const [due, setDue] = useState("");
    async function submit(e: FormEvent) {
      e.preventDefault();
      const room = classroomId || rooms[0]?.id;
      if (!room) {
        onMessage("Create a classroom first.");
        return;
      }
      const lesson = lessons.find((l) => l.id === lessonId);
      const error = await assignLesson(
        room,
        lessonId,
        lesson?.title ?? "Class lesson",
        due,
      );
      onMessage(error ?? "Assignment saved for the selected class.");
    }
    return (
      <section className="panel">
        <div className="flex items-center gap-3">
          <Send />
          <h2 className="font-display text-2xl font-bold">{t.assign}</h2>
        </div>
        <form onSubmit={submit} className="mt-5 space-y-3">
          <select
            aria-label="Assignment classroom"
            className="input"
            value={classroomId || rooms[0]?.id || ""}
            onChange={(e) => setClassroomId(e.target.value)}
            required
          >
            <option value="">Choose classroom</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Assigned lesson"
            className="input"
            value={lessonId}
            onChange={(e) => setLessonId(e.target.value)}
          >
            {lessons.map((l) => (
              <option key={l.id} value={l.id}>
                {l.level} · {l.title}
              </option>
            ))}
            {state.customLessons
              .filter((l) => l.teacherId === state.user?.id)
              .map((l) => (
                <option key={l.id} value={l.id}>
                  Custom · {l.title}
                </option>
              ))}
          </select>
          <label className="label" htmlFor="due">
            Optional due date
          </label>
          <input
            id="due"
            type="date"
            className="input"
            value={due}
            onChange={(e) => setDue(e.target.value)}
          />
          <button className="btn-primary w-full">Assign lesson</button>
        </form>
      </section>
    );
  }
  function TeacherLessons({ rooms }: { rooms: Classroom[] }) {
    const mine = state.customLessons.filter(
      (l) => l.teacherId === state.user?.id,
    );
    return (
      <div className="mt-8">
        <h3 className="font-display text-xl font-bold">Custom lessons</h3>
        {mine.length ? (
          <ul className="mt-3 space-y-3">
            {mine.map((l) => (
              <li key={l.id} className="rounded-2xl bg-beige/50 p-4">
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <strong>{l.title}</strong>
                    <p className="text-sm text-brown">
                      {l.level} ·{" "}
                      {rooms.find((r) => r.id === l.classroomId)?.name} ·{" "}
                      {l.status}
                    </p>
                  </div>
                  {l.status === "private" && (
                    <button
                      onClick={() => {
                        void reviewLesson(l.id, "pending");
                        setMessage(
                          "Shared lesson submitted for admin review. The private class version remains available.",
                        );
                      }}
                      className="btn-secondary !min-h-9 !px-3"
                    >
                      {t.share}
                    </button>
                  )}
                  {l.status === "approved" && <Check />}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-brown">
            Your custom class lessons will appear here.
          </p>
        )}
      </div>
    );
  }
}
export default function TeacherPage() {
  return (
    <Guard roles={["teacher", "admin"]}>
      <Teacher />
    </Guard>
  );
}
