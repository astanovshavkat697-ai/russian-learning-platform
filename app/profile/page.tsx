"use client";
import { useApp } from "@/components/app-provider";
import { Guard } from "@/components/guard";
import { useRouter } from "next/navigation";
function Profile() {
  const { state, signOut } = useApp();
  const router = useRouter();
  return (
    <main className="container-app py-12">
      <div className="mx-auto max-w-2xl panel">
        <p className="eyebrow">Account</p>
        <h1 className="mt-2 font-display text-4xl font-bold">
          {state.user?.name}
        </h1>
        <dl className="mt-8 space-y-4">
          <div className="flex justify-between border-b pb-3">
            <dt>Email</dt>
            <dd>{state.user?.email}</dd>
          </div>
          <div className="flex justify-between border-b pb-3">
            <dt>Role</dt>
            <dd className="capitalize">{state.user?.role}</dd>
          </div>
          <div className="flex justify-between border-b pb-3">
            <dt>Storage</dt>
            <dd>
              {state.user?.mode === "supabase"
                ? "Supabase cloud + local cache"
                : "This browser only"}
            </dd>
          </div>
        </dl>
        <button
          className="btn-primary mt-8"
          onClick={() => {
            void signOut().then(() => router.push("/"));
          }}
        >
          Sign out
        </button>
      </div>
    </main>
  );
}
export default function ProfilePage() {
  return (
    <Guard roles={["student", "teacher", "admin"]}>
      <Profile />
    </Guard>
  );
}
