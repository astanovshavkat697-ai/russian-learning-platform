import Link from "next/link";
import { ArrowRight, BookOpen, Users, KeyRound } from "lucide-react";
export default function Home() {
  return (
    <main className="overflow-x-clip">
      <section className="container-app grid min-h-[calc(100dvh-72px)] items-center gap-10 py-12 lg:grid-cols-[1.15fr_.85fr]">
        <div>
          <p className="eyebrow">Russian + English, side by side</p>
          <h1 className="mt-5 max-w-3xl font-display text-5xl font-bold leading-[1.04] tracking-[-.04em] sm:text-6xl lg:text-7xl">
            Understand Russian.
            <br />
            <span className="inline-block -rotate-1 bg-sky px-3">
              Not just memorize it.
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-brown">
            A complete A0 foundation and initial A1 path for university
            students, with clear English grammar explanations and practical
            Cyrillic from the first screen.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/learn" className="btn-primary">
              Start learning <ArrowRight size={18} />
            </Link>
            <Link href="/teacher" className="btn-secondary">
              <Users size={18} /> Teacher
            </Link>
          </div>
          <Link
            href="/join"
            className="mt-6 inline-flex min-h-11 items-center gap-2 font-bold underline decoration-blush decoration-4 underline-offset-4"
          >
            <KeyRound size={18} /> Join class with code{" "}
            <span className="text-brown">RUS-101</span>
          </Link>
        </div>
        <div
          className="relative mx-auto w-full max-w-lg"
          aria-label="Russian lesson preview"
        >
          <div className="rounded-[2.5rem] sm:rotate-2 border-2 border-ink bg-blush p-7 shadow-lift sm:p-10">
            <p className="eyebrow">Your first useful phrase</p>
            <p className="mt-8 font-display text-5xl font-bold tracking-tight sm:text-6xl">
              Меня́ зову́т …
            </p>
            <p className="mt-3 text-xl font-bold">My name is …</p>
            <p className="mt-1 text-brown">Menya zovut …</p>
            <div className="my-8 h-px bg-ink/20" />
            <p className="text-lg">
              <strong>Меня́</strong> means “me”. <strong>Зову́т</strong> literally
              means “they call”. Russian and English build the same idea
              differently.
            </p>
            <Link href="/lesson/?id=greetings" className="btn-primary mt-8">
              Try this lesson <BookOpen size={18} />
            </Link>
          </div>
          <span className="absolute right-2 -top-7 grid h-24 w-24 rotate-12 place-items-center rounded-[2rem] border-2 border-ink bg-peach font-display text-4xl font-bold">
            Ё
          </span>
          <span className="absolute -bottom-7 left-0 -rotate-6 rounded-2xl border-2 border-ink bg-sage px-5 py-3 font-bold">
            33 letters. One clear path.
          </span>
        </div>
      </section>
    </main>
  );
}
