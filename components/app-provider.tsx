"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  BookOpen,
  GraduationCap,
  Home,
  LineChart,
  Shield,
  Trophy,
  Users,
  X,
  Menu,
  LogOut,
} from "lucide-react";
import { demoStudents } from "@/lib/data/curriculum";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import type {
  AppState,
  Assessment,
  AssessmentResult,
  Assignment,
  Classroom,
  CustomLesson,
  Exercise,
  Progress,
  Role,
  User,
} from "@/lib/types";

const STORAGE = "ruslan-app-v1";
const CREDENTIALS = "ruslan-local-credentials-v1";
const emptyProgress: Progress = {
  attempts: {},
  completedLessons: [],
  mastery: {},
  revision: [],
};
const demoClass: Classroom = {
  id: "demo-rus-101",
  name: "Russian 101 — Demo",
  code: "RUS-101",
  teacherId: "demo-teacher",
  pace: 10,
  revisionEnabled: true,
  students: demoStudents,
};
const initialState: AppState = {
  user: null,
  users: [],
  progress: emptyProgress,
  classrooms: [demoClass],
  joinedClassIds: [],
  assignments: [],
  customLessons: [],
  assessments: [],
  results: [],
  studentProgress: {},
};
type Credentials = Record<string, { salt: string; hash: string; id: string }>;
type AuthInput = {
  email: string;
  password: string;
  name?: string;
  role?: Role;
  mode: "signin" | "signup";
};
type Context = {
  state: AppState;
  hydrated: boolean;
  cloud: boolean;
  signIn: (input: AuthInput) => Promise<string | null>;
  signOut: () => Promise<void>;
  joinClass: (code: string) => Promise<string | null>;
  recordAttempt: (
    lessonId: string,
    exercise: Exercise,
    correct: boolean,
    answer: string,
  ) => void;
  finishLesson: (lessonId: string) => void;
  createClassroom: (name: string) => Promise<Classroom | null>;
  updateClassroom: (id: string, patch: Partial<Classroom>) => Promise<void>;
  createLesson: (
    lesson: Omit<CustomLesson, "id" | "teacherId" | "status">,
  ) => Promise<string | null>;
  assignLesson: (
    classroomId: string,
    lessonId: string,
    title: string,
    dueAt: string,
  ) => Promise<string | null>;
  createAssessment: (
    assessment: Omit<Assessment, "id" | "teacherId" | "createdAt">,
  ) => Promise<string | null>;
  submitAssessment: (
    assessment: Assessment,
    answers: number[],
    score: number,
  ) => Promise<string | null>;
  setUserAccess: (id: string, active: boolean) => Promise<void>;
  setUserRole: (id: string, role: Role) => Promise<void>;
  reviewLesson: (id: string, status: CustomLesson["status"]) => Promise<void>;
};
const AppContext = createContext<Context | null>(null);
const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
const bytesToHex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
async function passwordHash(password: string, salt: string) {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  return bytesToHex(await crypto.subtle.digest("SHA-256", data));
}
function loadCredentials(): Credentials {
  try {
    return JSON.parse(localStorage.getItem(CREDENTIALS) ?? "{}") as Credentials;
  } catch {
    return {};
  }
}
function classroomFromRow(row: Record<string, unknown>): Classroom {
  return {
    id: String(row.id),
    name: String(row.name),
    code: String(row.code),
    teacherId: String(row.teacher_id),
    pace: Number(row.pace),
    revisionEnabled: Boolean(row.revision_enabled),
    students: [],
  };
}
export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem(STORAGE) ?? "null",
      ) as AppState | null;
      if (saved)
        setState({
          ...initialState,
          ...saved,
          classrooms: saved.classrooms?.length ? saved.classrooms : [demoClass],
          progress: { ...emptyProgress, ...saved.progress },
        });
    } catch {
      /* retain safe defaults */
    }
    setHydrated(true);
    if (supabase) {
      const client = supabase;
      void client.auth.getSession().then(async ({ data }) => {
        if (!data.session?.user) return;
        const authUser = data.session.user;
        const { data: profile } = await client
          .from("profiles")
          .select("*")
          .eq("id", authUser.id)
          .maybeSingle();
        if (profile)
          setState((s) => ({
            ...s,
            user: {
              id: authUser.id,
              email: authUser.email ?? String(profile.email),
              name: String(profile.full_name),
              role: profile.role,
              active: profile.active,
              mode: "supabase",
            },
          }));
      });
    }
  }, []);
  useEffect(() => {
    if (hydrated) localStorage.setItem(STORAGE, JSON.stringify(state));
  }, [state, hydrated]);
  const signIn = useCallback(
    async ({ email, password, name, role = "student", mode }: AuthInput) => {
      const normalized = email.trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(normalized))
        return "Enter a valid email address.";
      if (password.length < 8) return "Password must be at least 8 characters.";
      if (supabase) {
        if (mode === "signup") {
          const { data, error } = await supabase.auth.signUp({
            email: normalized,
            password,
            options: {
              data: { full_name: name?.trim() || normalized.split("@")[0] },
            },
          });
          if (error) return error.message;
          if (!data.session)
            return "Account created. Confirm the email, then sign in.";
          const user = data.user;
          if (!user) return "Account creation did not return a user.";
          const { data: profile, error: profileError } = await supabase
            .from("profiles")
            .select("*")
            .eq("id", user.id)
            .single();
          if (profileError) return profileError.message;
          setState((s) => ({
            ...s,
            user: {
              id: user.id,
              email: normalized,
              name: profile.full_name,
              role: profile.role,
              active: profile.active,
              mode: "supabase",
            },
          }));
          return null;
        }
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalized,
          password,
        });
        if (error) return error.message;
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", data.user.id)
          .single();
        if (profileError) return profileError.message;
        if (!profile.active) {
          await supabase.auth.signOut();
          return "This account is disabled. Contact an administrator.";
        }
        setState((s) => ({
          ...s,
          user: {
            id: data.user.id,
            email: normalized,
            name: profile.full_name,
            role: profile.role,
            active: profile.active,
            mode: "supabase",
          },
        }));
        return null;
      }
      const credentials = loadCredentials();
      if (mode === "signup") {
        if (credentials[normalized])
          return "A local account with this email already exists. Sign in instead.";
        const salt = uid();
        const id = uid();
        const hash = await passwordHash(password, salt);
        credentials[normalized] = { salt, hash, id };
        localStorage.setItem(CREDENTIALS, JSON.stringify(credentials));
        const user: User = {
          id,
          email: normalized,
          name: name?.trim() || normalized.split("@")[0] || "Student",
          role,
          active: true,
          mode: "local",
        };
        setState((s) => ({
          ...s,
          user,
          progress: emptyProgress,
          users: [...s.users.filter((u) => u.id !== id), user],
        }));
        return null;
      }
      const credential = credentials[normalized];
      if (
        !credential ||
        credential.hash !== (await passwordHash(password, credential.salt))
      )
        return "Email or password is incorrect for this browser-local account.";
      let storedUsers: User[] = [];
      try {
        const saved = JSON.parse(
          localStorage.getItem(STORAGE) ?? "null",
        ) as AppState | null;
        storedUsers = saved?.users ?? [];
      } catch {
        storedUsers = [];
      }
      const found = storedUsers.find((u) => u.id === credential.id);
      if (!found)
        return "This local profile is unavailable. Create a new account.";
      if (!found.active) return "This local account is disabled.";
      setState((s) => ({
        ...s,
        user: found,
        progress: s.studentProgress[found.id] ?? emptyProgress,
      }));
      return null;
    },
    [],
  );
  useEffect(() => {
    const user = state.user;
    if (!supabase || user?.mode !== "supabase") return;
    const client = supabase;
    void (async () => {
      const [
        profiles,
        rooms,
        enrollments,
        custom,
        assigned,
        assessmentRows,
        resultRows,
        progressRows,
      ] = await Promise.all([
        client.from("profiles").select("*"),
        client.from("classrooms").select("*"),
        client.from("enrollments").select("*"),
        client.from("lessons").select("*"),
        client.from("assignments").select("*"),
        client.from("assessments").select("*"),
        client.from("assessment_results").select("*"),
        client.from("progress").select("*"),
      ]);
      const userRows = (profiles.data ?? []) as Record<string, unknown>[];
      const users: User[] = userRows.map((row) => ({
        id: String(row.id),
        email: String(row.email),
        name: String(row.full_name),
        role: row.role as Role,
        active: Boolean(row.active),
        mode: "supabase",
      }));
      const enrollmentRows = (enrollments.data ?? []) as Record<
        string,
        unknown
      >[];
      const classrooms: Classroom[] = (
        (rooms.data ?? []) as Record<string, unknown>[]
      ).map((row) => {
        const room = classroomFromRow(row);
        room.students = enrollmentRows
          .filter((e) => e.classroom_id === room.id)
          .map((e) => {
            const profile = users.find((u) => u.id === e.student_id);
            return {
              id: String(e.student_id),
              name: profile?.name ?? "Student",
              email: profile?.email,
            };
          });
        return room;
      });
      const progressByStudent: Record<string, Progress> = {};
      for (const row of (progressRows.data ?? []) as Record<
        string,
        unknown
      >[]) {
        const student = String(row.user_id);
        const progress = progressByStudent[student] ?? {
          attempts: {},
          completedLessons: [],
          mastery: {},
          revision: [],
        };
        const exerciseId = String(row.exercise_id);
        if (exerciseId === "lesson-complete")
          progress.completedLessons = [
            ...new Set([...progress.completedLessons, String(row.lesson_id)]),
          ];
        else {
          progress.attempts[exerciseId] = {
            correct: Boolean(row.correct),
            attempts: Number(row.attempts),
            mistakes: Number(row.mistakes),
            lastAnswer: String(row.last_answer),
            updatedAt: String(row.updated_at),
          };
          if (Number(row.mistakes) > 0 && !row.correct)
            progress.revision = [
              ...new Set([...progress.revision, exerciseId]),
            ];
        }
        progress.mastery = (row.mastery ?? {}) as Progress["mastery"];
        progressByStudent[student] = progress;
      }
      setState((s) => ({
        ...s,
        users,
        classrooms: classrooms.length
          ? [
              ...s.classrooms.filter((c) => c.id === "demo-rus-101"),
              ...classrooms,
            ]
          : s.classrooms,
        joinedClassIds: enrollmentRows
          .filter((e) => e.student_id === user.id)
          .map((e) => String(e.classroom_id)),
        customLessons: ((custom.data ?? []) as Record<string, unknown>[]).map(
          (row) => {
            const content = (row.content ?? {}) as Record<string, unknown>;
            return {
              id: String(row.id),
              classroomId: String(row.classroom_id),
              teacherId: String(row.teacher_id),
              title: String(row.title),
              level: String(row.level),
              ru: String(content.ru ?? ""),
              en: String(content.en ?? ""),
              explanation: String(content.explanation ?? ""),
              status: row.shared_status as CustomLesson["status"],
            };
          },
        ),
        assignments: ((assigned.data ?? []) as Record<string, unknown>[]).map(
          (row) => ({
            id: String(row.id),
            classroomId: String(row.classroom_id),
            lessonId: String(row.lesson_id),
            title: String(row.title),
            dueAt: String(row.due_at ?? ""),
          }),
        ),
        assessments: (
          (assessmentRows.data ?? []) as Record<string, unknown>[]
        ).map((row) => ({
          id: String(row.id),
          classroomId: String(row.classroom_id),
          teacherId: String(row.teacher_id),
          title: String(row.title),
          questions: row.questions as Assessment["questions"],
          createdAt: String(row.created_at),
        })),
        results: ((resultRows.data ?? []) as Record<string, unknown>[]).map(
          (row) => ({
            id: String(row.id),
            assessmentId: String(row.assessment_id),
            studentId: String(row.student_id),
            studentName:
              users.find((u) => u.id === row.student_id)?.name ?? "Student",
            score: Number(row.score),
            total: Number(row.total),
            submittedAt: String(row.submitted_at),
          }),
        ),
        progress: progressByStudent[user.id] ?? emptyProgress,
        studentProgress: progressByStudent,
      }));
    })();
  }, [state.user?.id]);
  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    setState((s) => ({ ...s, user: null }));
  }, []);
  const joinClass = useCallback(
    async (code: string) => {
      if (!code.trim()) return "Enter a class code.";
      if (supabase && state.user?.mode === "supabase") {
        const { data, error } = await supabase.rpc("join_classroom", {
          class_code: code.trim(),
        });
        if (error) return error.message;
        const { data: row, error: classError } = await supabase
          .from("classrooms")
          .select("*")
          .eq("id", data)
          .single();
        if (classError) return classError.message;
        const room = classroomFromRow(row as Record<string, unknown>);
        setState((s) => ({
          ...s,
          classrooms: [...s.classrooms.filter((c) => c.id !== room.id), room],
          joinedClassIds: [...new Set([...s.joinedClassIds, room.id])],
        }));
        return null;
      }
      if (!state.user) return "Sign in or create a local account first.";
      const room = state.classrooms.find(
        (c) => c.code.toUpperCase() === code.trim().toUpperCase(),
      );
      if (!room) return "Class code not found. Try RUS-101 in local mode.";
      setState((s) => ({
        ...s,
        joinedClassIds: [...new Set([...s.joinedClassIds, room.id])],
        classrooms: s.classrooms.map((c) =>
          c.id === room.id &&
          !c.students.some((student) => student.id === s.user!.id)
            ? {
                ...c,
                students: [
                  ...c.students,
                  { id: s.user!.id, name: s.user!.name, email: s.user!.email },
                ],
              }
            : c,
        ),
      }));
      return null;
    },
    [state.classrooms, state.user],
  );
  const recordAttempt = useCallback(
    (
      lessonId: string,
      exercise: Exercise,
      correct: boolean,
      answer: string,
    ) => {
      if (!state.user) return;
      const nextAttempt = {
        correct,
        attempts: (state.progress.attempts[exercise.id]?.attempts ?? 0) + 1,
        mistakes:
          (state.progress.attempts[exercise.id]?.mistakes ?? 0) +
          (correct ? 0 : 1),
        lastAnswer: answer,
        updatedAt: new Date().toISOString(),
      };
      const mastery = { ...state.progress.mastery };
      exercise.itemIds.forEach((id) => {
        const old = mastery[id] ?? { correct: 0, total: 0 };
        mastery[id] = {
          correct: old.correct + (correct ? 1 : 0),
          total: old.total + 1,
        };
      });
      setState((s) => {
        const progress = {
          ...s.progress,
          attempts: { ...s.progress.attempts, [exercise.id]: nextAttempt },
          mastery,
          revision: correct
            ? s.progress.revision.filter((id) => id !== exercise.id)
            : [...new Set([...s.progress.revision, exercise.id])],
        };
        return {
          ...s,
          progress,
          studentProgress: { ...s.studentProgress, [s.user!.id]: progress },
        };
      });
      if (supabase && state.user.mode === "supabase")
        void supabase
          .from("progress")
          .upsert(
            {
              user_id: state.user.id,
              lesson_id: lessonId,
              exercise_id: exercise.id,
              correct,
              attempts: nextAttempt.attempts,
              mistakes: nextAttempt.mistakes,
              last_answer: answer,
              mastery,
              updated_at: nextAttempt.updatedAt,
            },
            { onConflict: "user_id,lesson_id,exercise_id" },
          )
          .then(({ error }) => {
            if (error)
              console.warn("Cloud progress sync failed", error.message);
          });
    },
    [state.progress, state.user],
  );
  const finishLesson = useCallback(
    (lessonId: string) => {
      setState((s) => {
        const progress = {
          ...s.progress,
          completedLessons: [
            ...new Set([...s.progress.completedLessons, lessonId]),
          ],
        };
        return {
          ...s,
          progress,
          studentProgress: s.user
            ? { ...s.studentProgress, [s.user.id]: progress }
            : s.studentProgress,
        };
      });
      if (supabase && state.user?.mode === "supabase")
        void supabase
          .from("progress")
          .upsert(
            {
              user_id: state.user.id,
              lesson_id: lessonId,
              exercise_id: "lesson-complete",
              correct: true,
              attempts: 1,
              mistakes: 0,
              last_answer: "complete",
              mastery: state.progress.mastery,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "user_id,lesson_id,exercise_id" },
          );
    },
    [state.progress.mastery, state.user],
  );
  const createClassroom = useCallback(
    async (name: string) => {
      if (
        !state.user ||
        !["teacher", "admin"].includes(state.user.role) ||
        !name.trim()
      )
        return null;
      const room: Classroom = {
        id: uid(),
        name: name.trim(),
        code: Math.random().toString(36).slice(2, 8).toUpperCase(),
        teacherId: state.user.id,
        pace: 1,
        revisionEnabled: true,
        students: [],
      };
      if (supabase && state.user.mode === "supabase") {
        const { data, error } = await supabase
          .from("classrooms")
          .insert({
            name: room.name,
            code: room.code,
            teacher_id: state.user.id,
          })
          .select()
          .single();
        if (error) {
          console.warn(error.message);
          return null;
        }
        room.id = data.id;
      }
      setState((s) => ({ ...s, classrooms: [...s.classrooms, room] }));
      return room;
    },
    [state.user],
  );
  const updateClassroom = useCallback(
    async (id: string, patch: Partial<Classroom>) => {
      setState((s) => ({
        ...s,
        classrooms: s.classrooms.map((c) =>
          c.id === id ? { ...c, ...patch } : c,
        ),
      }));
      if (supabase && state.user?.mode === "supabase")
        await supabase
          .from("classrooms")
          .update({ pace: patch.pace, revision_enabled: patch.revisionEnabled })
          .eq("id", id);
    },
    [state.user],
  );
  const createLesson = useCallback(
    async (input: Omit<CustomLesson, "id" | "teacherId" | "status">) => {
      if (!state.user) return "Sign in first.";
      const lesson: CustomLesson = {
        ...input,
        id: uid(),
        teacherId: state.user.id,
        status: "private",
      };
      if (supabase && state.user.mode === "supabase") {
        const { data, error } = await supabase
          .from("lessons")
          .insert({
            classroom_id: input.classroomId,
            teacher_id: state.user.id,
            title: input.title,
            level: input.level,
            content: {
              ru: input.ru,
              en: input.en,
              explanation: input.explanation,
            },
          })
          .select()
          .single();
        if (error) return error.message;
        lesson.id = data.id;
      }
      setState((s) => ({ ...s, customLessons: [...s.customLessons, lesson] }));
      return null;
    },
    [state.user],
  );
  const assignLesson = useCallback(
    async (
      classroomId: string,
      lessonId: string,
      title: string,
      dueAt: string,
    ) => {
      if (!state.user) return "Sign in first.";
      const assignment: Assignment = {
        id: uid(),
        classroomId,
        lessonId,
        title,
        dueAt,
      };
      if (supabase && state.user.mode === "supabase") {
        const { error } = await supabase
          .from("assignments")
          .insert({
            classroom_id: classroomId,
            lesson_id: lessonId,
            title,
            due_at: dueAt || null,
            assigned_by: state.user.id,
          });
        if (error) return error.message;
      }
      setState((s) => ({ ...s, assignments: [...s.assignments, assignment] }));
      return null;
    },
    [state.user],
  );
  const createAssessment = useCallback(
    async (input: Omit<Assessment, "id" | "teacherId" | "createdAt">) => {
      if (!state.user) return "Sign in first.";
      const assessment: Assessment = {
        ...input,
        id: uid(),
        teacherId: state.user.id,
        createdAt: new Date().toISOString(),
      };
      if (supabase && state.user.mode === "supabase") {
        const { data, error } = await supabase
          .from("assessments")
          .insert({
            classroom_id: input.classroomId,
            teacher_id: state.user.id,
            title: input.title,
            questions: input.questions,
          })
          .select()
          .single();
        if (error) return error.message;
        assessment.id = data.id;
      }
      setState((s) => ({ ...s, assessments: [...s.assessments, assessment] }));
      return null;
    },
    [state.user],
  );
  const submitAssessment = useCallback(
    async (assessment: Assessment, answers: number[], score: number) => {
      if (!state.user) return "Sign in first.";
      if (
        state.results.some(
          (r) =>
            r.assessmentId === assessment.id && r.studentId === state.user!.id,
        )
      )
        return "You have already submitted this assessment.";
      const result: AssessmentResult = {
        id: uid(),
        assessmentId: assessment.id,
        studentId: state.user.id,
        studentName: state.user.name,
        score,
        total: assessment.questions.length,
        submittedAt: new Date().toISOString(),
      };
      if (supabase && state.user.mode === "supabase") {
        const { error } = await supabase
          .from("assessment_results")
          .insert({
            assessment_id: assessment.id,
            student_id: state.user.id,
            score,
            total: result.total,
            answers,
          });
        if (error) return error.message;
      }
      setState((s) => ({ ...s, results: [...s.results, result] }));
      return null;
    },
    [state.results, state.user],
  );
  const setUserAccess = useCallback(
    async (id: string, active: boolean) => {
      setState((s) => ({
        ...s,
        users: s.users.map((u) => (u.id === id ? { ...u, active } : u)),
      }));
      if (supabase && state.user?.mode === "supabase")
        await supabase.from("profiles").update({ active }).eq("id", id);
    },
    [state.user],
  );
  const setUserRole = useCallback(
    async (id: string, role: Role) => {
      setState((s) => ({
        ...s,
        users: s.users.map((u) => (u.id === id ? { ...u, role } : u)),
      }));
      if (supabase && state.user?.mode === "supabase")
        await supabase.from("profiles").update({ role }).eq("id", id);
    },
    [state.user],
  );
  const reviewLesson = useCallback(
    async (id: string, status: CustomLesson["status"]) => {
      setState((s) => ({
        ...s,
        customLessons: s.customLessons.map((l) =>
          l.id === id ? { ...l, status } : l,
        ),
      }));
      if (supabase && state.user?.mode === "supabase")
        await supabase
          .from("lessons")
          .update({ shared_status: status })
          .eq("id", id);
    },
    [state.user],
  );
  const value = useMemo(
    () => ({
      state,
      hydrated,
      cloud: supabaseConfigured,
      signIn,
      signOut,
      joinClass,
      recordAttempt,
      finishLesson,
      createClassroom,
      updateClassroom,
      createLesson,
      assignLesson,
      createAssessment,
      submitAssessment,
      setUserAccess,
      setUserRole,
      reviewLesson,
    }),
    [
      state,
      hydrated,
      signIn,
      signOut,
      joinClass,
      recordAttempt,
      finishLesson,
      createClassroom,
      updateClassroom,
      createLesson,
      assignLesson,
      createAssessment,
      submitAssessment,
      setUserAccess,
      setUserRole,
      reviewLesson,
    ],
  );
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside AppProvider");
  return value;
}
export function useRole(roles: Role[]) {
  const { state, hydrated } = useApp();
  return {
    allowed: Boolean(
      state.user && roles.includes(state.user.role) && state.user.active,
    ),
    user: state.user,
    hydrated,
  };
}
export const roleNavigation = [
  {
    href: "/",
    label: "Home",
    icon: Home,
    roles: ["student", "teacher", "admin"] as Role[],
  },
  {
    href: "/learn",
    label: "Learn",
    icon: BookOpen,
    roles: ["student"] as Role[],
  },
  {
    href: "/progress",
    label: "Progress",
    icon: LineChart,
    roles: ["student"] as Role[],
  },
  {
    href: "/competition",
    label: "Compete",
    icon: Trophy,
    roles: ["student", "teacher", "admin"] as Role[],
  },
  {
    href: "/teacher",
    label: "Teacher",
    icon: Users,
    roles: ["teacher", "admin"] as Role[],
  },
  {
    href: "/assessment",
    label: "Assessment",
    icon: GraduationCap,
    roles: ["student", "teacher", "admin"] as Role[],
  },
  { href: "/admin", label: "Admin", icon: Shield, roles: ["admin"] as Role[] },
];
export const headerIcons = { X, Menu, LogOut };
