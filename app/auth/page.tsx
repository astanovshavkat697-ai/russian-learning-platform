"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/app-provider";
import type { Role } from "@/lib/types";
export default function AuthPage() {
  const { signIn, cloud } = useApp();
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("student");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    const error = await signIn({ email, password, name, role, mode });
    setBusy(false);
    if (error) {
      setMessage(error);
      return;
    }
    router.push(
      mode === "signin"
        ? "/"
        : role === "teacher"
          ? "/teacher"
          : role === "admin"
            ? "/admin"
            : "/learn",
    );
  }
  return (
    <main className="container-app grid min-h-[calc(100dvh-72px)] items-center gap-10 py-12 lg:grid-cols-2">
      <div>
        <p className="eyebrow">Your learning space</p>
        <h1 className="mt-3 font-display text-5xl font-bold tracking-tight">
          Come in.
          <br />
          Пожалуйста.
        </h1>
        <p className="mt-5 max-w-md text-lg text-brown">
          {cloud
            ? "Supabase Auth protects your account. Your profile role controls the available workspace."
            : "Supabase is not connected, so this browser provides a fully working local account. It is not a cloud account and will not sync to another device."}
        </p>
        <div className="mt-6 max-w-md rounded-2xl bg-sky/60 p-4 text-sm">
          <strong>Local evaluation roles:</strong> without Supabase you can
          create student, teacher, or admin profiles to test each workspace.
          Cloud sign-up always creates a student; an administrator must assign
          other roles.
        </div>
      </div>
      <form onSubmit={submit} className="panel mx-auto w-full max-w-lg">
        <div className="mb-6 grid grid-cols-2 rounded-full bg-beige/50 p-1">
          <button
            type="button"
            onClick={() => setMode("signup")}
            className={`min-h-11 rounded-full font-bold ${mode === "signup" ? "bg-white shadow-sm" : ""}`}
          >
            Sign up
          </button>
          <button
            type="button"
            onClick={() => setMode("signin")}
            className={`min-h-11 rounded-full font-bold ${mode === "signin" ? "bg-white shadow-sm" : ""}`}
          >
            Log in
          </button>
        </div>
        {mode === "signup" && (
          <div className="mb-4">
            <label className="label" htmlFor="name">
              Name
            </label>
            <input
              id="name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoComplete="name"
            />
          </div>
        )}
        <div className="mb-4">
          <label className="label" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            type="email"
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
        </div>
        <div className="mb-4">
          <label className="label" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            type="password"
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            autoComplete={
              mode === "signup" ? "new-password" : "current-password"
            }
          />
          <p className="mt-1 text-xs text-brown">
            At least 8 characters. Local passwords are salted and hashed in this
            browser.
          </p>
        </div>
        {mode === "signup" && !cloud && (
          <div className="mb-4">
            <label className="label" htmlFor="role">
              Local workspace
            </label>
            <select
              id="role"
              className="input"
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
            >
              <option value="student">Student</option>
              <option value="teacher">Teacher — local evaluation</option>
              <option value="admin">Admin — local evaluation</option>
            </select>
          </div>
        )}
        <button
          disabled={busy}
          className="btn-primary mt-2 w-full"
          type="submit"
        >
          {busy
            ? "Please wait…"
            : mode === "signup"
              ? "Create account"
              : "Log in"}
        </button>
        {message && (
          <p
            role="status"
            className={`mt-4 rounded-xl p-3 text-sm ${message.startsWith("Account created") ? "bg-sage" : "bg-blush"}`}
          >
            {message}
          </p>
        )}
      </form>
    </main>
  );
}
