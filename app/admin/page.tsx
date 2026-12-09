"use client";
import { Check, Shield, UserCog, X } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { Guard } from "@/components/guard";
import type { Role } from "@/lib/types";
function Admin() {
  const { state, cloud, setUserAccess, setUserRole, reviewLesson } = useApp();
  const [message, setMessage] = useState("");
  const pending = state.customLessons.filter((l) => l.status === "pending");
  return (
    <main className="container-app py-10">
      <div className="flex items-center gap-4">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-lavender">
          <Shield />
        </span>
        <div>
          <p className="eyebrow">Administration</p>
          <h1 className="font-display text-4xl font-bold">
            Access & curriculum review
          </h1>
        </div>
      </div>
      {message && (
        <p role="status" className="mt-5 rounded-2xl bg-sky/60 p-4">
          {message}
        </p>
      )}
      <section className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl bg-sky p-6">
          <p className="font-bold">Registered profiles</p>
          <p className="mt-2 font-display text-4xl font-bold">
            {state.users.length}
          </p>
        </div>
        <div className="rounded-3xl bg-blush p-6">
          <p className="font-bold">Pending curriculum</p>
          <p className="mt-2 font-display text-4xl font-bold">
            {pending.length}
          </p>
        </div>
        <div className="rounded-3xl bg-sage p-6">
          <p className="font-bold">Account system</p>
          <p className="mt-2 font-display text-2xl font-bold">
            {cloud ? "Supabase + RLS" : "Browser-local evaluation"}
          </p>
        </div>
      </section>
      <section className="mt-10">
        <div className="flex items-center gap-3">
          <UserCog />
          <h2 className="font-display text-2xl font-bold">
            Teacher & student access
          </h2>
        </div>
        <div className="panel mt-5 overflow-x-auto">
          <table className="w-full min-w-[700px] text-left">
            <thead>
              <tr className="border-b">
                <th className="py-3">User</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Access</th>
              </tr>
            </thead>
            <tbody>
              {state.users.map((user) => (
                <tr key={user.id} className="border-b border-ink/10">
                  <td className="py-3 font-bold">{user.name}</td>
                  <td>{user.email}</td>
                  <td>
                    <select
                      aria-label={`Role for ${user.name}`}
                      className="input !min-h-10 !w-32"
                      value={user.role}
                      disabled={user.id === state.user?.id}
                      onChange={(e) => {
                        void setUserRole(user.id, e.target.value as Role);
                        setMessage(`${user.name}'s role was updated.`);
                      }}
                    >
                      <option value="student">Student</option>
                      <option value="teacher">Teacher</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td>{user.active ? "Active" : "Disabled"}</td>
                  <td>
                    <button
                      className="btn-secondary !min-h-9 !px-3"
                      disabled={user.id === state.user?.id}
                      onClick={() => {
                        void setUserAccess(user.id, !user.active);
                        setMessage(
                          `${user.name}'s access was ${user.active ? "disabled" : "enabled"}.`,
                        );
                      }}
                    >
                      {user.active ? "Disable" : "Enable"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!state.users.length && (
            <p className="py-5 text-brown">No user profiles are available.</p>
          )}
        </div>
      </section>
      <section className="mt-10">
        <h2 className="font-display text-2xl font-bold">
          Shared official curriculum approval
        </h2>
        <p className="mt-2 text-brown">
          Private class lessons do not need approval. Only lessons submitted for
          shared official use appear here.
        </p>
        <div className="mt-5 space-y-5">
          {pending.map((lesson) => (
            <article key={lesson.id} className="panel">
              <div className="flex flex-wrap justify-between gap-3">
                <div>
                  <p className="eyebrow">{lesson.level} · pending</p>
                  <h3 className="mt-1 font-display text-2xl font-bold">
                    {lesson.title}
                  </h3>
                </div>
                <div className="flex gap-2">
                  <button
                    className="btn-primary"
                    onClick={() => {
                      void reviewLesson(lesson.id, "approved");
                      setMessage(`${lesson.title} approved for shared use.`);
                    }}
                  >
                    <Check size={17} />
                    Approve
                  </button>
                  <button
                    className="btn-secondary"
                    onClick={() => {
                      void reviewLesson(lesson.id, "rejected");
                      setMessage(`${lesson.title} returned as rejected.`);
                    }}
                  >
                    <X size={17} />
                    Reject
                  </button>
                </div>
              </div>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl bg-beige/50 p-4">
                  <strong>Russian</strong>
                  <p>{lesson.ru}</p>
                </div>
                <div className="rounded-2xl bg-sky/40 p-4">
                  <strong>English</strong>
                  <p>{lesson.en}</p>
                </div>
              </div>
              <p className="mt-4">
                <strong>Grammar explanation:</strong> {lesson.explanation}
              </p>
            </article>
          ))}
          {!pending.length && (
            <p className="mt-5 rounded-2xl bg-beige/50 p-5">
              No shared lessons are waiting for review.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
import { useState } from "react";
export default function AdminPage() {
  return (
    <Guard roles={["admin"]}>
      <Admin />
    </Guard>
  );
}
