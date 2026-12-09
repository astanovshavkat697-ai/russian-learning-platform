"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { roleNavigation, useApp } from "@/components/app-provider";
import { LogOut, Menu, X } from "lucide-react";
export function SiteHeader() {
  const { state, cloud, signOut } = useApp();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const links = roleNavigation.filter(
    (item) =>
      !item.roles.length ||
      (state.user && item.roles.includes(state.user.role)) ||
      (!state.user && ["/", "/competition"].includes(item.href)),
  );
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-ink/10 bg-paper/95 backdrop-blur">
        <div className="container-app flex h-[72px] items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight"
            aria-label="Ruslan home"
          >
            <span className="grid h-10 w-10 -rotate-6 place-items-center rounded-2xl bg-blush text-2xl">
              Я
            </span>
            <span>
              ruslan<span className="text-brown">.</span>
            </span>
          </Link>
          <nav
            className="hidden items-center gap-1 lg:flex"
            aria-label="Main navigation"
          >
            {links.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full px-3.5 py-2 text-sm font-bold transition hover:bg-beige/60 ${pathname === item.href ? "bg-beige" : "bg-transparent"}`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <span
              className={`hidden rounded-full px-3 py-1 text-xs font-bold sm:inline ${cloud ? "bg-sage" : "bg-beige"}`}
            >
              {cloud ? "Cloud + local cache" : "Browser-local mode"}
            </span>
            {state.user ? (
              <>
                <Link
                  href="/profile"
                  className="hidden max-w-40 truncate text-sm font-bold sm:block"
                >
                  {state.user.name}
                </Link>
                <button
                  className="btn-secondary !min-h-10 !px-3"
                  onClick={() => void signOut()}
                  aria-label="Sign out"
                >
                  <LogOut size={18} />
                </button>
              </>
            ) : (
              <Link href="/auth" className="btn-primary !min-h-10 !px-4">
                Sign in
              </Link>
            )}
            <button
              className="btn-secondary !min-h-10 !px-3 lg:hidden"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
              aria-expanded={open}
            >
              <Menu size={20} />
            </button>
          </div>
        </div>
      </header>
      {open && (
        <div
          className="fixed inset-0 z-50 bg-ink/30 lg:hidden"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="absolute inset-x-0 bottom-0 translate-y-0 rounded-t-3xl bg-paper p-5 transition duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <p className="font-display text-xl font-bold">Where to?</p>
              <button
                className="btn-secondary !px-3"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
              >
                <X />
              </button>
            </div>
            <nav className="grid grid-cols-2 gap-2">
              {links.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={`flex min-h-14 items-center gap-3 rounded-2xl p-4 font-bold ${pathname === item.href ? "bg-blush" : "bg-beige/45"}`}
                  >
                    <Icon size={20} />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      )}
    </>
  );
}
