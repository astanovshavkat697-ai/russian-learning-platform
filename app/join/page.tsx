"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { useApp } from "@/components/app-provider";
import { Check, Users } from "lucide-react";
export default function JoinPage() {
  const { state, joinClass } = useApp();
  const [code, setCode] = useState("RUS-101");
  const [message, setMessage] = useState("");
  const [joined, setJoined] = useState(false);
  const room = state.classrooms.find((c) => c.code === "RUS-101");
  async function submit(e: FormEvent) {
    e.preventDefault();
    const error = await joinClass(code);
    setMessage(error ?? "You joined the class.");
    setJoined(!error);
  }
  return (
    <main className="container-app py-12">
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow">Class code</p>
        <h1 className="mt-2 font-display text-4xl font-bold">
          Join your Russian class
        </h1>
        <p className="mt-3 text-brown">
          Enter the code from your teacher. The local demo class RUS-101
          includes six fictional students.
        </p>
        <form
          onSubmit={submit}
          className="mt-8 flex flex-col gap-3 sm:flex-row"
        >
          <label htmlFor="class-code" className="sr-only">
            Class code
          </label>
          <input
            id="class-code"
            className="input flex-1 uppercase"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="RUS-101"
          />
          <button className="btn-primary" type="submit">
            Join class
          </button>
        </form>
        {message && (
          <div
            role="status"
            className={`mt-5 rounded-2xl p-4 ${joined ? "bg-sage" : "bg-blush"}`}
          >
            {message}
            {joined && (
              <Link href="/learn" className="ml-2 font-bold underline">
                Open learning path
              </Link>
            )}
          </div>
        )}
        <section className="panel mt-10">
          <div className="flex items-center gap-3">
            <Users />
            <h2 className="font-display text-2xl font-bold">
              Russian 101 — Demo
            </h2>
          </div>
          <p className="mt-1 text-sm text-brown">
            Fictional roster only; no real student data.
          </p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {room?.students.map((student) => (
              <li
                key={student.id}
                className="flex items-center gap-3 border-b border-ink/10 pb-3"
              >
                <span className="grid h-9 w-9 place-items-center rounded-full bg-beige font-bold">
                  {student.name.charAt(0)}
                </span>
                {student.name}
                {student.id === state.user?.id && <Check size={17} />}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
