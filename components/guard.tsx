"use client";
import Link from "next/link";
import { useRole } from "@/components/app-provider";
import type { Role } from "@/lib/types";
export function Guard({
  roles,
  children,
}: {
  roles: Role[];
  children: React.ReactNode;
}) {
  const { allowed, user, hydrated } = useRole(roles);
  if (!hydrated)
    return (
      <main className="container-app py-20">
        <p>Loading your workspace…</p>
      </main>
    );
  if (!allowed)
    return (
      <main className="container-app py-16">
        <div className="mx-auto max-w-xl rounded-3xl bg-blush p-8">
          <p className="eyebrow">Role protected</p>
          <h1 className="mt-2 font-display text-3xl font-bold">
            This workspace is not available.
          </h1>
          <p className="mt-3">
            {user
              ? `Your ${user.role} role cannot access ${roles.join(" or ")} controls.`
              : "Sign in with the appropriate role to continue."}
          </p>
          <Link href={user ? "/" : "/auth"} className="btn-primary mt-6">
            {user ? "Back home" : "Sign in"}
          </Link>
        </div>
      </main>
    );
  return children;
}
