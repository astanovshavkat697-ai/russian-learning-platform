export type Role = "student" | "teacher" | "admin";
export type User = {
  id: string;
  email: string;
  name: string;
  role: Role;
  active: boolean;
  mode: "local" | "supabase";
};
export type ExerciseType =
  | "multiple-choice"
  | "translation"
  | "matching"
  | "sentence-building"
  | "missing-word"
  | "listening"
  | "typed"
  | "alphabet"
  | "reading"
  | "speaking";
export type Vocabulary = {
  id: string;
  ru: string;
  en: string;
  transliteration?: string;
  stress?: string;
  note?: string;
};
export type Exercise = {
  id: string;
  type: ExerciseType;
  prompt: string;
  instruction: string;
  explanation: string;
  options?: string[];
  answer?: string | number;
  accepted?: string[];
  pairs?: { left: string; right: string }[];
  words?: string[];
  text?: string;
  speech?: string;
  itemIds: string[];
};
export type Lesson = {
  id: string;
  level: "A0" | "A1";
  title: string;
  subtitle: string;
  color: string;
  vocabulary: Vocabulary[];
  grammar: {
    title: string;
    explanation: string;
    examples: { ru: string; en: string }[];
  };
  exercises: Exercise[];
  teacherReviewed: false;
};
export type Attempt = {
  correct: boolean;
  attempts: number;
  mistakes: number;
  lastAnswer: string;
  updatedAt: string;
};
export type Progress = {
  attempts: Record<string, Attempt>;
  completedLessons: string[];
  mastery: Record<string, { correct: number; total: number }>;
  revision: string[];
};
export type Classroom = {
  id: string;
  name: string;
  code: string;
  teacherId: string;
  pace: number;
  revisionEnabled: boolean;
  students: { id: string; name: string; email?: string }[];
};
export type Assignment = {
  id: string;
  classroomId: string;
  lessonId: string;
  title: string;
  dueAt: string;
};
export type CustomLesson = {
  id: string;
  classroomId: string;
  teacherId: string;
  title: string;
  level: string;
  ru: string;
  en: string;
  explanation: string;
  status: "private" | "pending" | "approved" | "rejected";
};
export type AssessmentQuestion = {
  prompt: string;
  options: string[];
  answer: number;
};
export type Assessment = {
  id: string;
  classroomId: string;
  teacherId: string;
  title: string;
  questions: AssessmentQuestion[];
  createdAt: string;
};
export type AssessmentResult = {
  id: string;
  assessmentId: string;
  studentId: string;
  studentName: string;
  score: number;
  total: number;
  submittedAt: string;
};
export type AppState = {
  user: User | null;
  users: User[];
  progress: Progress;
  classrooms: Classroom[];
  joinedClassIds: string[];
  assignments: Assignment[];
  customLessons: CustomLesson[];
  assessments: Assessment[];
  results: AssessmentResult[];
  studentProgress: Record<string, Progress>;
};
