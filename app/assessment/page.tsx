"use client";
import { FormEvent, useState } from "react";
import { Download, FilePlus2, Plus, Trash2 } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { Guard } from "@/components/guard";
import { exportAssessmentExcel, exportAssessmentPdf } from "@/lib/exports";
import type { Assessment, AssessmentQuestion } from "@/lib/types";
const blank = (): AssessmentQuestion => ({
  prompt: "",
  options: ["", "", "", ""],
  answer: 0,
});
function Assessments() {
  const { state, createAssessment, submitAssessment } = useApp();
  const role = state.user!.role;
  const [message, setMessage] = useState("");
  const [active, setActive] = useState<Assessment | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [title, setTitle] = useState("");
  const [classroomId, setClassroomId] = useState("");
  const [questions, setQuestions] = useState<AssessmentQuestion[]>([blank()]);
  const rooms = state.classrooms.filter(
    (c) =>
      role === "admin" ||
      c.teacherId === state.user!.id ||
      state.joinedClassIds.includes(c.id),
  );
  const teacherRooms = rooms.filter(
    (c) => role === "admin" || c.teacherId === state.user!.id,
  );
  const visible = state.assessments.filter(
    (a) =>
      role === "admin" ||
      a.teacherId === state.user!.id ||
      state.joinedClassIds.includes(a.classroomId),
  );
  async function create(e: FormEvent) {
    e.preventDefault();
    const room = classroomId || teacherRooms[0]?.id;
    if (!room) {
      setMessage("Create a classroom first.");
      return;
    }
    if (
      questions.some(
        (q) => !q.prompt.trim() || q.options.some((o) => !o.trim()),
      )
    ) {
      setMessage("Complete every question and option before saving.");
      return;
    }
    const error = await createAssessment({
      title,
      classroomId: room,
      questions,
    });
    setMessage(
      error ??
        "Formal assessment created. It is separate from practice progress.",
    );
    if (!error) {
      setTitle("");
      setQuestions([blank()]);
    }
  }
  async function submit() {
    if (!active) return;
    if (Object.keys(answers).length !== active.questions.length) {
      setMessage("Answer every question before submitting.");
      return;
    }
    const ordered = active.questions.map((_, i) => answers[i]!);
    const score = active.questions.reduce(
      (n, q, i) => n + (q.answer === ordered[i] ? 1 : 0),
      0,
    );
    const error = await submitAssessment(active, ordered, score);
    setMessage(
      error ??
        `Submitted: ${score}/${active.questions.length}. This is a formal grade, not practice progress.`,
    );
    if (!error) {
      setActive(null);
      setAnswers({});
    }
  }
  return (
    <main className="container-app py-10">
      <p className="eyebrow">Formal grades only</p>
      <h1 className="mt-2 font-display text-4xl font-bold">Assessments</h1>
      <p className="mt-3 max-w-2xl text-brown">
        Formal results stay separate from lesson practice, mastery and revision.
        Attendance is outside this platform.
      </p>
      {message && (
        <p role="status" className="mt-5 rounded-2xl bg-sky/60 p-4">
          {message}
        </p>
      )}
      {role === "student" ? (
        <section className="mt-8">
          <h2 className="font-display text-2xl font-bold">
            Assigned assessments
          </h2>
          {visible.length ? (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {visible.map((a) => {
                const result = state.results.find(
                  (r) =>
                    r.assessmentId === a.id && r.studentId === state.user!.id,
                );
                return (
                  <article key={a.id} className="panel">
                    <h3 className="font-display text-xl font-bold">
                      {a.title}
                    </h3>
                    <p className="mt-1 text-brown">
                      {a.questions.length} questions
                    </p>
                    {result ? (
                      <p className="mt-5 rounded-xl bg-sage p-3 font-bold">
                        Grade: {result.score}/{result.total} ·{" "}
                        {Math.round((result.score / result.total) * 100)}%
                      </p>
                    ) : (
                      <button
                        className="btn-primary mt-5"
                        onClick={() => {
                          setActive(a);
                          setAnswers({});
                          setMessage("");
                        }}
                      >
                        Start assessment
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="mt-5 rounded-2xl bg-beige/50 p-5">
              No assessments have been assigned to your classes.
            </p>
          )}
        </section>
      ) : (
        <div className="mt-8 grid gap-8 xl:grid-cols-[.8fr_1.2fr]">
          <section className="panel h-fit">
            <div className="flex items-center gap-3">
              <FilePlus2 />
              <h2 className="font-display text-2xl font-bold">
                Create assessment
              </h2>
            </div>
            <form onSubmit={create} className="mt-5 space-y-4">
              <input
                aria-label="Assessment title"
                className="input"
                placeholder="Assessment title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
              <select
                aria-label="Assessment classroom"
                className="input"
                value={classroomId || teacherRooms[0]?.id || ""}
                onChange={(e) => setClassroomId(e.target.value)}
                required
              >
                <option value="">Choose classroom</option>
                {teacherRooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              {questions.map((q, qi) => (
                <fieldset
                  key={qi}
                  className="rounded-2xl border border-ink/10 p-4"
                >
                  <legend className="px-2 font-bold">Question {qi + 1}</legend>
                  <input
                    aria-label={`Question ${qi + 1} prompt`}
                    className="input"
                    placeholder="Question prompt"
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
                    {q.options.map((option, oi) => (
                      <div key={oi} className="flex items-center gap-2">
                        <input
                          aria-label={`Correct answer for question ${qi + 1}`}
                          type="radio"
                          name={`answer-${qi}`}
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
                          aria-label={`Question ${qi + 1} option ${oi + 1}`}
                          className="input"
                          placeholder={`Option ${oi + 1}`}
                          value={option}
                          onChange={(e) =>
                            setQuestions((all) =>
                              all.map((x, i) =>
                                i === qi
                                  ? {
                                      ...x,
                                      options: x.options.map((o, j) =>
                                        j === oi ? e.target.value : o,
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
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setQuestions((all) => all.filter((_, i) => i !== qi))
                      }
                      className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-red-800"
                    >
                      <Trash2 size={16} />
                      Remove question
                    </button>
                  )}
                </fieldset>
              ))}
              <button
                type="button"
                className="btn-secondary w-full"
                onClick={() => setQuestions((all) => [...all, blank()])}
              >
                <Plus size={17} />
                Add question
              </button>
              <button className="btn-primary w-full" type="submit">
                Save assessment
              </button>
            </form>
          </section>
          <section>
            <h2 className="font-display text-2xl font-bold">
              Assessments & results
            </h2>
            <div className="mt-5 space-y-5">
              {visible.map((a) => {
                const results = state.results.filter(
                  (r) => r.assessmentId === a.id,
                );
                return (
                  <article key={a.id} className="panel">
                    <h3 className="font-display text-xl font-bold">
                      {a.title}
                    </h3>
                    <p className="text-brown">
                      {a.questions.length} questions · {results.length}{" "}
                      submissions
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        disabled={!results.length}
                        onClick={() => void exportAssessmentExcel(a, results)}
                        className="btn-secondary"
                      >
                        <Download size={17} />
                        Excel
                      </button>
                      <button
                        disabled={!results.length}
                        onClick={() => void exportAssessmentPdf(a, results)}
                        className="btn-secondary"
                      >
                        <Download size={17} />
                        PDF
                      </button>
                    </div>
                    {results.length ? (
                      <table className="mt-4 w-full text-left text-sm">
                        <thead>
                          <tr className="border-b">
                            <th className="py-2">Student</th>
                            <th>Grade</th>
                            <th>Submitted</th>
                          </tr>
                        </thead>
                        <tbody>
                          {results.map((r) => (
                            <tr key={r.id} className="border-b border-ink/10">
                              <td className="py-2 font-bold">
                                {r.studentName}
                              </td>
                              <td>
                                {r.score}/{r.total}
                              </td>
                              <td>
                                {new Date(r.submittedAt).toLocaleDateString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <p className="mt-4 text-sm text-brown">
                        No submissions yet; exports unlock when real results
                        exist.
                      </p>
                    )}
                  </article>
                );
              })}
              {!visible.length && (
                <p className="rounded-2xl bg-beige/50 p-5">
                  Create an assessment to begin collecting formal grades.
                </p>
              )}
            </div>
          </section>
        </div>
      )}
      {active && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-ink/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={active.title}
        >
          <div className="mx-auto my-8 max-w-3xl rounded-3xl bg-paper p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">Formal assessment</p>
                <h2 className="mt-2 font-display text-3xl font-bold">
                  {active.title}
                </h2>
              </div>
              <button className="btn-secondary" onClick={() => setActive(null)}>
                Close
              </button>
            </div>
            <div className="mt-7 space-y-7">
              {active.questions.map((q, qi) => (
                <fieldset key={qi}>
                  <legend className="font-bold">
                    {qi + 1}. {q.prompt}
                  </legend>
                  <div className="mt-3 grid gap-2">
                    {q.options.map((option, oi) => (
                      <label
                        key={oi}
                        className={`flex min-h-12 items-center gap-3 rounded-xl border p-3 ${answers[qi] === oi ? "border-ink bg-sky/60" : "border-ink/10 bg-white"}`}
                      >
                        <input
                          type="radio"
                          name={`assessment-${qi}`}
                          checked={answers[qi] === oi}
                          onChange={() =>
                            setAnswers((a) => ({ ...a, [qi]: oi }))
                          }
                        />
                        {option}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
            <button
              className="btn-primary mt-8 w-full"
              onClick={() => void submit()}
            >
              Submit for formal grading
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
export default function AssessmentPage() {
  return (
    <Guard roles={["student", "teacher", "admin"]}>
      <Assessments />
    </Guard>
  );
}
